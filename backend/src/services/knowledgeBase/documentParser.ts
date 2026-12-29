import path from 'node:path';
import { ValidationError } from '../../utils/errors.js';

export type SupportedKbFormat = 'md' | 'txt' | 'json' | 'csv' | 'html' | 'pdf';

export const SUPPORTED_KB_FORMATS: ReadonlyArray<SupportedKbFormat> = [
  'md',
  'txt',
  'json',
  'csv',
  'html',
  'pdf',
];

export const DEFAULT_MAX_KB_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

const EXTENSION_TO_FORMAT: Record<string, SupportedKbFormat> = {
  '.md': 'md',
  '.markdown': 'md',
  '.txt': 'txt',
  '.text': 'txt',
  '.json': 'json',
  '.csv': 'csv',
  '.html': 'html',
  '.htm': 'html',
  '.pdf': 'pdf',
};

const FORMAT_LABELS =
  'Markdown (.md), Plain Text (.txt), JSON (.json), CSV (.csv), HTML (.html), and text-based PDF (.pdf)';

export interface ParsedKbDocument {
  sanitizedFilename: string;
  sourcePath: string;
  format: SupportedKbFormat;
  extractedText: string;
  sizeBytes: number;
  warnings: string[];
}

export interface ParseKbDocumentInput {
  filename: string;
  sourcePath?: string;
  content?: string;
  contentBase64?: string;
  maxFileBytes?: number;
}

export function sanitizeDocumentFilename(rawFilename: string): string {
  const base = path.basename(rawFilename.replace(/\\/g, '/')).trim();
  const cleaned = base
    .split('')
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code >= 32 && code !== 127;
    })
    .join('')
    .replace(/[<>:"/\\|?*]+/g, '_')
    .trim();

  if (!cleaned || cleaned === '.' || cleaned === '..') {
    throw new ValidationError('Please provide a valid document filename.');
  }
  return cleaned.slice(0, 140);
}

export function detectKbFormat(filename: string): SupportedKbFormat {
  const ext = path.extname(filename).toLowerCase();
  const detected = EXTENSION_TO_FORMAT[ext];
  if (!detected) {
    throw new ValidationError(
      `Unsupported document format "${ext || 'unknown'}". Supported formats: ${FORMAT_LABELS}.`,
    );
  }
  return detected;
}

function normalizeLineEndings(text: string): string {
  return text
    .replace(/^\uFEFF/, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function formatJsonValue(value: unknown, depth = 0): string {
  const indent = '  '.repeat(depth);
  if (value === null || value === undefined) {
    return `${indent}- None`;
  }
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'boolean'
  ) {
    return `${indent}${String(value)}`;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return `${indent}- (empty list)`;
    return value
      .map((item, idx) => {
        if (item !== null && typeof item === 'object') {
          return `${indent}- Item ${idx + 1}:\n${formatJsonValue(item, depth + 1)}`;
        }
        return `${indent}- ${String(item)}`;
      })
      .join('\n');
  }
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return `${indent}- (empty object)`;
  return entries
    .map(([key, val]) => {
      if (val !== null && typeof val === 'object') {
        const headingLevel = Math.min(depth + 2, 4);
        const prefix = '#'.repeat(headingLevel);
        return depth === 0
          ? `${prefix} ${key}\n${formatJsonValue(val, depth + 1)}`
          : `${indent}- ${key}:\n${formatJsonValue(val, depth + 1)}`;
      }
      return `${indent}- ${key}: ${String(val)}`;
    })
    .join('\n');
}

function parseJsonDocument(raw: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ValidationError(
      'The JSON file could not be parsed. Please check for valid JSON syntax and try again.',
    );
  }
  return normalizeLineEndings(formatJsonValue(parsed));
}

function parseCsvRows(raw: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw[i];
    const next = raw[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      field = '';
    } else if (ch !== '\r') {
      field += ch;
    }
  }

  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) {
    rows.push(row);
  }

  return rows;
}

function parseCsvDocument(raw: string, filename: string): string {
  const rows = parseCsvRows(raw);
  if (rows.length === 0) {
    throw new ValidationError('The CSV document does not contain any rows.');
  }

  const headers = rows[0].map(
    (cell, idx) => cell.replace(/\|/g, '/') || `Column ${idx + 1}`,
  );
  const lines: string[] = [
    `# ${filename}`,
    '',
    `| ${headers.join(' | ')} |`,
    `| ${headers.map(() => '---').join(' | ')} |`,
  ];

  for (let i = 1; i < rows.length; i += 1) {
    const cells = headers.map((_, idx) =>
      (rows[i][idx] ?? '').replace(/\|/g, '/'),
    );
    lines.push(`| ${cells.join(' | ')} |`);
  }

  return normalizeLineEndings(lines.join('\n'));
}

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function parseHtmlDocument(raw: string): string {
  const stripped = raw
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_m, level, body) => {
      return `\n\n${'#'.repeat(Number(level))} ${String(body).trim()}\n\n`;
    })
    .replace(/<li\b[^>]*>([\s\S]*?)<\/li>/gi, '\n- $1')
    .replace(/<th\b[^>]*>([\s\S]*?)<\/th>/gi, ' | $1')
    .replace(/<td\b[^>]*>([\s\S]*?)<\/td>/gi, ' | $1')
    .replace(/<\/tr>/gi, ' |\n')
    .replace(
      /<(?:br|\/p|\/div|\/section|\/article|\/ul|\/ol|\/table)\b[^>]*>/gi,
      '\n',
    )
    .replace(/<[^>]+>/g, ' ');

  const decoded = decodeHtmlEntities(stripped)
    .split('\n')
    .map((line) => line.replace(/[ \t]{2,}/g, ' ').trim())
    .join('\n');

  return normalizeLineEndings(decoded);
}

