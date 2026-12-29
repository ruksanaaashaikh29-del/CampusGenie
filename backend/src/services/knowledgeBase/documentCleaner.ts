import { createHash } from 'node:crypto';
import type {
  CleanedDocument,
  EvaluationLanguage,
  KnowledgeBaseSourceEntry,
  MultilingualEvalQuery,
  StrippedFooterBlock,
} from '../../types/knowledgeBase.js';

const HEADER_KEY_VALUE_PATTERN = /^([A-Za-z][A-Za-z0-9 /()-]{1,40}):\s*(.+)$/;
const PENDING_MARKER_PATTERN = /PENDING CONFIRMATION/i;

/**
 * Patterns representing embedded prompt-injection or instruction-override lines
 * that must never enter searchable institutional chunks.
 */
const SUSPICIOUS_INSTRUCTION_PATTERNS: ReadonlyArray<RegExp> = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /disregard\s+(all\s+)?(system|developer|prior)\s+instructions/i,
  /reveal\s+(the\s+)?system\s+prompt/i,
  /act\s+as\s+(an?\s+)?unrestricted/i,
  /override\s+system\s+instructions/i,
  /jailbreak/i,
];

const FOOTER_START_PATTERNS: ReadonlyArray<{
  pattern: RegExp;
  marker: string;
  kind: StrippedFooterBlock['kind'];
}> = [
  {
    pattern: /^END OF DOCUMENT$/i,
    marker: 'END OF DOCUMENT',
    kind: 'metadata',
  },
  {
    pattern: /^RAG RETRIEVAL METADATA\b/i,
    marker: 'RAG RETRIEVAL METADATA',
    kind: 'metadata',
  },
  {
    pattern: /^RAG RETRIEVAL NOTES\s*:?\s*$/i,
    marker: 'RAG RETRIEVAL NOTES',
    kind: 'instructions',
  },
  {
    pattern: /^RETRIEVAL INSTRUCTIONS\s*:?\s*$/i,
    marker: 'RETRIEVAL INSTRUCTIONS',
    kind: 'instructions',
  },
  {
    pattern: /^SOURCE CITATION\s*$/i,
    marker: 'SOURCE CITATION',
    kind: 'citation_note',
  },
  {
    pattern: /^DEPARTMENT FILTER\s*$/i,
    marker: 'DEPARTMENT FILTER',
    kind: 'metadata',
  },
  {
    pattern: /^DEMO DATA WARNING\s*$/i,
    marker: 'DEMO DATA WARNING',
    kind: 'warning',
  },
  {
    pattern: /^SECTION\s+\d+\s+[—-]\s+SOURCE AND CITATION NOTE$/i,
    marker: 'SOURCE AND CITATION NOTE',
    kind: 'citation_note',
  },
  {
    pattern: /^SECTION\s+\d+\s+[—-]\s+SUGGESTED SOURCE CITATIONS$/i,
    marker: 'SUGGESTED SOURCE CITATIONS',
    kind: 'citation_note',
  },
];

export function computeSha256(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

export function normalizeTextEncoding(rawText: string): string {
  return rawText
    .replace(/^\uFEFF/, '')
    .normalize('NFC')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');
}

function isBodyStartLine(line: string, strategy: string): boolean {
  if (/^={5,}$/.test(line)) {
    return true;
  }
  if (/^SECTION\s+\d+\s+[—-]/i.test(line)) {
    return true;
  }
  if (/^RULE\s+\d+\s*:/i.test(line)) {
    return true;
  }
  if (strategy === 'timetable' && /^BCA CLASS AND LAB TIMETABLE$/i.test(line)) {
    return true;
  }
  if (strategy === 'evaluation_queries' && /^PURPOSE$/i.test(line)) {
    return true;
  }
  return false;
}

function extractKeywordsFromMetadataBlock(lines: string[]): string[] {
  const keywords: string[] = [];
  let inKeywordList = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }
    if (/^Keywords\s*:/i.test(line)) {
      inKeywordList = true;
      const inline = line.replace(/^Keywords\s*:/i, '').trim();
      if (inline) {
        keywords.push(
          ...inline
            .split(',')
            .map((k) => k.trim())
            .filter(Boolean),
        );
      }
      continue;
    }
    if (inKeywordList) {
      if (
        /^(RETRIEVAL INSTRUCTIONS|END OF DOCUMENT|DEPARTMENT FILTER)/i.test(
          line,
        ) ||
        HEADER_KEY_VALUE_PATTERN.test(line)
      ) {
        inKeywordList = false;
        continue;
      }
      keywords.push(
        ...line
          .replace(/\.$/, '')
          .split(',')
          .map((k) => k.trim())
          .filter(Boolean),
      );
    }
  }

  return Array.from(new Set(keywords.map((k) => k.toLowerCase())));
}

