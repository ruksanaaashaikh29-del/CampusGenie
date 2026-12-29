import { computeSha256 } from './documentCleaner.js';

export interface TokenWindowChunkOptions {
  /** Target chunk size in approximate tokens (Skill_KB range: 500–1000). */
  targetTokens?: number;
  /** Maximum tokens allowed per chunk before splitting at natural boundaries. */
  maxTokens?: number;
  /** Overlap carried forward between adjacent chunks (Skill_KB target: ~100). */
  overlapTokens?: number;
}

export interface TokenWindowChunk {
  chunkIndex: number;
  sectionTitle: string;
  content: string;
  estimatedTokens: number;
  contentHash: string;
  ingestedAt: string;
}

const DEFAULT_TARGET_TOKENS = 700;
const DEFAULT_MAX_TOKENS = 1000;
const DEFAULT_OVERLAP_TOKENS = 100;

export function estimateTokenCount(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.ceil(trimmed.length / 4);
}

interface TextSegment {
  sectionTitle: string;
  text: string;
}

function splitIntoParagraphSegments(
  rawText: string,
  defaultHeading: string,
): TextSegment[] {
  const lines = rawText.split('\n');
  const segments: TextSegment[] = [];
  let currentHeading = defaultHeading;
  let paragraphLines: string[] = [];

  const flushParagraph = () => {
    const joined = paragraphLines.join('\n').trim();
    if (joined) {
      segments.push({ sectionTitle: currentHeading, text: joined });
    }
    paragraphLines = [];
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const mdHeading = trimmed.match(/^#{1,6}\s+(.+)$/);
    if (mdHeading) {
      flushParagraph();
      currentHeading = mdHeading[1].trim().slice(0, 120);
      continue;
    }

    const upperSection = trimmed.match(/^SECTION\s+\d+\s+[—-]\s+(.+)$/i);
    if (upperSection) {
      flushParagraph();
      currentHeading = trimmed.slice(0, 120);
      continue;
    }

    if (!trimmed) {
      flushParagraph();
      continue;
    }

    paragraphLines.push(line);
  }
  flushParagraph();

  return segments;
}

/**
 * Splits a long paragraph into sentence-aligned pieces so chunks never break
 * mid-sentence unless a single sentence itself exceeds maxTokens.
 */
function splitIntoSentences(text: string): string[] {
  const rawSentences = text
    .split(/(?<=[.!?])\s+(?=[A-Z0-9"'([])/g)
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawSentences.length <= 1) {
    return [text.trim()];
  }
  return rawSentences;
}

function takeTrailingOverlap(text: string, overlapTokens: number): string {
  if (overlapTokens <= 0) return '';
  const maxOverlapChars = overlapTokens * 4;
  if (text.length <= maxOverlapChars) {
    return text;
  }

  const tail = text.slice(text.length - maxOverlapChars);
  // Start overlap at a clean sentence or word boundary.
  const sentenceStart = tail.search(/[.!?]\s+/);
  if (sentenceStart >= 0 && sentenceStart < tail.length - 20) {
    return tail.slice(sentenceStart + 2).trim();
  }
  const wordStart = tail.indexOf(' ');
  if (wordStart >= 0 && wordStart < tail.length - 10) {
    return tail.slice(wordStart + 1).trim();
  }
  return tail.trim();
}

/**
 * Splits document text into natural-boundary chunks of 500–1000 tokens
 * (default target: 700 tokens) with ~100 token overlap between adjacent chunks.
 */
export function chunkWithTokenWindow(
  text: string,
  defaultHeading: string,
  options: TokenWindowChunkOptions = {},
): TokenWindowChunk[] {
  const targetTokens = Math.min(
    Math.max(500, options.targetTokens ?? DEFAULT_TARGET_TOKENS),
    1000,
  );
  const maxTokens = Math.max(
    targetTokens,
    options.maxTokens ?? DEFAULT_MAX_TOKENS,
  );
  const overlapTokens = Math.min(
    Math.max(0, options.overlapTokens ?? DEFAULT_OVERLAP_TOKENS),
    Math.floor(targetTokens / 3),
  );
  const ingestedAt = new Date().toISOString();

  const segments = splitIntoParagraphSegments(text, defaultHeading);
  if (segments.length === 0) {
    return [];
  }

  // Expand oversized single paragraphs along sentence boundaries.
  const atomicSegments: TextSegment[] = [];
  for (const seg of segments) {
    if (estimateTokenCount(seg.text) <= maxTokens) {
      atomicSegments.push(seg);
      continue;
    }
    for (const sentence of splitIntoSentences(seg.text)) {
      atomicSegments.push({ sectionTitle: seg.sectionTitle, text: sentence });
    }
  }

  const chunks: TokenWindowChunk[] = [];
  let bufferParts: string[] = [];
  let bufferHeading = atomicSegments[0].sectionTitle;
  let bufferTokens = 0;

  const flushChunk = (carryOverlap: boolean) => {
    const content = bufferParts.join('\n\n').trim();
    if (!content) return;

    chunks.push({
      chunkIndex: chunks.length,
      sectionTitle: bufferHeading,
      content,
      estimatedTokens: estimateTokenCount(content),
      contentHash: computeSha256(`${bufferHeading}\n${content}`),
      ingestedAt,
    });

    if (carryOverlap && overlapTokens > 0) {
      const overlap = takeTrailingOverlap(content, overlapTokens);
      if (overlap && estimateTokenCount(overlap) < targetTokens) {
        bufferParts = [overlap];
        bufferTokens = estimateTokenCount(overlap);
        return;
      }
    }

    bufferParts = [];
    bufferTokens = 0;
  };

  for (const seg of atomicSegments) {
    const segTokens = estimateTokenCount(seg.text);

    // Flush when section heading shifts after reaching meaningful chunk weight,
    // or when appending would cross target/max window.
    if (bufferParts.length > 0) {
      const exceedsMax = bufferTokens + segTokens > maxTokens;
      const headingShiftReady =
        seg.sectionTitle !== bufferHeading && bufferTokens >= 200;
      const reachedTarget = bufferTokens >= targetTokens;

      if (exceedsMax || headingShiftReady || reachedTarget) {
        flushChunk(seg.sectionTitle === bufferHeading);
        bufferHeading = seg.sectionTitle;
      }
    } else {
      bufferHeading = seg.sectionTitle;
    }

    bufferParts.push(seg.text);
    bufferTokens += segTokens;
  }

  if (bufferParts.length > 0) {
    flushChunk(false);
  }

  return chunks;
}