function unescapePdfString(value: string): string {
  return value
    .replace(/\\n/g, '\n')
    .replace(/\\r/g, '\n')
    .replace(/\\t/g, ' ')
    .replace(/\\\(/g, '(')
    .replace(/\\\)/g, ')')
    .replace(/\\\\/g, '\\');
}

/**
 * Lightweight pure-JS extractor for uncompressed text-based PDFs.
 * Transparently instructs users to convert scanned or compressed PDFs to TXT/MD
 * or use Notice Reader for image-based pages rather than failing silently.
 */
function parsePdfBuffer(buffer: Buffer): { text: string; warnings: string[] } {
  const header = buffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    throw new ValidationError(
      'Invalid PDF file header. Please upload a valid PDF or convert it to Markdown (.md) or Plain Text (.txt).',
    );
  }

  const latin = buffer.toString('latin1');
  const extractedParts: string[] = [];

  // Extract literal strings used in TJ / Tj PDF text operators.
  const literalPattern = /\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj/g;
  let match: RegExpExecArray | null;
  while ((match = literalPattern.exec(latin)) !== null) {
    const cleaned = unescapePdfString(match[1]).trim();
    if (cleaned) extractedParts.push(cleaned);
  }

  const arrayPattern = /\[([\s\S]*?)\]\s*TJ/g;
  while ((match = arrayPattern.exec(latin)) !== null) {
    const inner = match[1];
    const tokenPattern = /\(([^()\\]*(?:\\.[^()\\]*)*)\)/g;
    const pieces: string[] = [];
    let tok: RegExpExecArray | null;
    while ((tok = tokenPattern.exec(inner)) !== null) {
      pieces.push(unescapePdfString(tok[1]));
    }
    const line = pieces.join('').trim();
    if (line) extractedParts.push(line);
  }

  const text = normalizeLineEndings(extractedParts.join('\n'));
  if (text.length < 15) {
    throw new ValidationError(
      'This PDF appears to use compressed or scanned pages that cannot be extracted directly in this lightweight server. Please export its text as Markdown (.md) or Plain Text (.txt), or use Notice Reader for page images.',
    );
  }

  return {
    text,
    warnings: [
      'Extracted using lightweight text-stream parsing. Complex layouts, tables, or scanned PDF pages should be verified or uploaded as Markdown/TXT.',
    ],
  };
}

/**
 * Validates format and size, then extracts structured text preserving headings,
 * lists, and tables where possible.
 */
export function parseKbDocument(input: ParseKbDocumentInput): ParsedKbDocument {
  const maxFileBytes = input.maxFileBytes ?? DEFAULT_MAX_KB_FILE_BYTES;
  const sanitizedFilename = sanitizeDocumentFilename(input.filename);
  const format = detectKbFormat(sanitizedFilename);
  const safeSourcePath = input.sourcePath
    ? sanitizeDocumentFilename(input.sourcePath)
    : sanitizedFilename;

  let rawBuffer: Buffer;
  if (
    typeof input.contentBase64 === 'string' &&
    input.contentBase64.length > 0
  ) {
    rawBuffer = Buffer.from(input.contentBase64, 'base64');
  } else if (typeof input.content === 'string') {
    rawBuffer = Buffer.from(input.content, 'utf8');
  } else {
    throw new ValidationError('Document content cannot be empty.');
  }

  if (rawBuffer.byteLength === 0) {
    throw new ValidationError('Document content cannot be empty.');
  }

  if (rawBuffer.byteLength > maxFileBytes) {
    const limitMb = (maxFileBytes / (1024 * 1024)).toFixed(1);
    throw new ValidationError(
      `Document exceeds the maximum allowed size of ${limitMb} MB. Try splitting the document into smaller sections or uploading plain text/Markdown.`,
    );
  }

  const warnings: string[] = [];
  let extractedText: string;

  if (format === 'pdf') {
    const pdfResult = parsePdfBuffer(rawBuffer);
    extractedText = pdfResult.text;
    warnings.push(...pdfResult.warnings);
  } else {
    const rawText = rawBuffer.toString('utf8');
    if (format === 'json') {
      extractedText = parseJsonDocument(rawText);
    } else if (format === 'csv') {
      extractedText = parseCsvDocument(rawText, sanitizedFilename);
    } else if (format === 'html') {
      extractedText = parseHtmlDocument(rawText);
    } else if (format === 'md') {
      extractedText = normalizeLineEndings(
        rawText.replace(/<!--[\s\S]*?-->/g, ''),
      );
    } else {
      extractedText = normalizeLineEndings(rawText);
    }
  }

  if (!extractedText.trim()) {
    throw new ValidationError(
      'No readable text could be extracted from this document.',
    );
  }

  return {
    sanitizedFilename,
    sourcePath: safeSourcePath,
    format,
    extractedText,
    sizeBytes: rawBuffer.byteLength,
    warnings,
  };
}