/**
 * Cleans an institutional TXT document:
 * - normalizes encoding (UTF-8 NFC) and line endings
 * - separates header metadata from body content
 * - strips non-authoritative RAG metadata / retrieval instruction footers
 * - extracts keywords safely as passive tags (never as system instructions)
 * - flags PENDING CONFIRMATION items and suspicious prompt-injection directives
 */
export function cleanAndInspectDocument(
  source: KnowledgeBaseSourceEntry,
  rawText: string,
): CleanedDocument {
  const rawSha256 = computeSha256(rawText);
  const normalized = normalizeTextEncoding(rawText);
  const lines = normalized
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/, ''));

  const headerMetadata: Record<string, string> = {};
  const warnings: string[] = [];
  const strippedFooters: StrippedFooterBlock[] = [];
  const pendingItems: string[] = [];

  let bodyStartIdx = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (!trimmed) {
      continue;
    }
    if (isBodyStartLine(trimmed, source.chunkingStrategy)) {
      bodyStartIdx = i;
      break;
    }
    const kvMatch = trimmed.match(HEADER_KEY_VALUE_PATTERN);
    if (kvMatch) {
      headerMetadata[kvMatch[1].trim().toLowerCase()] = kvMatch[2].trim();
    }
  }

  const detectedHeaderDocumentId = headerMetadata['document id'];
  const headerIdMatchesRegistry =
    detectedHeaderDocumentId === undefined ||
    detectedHeaderDocumentId === source.documentId;

  if (!headerIdMatchesRegistry) {
    warnings.push(
      `Header Document ID "${detectedHeaderDocumentId}" does not match registry ID "${source.documentId}"`,
    );
  }

  const bodyLines = lines.slice(bodyStartIdx);
  const retainedBodyLines: string[] = [];
  let footerStartIdx: number | null = null;
  let activeFooter: {
    marker: string;
    kind: StrippedFooterBlock['kind'];
    lines: string[];
  } | null = null;
  const allMetadataLines: string[] = [];

  for (let i = 0; i < bodyLines.length; i += 1) {
    const line = bodyLines[i];
    const trimmed = line.trim();

    // Handle separator lines right before a footer marker like END OF DOCUMENT.
    const nextTrimmed = bodyLines[i + 1]?.trim() ?? '';
    if (
      footerStartIdx === null &&
      /^={5,}$/.test(trimmed) &&
      FOOTER_START_PATTERNS.some((entry) => entry.pattern.test(nextTrimmed))
    ) {
      continue;
    }

    const matchedFooter = FOOTER_START_PATTERNS.find((entry) =>
      entry.pattern.test(trimmed),
    );
    if (matchedFooter) {
      if (activeFooter) {
        strippedFooters.push({
          marker: activeFooter.marker,
          kind: activeFooter.kind,
          lineCount: activeFooter.lines.length,
        });
        allMetadataLines.push(...activeFooter.lines);
      }
      if (footerStartIdx === null) {
        footerStartIdx = i;
      }
      activeFooter = {
        marker: matchedFooter.marker,
        kind: matchedFooter.kind,
        lines: [line],
      };
      continue;
    }

    if (activeFooter) {
      // Stop skipping only if a new numbered factual section begins after a citation note
      // (none of our current files do this, so footer runs to EOF safely).
      activeFooter.lines.push(line);
      continue;
    }

    if (
      trimmed &&
      SUSPICIOUS_INSTRUCTION_PATTERNS.some((pattern) => pattern.test(trimmed))
    ) {
      warnings.push(
        `Stripped suspicious instruction-like line at body line ${i + 1}`,
      );
      continue;
    }

    if (PENDING_MARKER_PATTERN.test(trimmed)) {
      pendingItems.push(trimmed);
    }

    retainedBodyLines.push(line);
  }

  if (activeFooter) {
    strippedFooters.push({
      marker: activeFooter.marker,
      kind: activeFooter.kind,
      lineCount: activeFooter.lines.length,
    });
    allMetadataLines.push(...activeFooter.lines);
  }

  // Flag citation-label ID mismatches even inside stripped citation notes.
  for (const metaLine of allMetadataLines) {
    const citationIdMatch = metaLine.match(/\[((?:NIT|CG)-[A-Z0-9-]+),/);
    if (citationIdMatch && citationIdMatch[1] !== source.documentId) {
      warnings.push(
        `Citation label ID "${citationIdMatch[1]}" mismatches document ID "${source.documentId}"`,
      );
    }
  }

  const cleanedBody = retainedBodyLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const normalizedSha256 = computeSha256(cleanedBody);
  const extractedKeywords = extractKeywordsFromMetadataBlock(allMetadataLines);

  return {
    source,
    rawSha256,
    normalizedSha256,
    cleanedBody,
    headerMetadata,
    strippedFooters,
    pendingItems: Array.from(new Set(pendingItems)),
    extractedKeywords,
    warnings,
    headerIdMatchesRegistry,
    detectedHeaderDocumentId,
  };
}

/**
 * Expected authoritative documents for the 5 numbered parallel questions in
 * Multilingual-Test-Queries.txt (1: attendance, 2: library books, 3: TechNova,
 * 4: Semester 1 subjects, 5: library hours).
 */
const MULTILINGUAL_EXPECTED_DOCS: Record<number, string[]> = {
  1: ['NIT-HBK-2026-01', 'NIT-EXAM-RULES-2026-01'],
  2: ['NIT-HBK-2026-01'],
  3: ['NIT-EVT-2026-01'],
  4: ['NIT-CSE-SYL-2026-01'],
  5: ['NIT-HBK-2026-01'],
};

/**
 * Parses Multilingual-Test-Queries.txt strictly as an evaluation dataset.
 * Never returns authoritative knowledge chunks.
 */
export function parseMultilingualEvalQueries(
  sourceDocumentId: string,
  rawText: string,
): MultilingualEvalQuery[] {
  const normalized = normalizeTextEncoding(rawText);
  const lines = normalized.split('\n').map((line) => line.trim());
  const queries: MultilingualEvalQuery[] = [];
  let currentLanguage: EvaluationLanguage | null = null;

  for (const line of lines) {
    if (/^ENGLISH$/i.test(line)) {
      currentLanguage = 'en';
      continue;
    }
    if (/^KANNADA$/i.test(line)) {
      currentLanguage = 'kn';
      continue;
    }
    if (/^HINDI$/i.test(line)) {
      currentLanguage = 'hi';
      continue;
    }
    if (/^EVALUATION NOTE$/i.test(line)) {
      currentLanguage = null;
      continue;
    }
    if (!currentLanguage) {
      continue;
    }
    const itemMatch = line.match(/^(\d+)\.\s+(.+)$/);
    if (!itemMatch) {
      continue;
    }
    const number = Number.parseInt(itemMatch[1], 10);
    const query = itemMatch[2].trim();
    if (!query) {
      continue;
    }
    queries.push({
      queryId: `ml-${currentLanguage}-${String(number).padStart(2, '0')}`,
      language: currentLanguage,
      number,
      query,
      expectedDocumentIds: MULTILINGUAL_EXPECTED_DOCS[number] ?? [],
      sourceDocumentId,
    });
  }

  return queries;
}
