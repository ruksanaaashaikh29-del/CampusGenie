import { cleanAndInspectDocument } from '../knowledgeBase/documentCleaner.js';
import { getSourceEntryById } from '../knowledgeBase/sourceRegistry.js';
import { chunkDocument } from '../knowledgeBase/structureChunker.js';
import {
  chunkWithTokenWindow,
  estimateTokenCount,
} from '../knowledgeBase/tokenWindowChunker.js';
import { tokenize } from '../retrieval/tokenizer.js';
import { estimateCostAndStorage } from './ragCorpusAnalyzer.js';
import type {
  RagAnalyzedChunkSample,
  RagBoundaryQualityAudit,
  RagChunkAnalysisResult,
  RagChunkStrategy,
  RagCorpusDocumentInput,
  RagMetadataPreservationAudit,
} from './ragPipelineTypes.js';

interface InternalChunk {
  chunkId: string;
  documentId: string;
  documentName: string;
  sourcePath: string;
  sectionTitle: string | null;
  pageNumber: number | null;
  ingestedAt: string | null;
  content: string;
  overlapTokensApplied: number;
  boundaryEndType: 'natural' | 'mid_paragraph' | 'mid_sentence';
}

const DEFAULT_CHUNK_SIZE = 512;
const MIN_CHUNK_SIZE = 128;
const MAX_CHUNK_SIZE = 2048;

function clampChunkSize(size?: number): number {
  const n = Math.round(size ?? DEFAULT_CHUNK_SIZE);
  if (!Number.isFinite(n)) return DEFAULT_CHUNK_SIZE;
  return Math.min(Math.max(MIN_CHUNK_SIZE, n), MAX_CHUNK_SIZE);
}

function resolveOverlap(chunkSize: number, explicit?: number): number {
  if (explicit !== undefined && Number.isFinite(explicit)) {
    return Math.min(
      Math.max(0, Math.round(explicit)),
      Math.floor(chunkSize / 3),
    );
  }
  return Math.min(100, Math.max(24, Math.round(chunkSize * 0.15)));
}

function detectPageNumber(text: string): number | null {
  const match = text.match(/(?:^|\n)\s*(?:\[Page\s+(\d+)\]|Page\s+(\d+)\b)/i);
  if (!match) return null;
  const num = Number.parseInt(match[1] ?? match[2] ?? '', 10);
  return Number.isFinite(num) && num > 0 ? num : null;
}

function detectNearestHeading(text: string, fallback: string): string {
  const lines = text.split('\n');
  for (const raw of lines) {
    const line = raw.trim();
    const md = line.match(/^#{1,6}\s+(.+)$/);
    if (md) return md[1].trim().slice(0, 120);
    if (/^(?:SECTION\s+\d+|RULE\s+\d+|UNIT\s+\d+)/i.test(line)) {
      return line.slice(0, 120);
    }
  }
  return fallback;
}

/**
 * Classifies how cleanly a chunk ends relative to the next chunk in the same doc.
 */
function classifyBoundaryEnd(
  chunkText: string,
  isLastInDoc: boolean,
  nextChunkStartsAtHeading: boolean,
): 'natural' | 'mid_paragraph' | 'mid_sentence' {
  if (isLastInDoc || nextChunkStartsAtHeading) return 'natural';
  const trimmed = chunkText.trimEnd();
  if (!trimmed) return 'natural';
  const lastChar = trimmed[trimmed.length - 1];
  if (
    lastChar === '.' ||
    lastChar === '!' ||
    lastChar === '?' ||
    lastChar === ':'
  ) {
    return 'natural';
  }
  if (trimmed.includes('\n')) {
    const lastLine = trimmed.split('\n').pop()?.trim() ?? '';
    if (
      /^[-*•]\s+/.test(lastLine) ||
      /^\d+[.)]\s+/.test(lastLine) ||
      /^[A-Za-z][^:]{0,40}:\s+\S/.test(lastLine) ||
      /\|/.test(lastLine)
    ) {
      return 'mid_paragraph';
    }
  }
  return 'mid_sentence';
}

function chunkFixed(
  doc: RagCorpusDocumentInput,
  chunkSize: number,
  overlapTokens: number,
): InternalChunk[] {
  const normalized = doc.text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const charWindow = chunkSize * 4;
  const charOverlap = Math.min(overlapTokens * 4, Math.floor(charWindow / 3));
  const step = Math.max(64, charWindow - charOverlap);

  const slices: Array<{ start: number; text: string }> = [];
  for (let start = 0; start < normalized.length; start += step) {
    const end = Math.min(normalized.length, start + charWindow);
    const slice = normalized.slice(start, end).trim();
    if (slice) slices.push({ start, text: slice });
    if (end >= normalized.length) break;
  }

  return slices.map((entry, idx) => {
    const nextText = slices[idx + 1]?.text ?? '';
    const nextIsHeading = /^(?:#{1,6}\s+|SECTION\s+\d+|RULE\s+\d+)/i.test(
      nextText.trimStart(),
    );
    return {
      chunkId: `${doc.documentId}-fx-${String(idx + 1).padStart(2, '0')}`,
      documentId: doc.documentId,
      documentName: doc.name,
      sourcePath: doc.sourcePath,
      sectionTitle: null, // Fixed-size window does not track heading hierarchy
      pageNumber: detectPageNumber(entry.text),
      ingestedAt: doc.ingestedAt ?? new Date().toISOString(),
      content: entry.text,
      overlapTokensApplied: idx === 0 ? 0 : overlapTokens,
      boundaryEndType: classifyBoundaryEnd(
        entry.text,
        idx === slices.length - 1,
        nextIsHeading,
      ),
    };
  });
}

function recursiveSplitText(
  text: string,
  maxChars: number,
  separators: ReadonlyArray<string>,
): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxChars || separators.length === 0) {
    return [trimmed];
  }

  const [sep, ...rest] = separators;
  const parts = trimmed
    .split(sep)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length <= 1) {
    return recursiveSplitText(trimmed, maxChars, rest);
  }

  const results: string[] = [];
  let buffer = '';
  for (const part of parts) {
    const candidate = buffer ? `${buffer}${sep}${part}` : part;
    if (candidate.length <= maxChars) {
      buffer = candidate;
      continue;
    }
    if (buffer) {
      results.push(buffer);
      buffer = '';
    }
    if (part.length <= maxChars) {
      buffer = part;
    } else {
      results.push(...recursiveSplitText(part, maxChars, rest));
    }
  }
  if (buffer) results.push(buffer);
  return results;
}

function chunkRecursive(
  doc: RagCorpusDocumentInput,
  chunkSize: number,
  overlapTokens: number,
): InternalChunk[] {
  const normalized = doc.text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const maxChars = chunkSize * 4;
  const rawParts = recursiveSplitText(normalized, maxChars, [
    '\n\n',
    '\n',
    '. ',
    ' ',
  ]);

  let currentHeading = doc.title;
  const overlapChars = overlapTokens * 4;
  const chunks: InternalChunk[] = [];

  for (let i = 0; i < rawParts.length; i += 1) {
    const basePart = rawParts[i];
    currentHeading = detectNearestHeading(basePart, currentHeading);
    const prevTail =
      i > 0 && overlapChars > 0
        ? rawParts[i - 1].slice(
            Math.max(0, rawParts[i - 1].length - overlapChars),
          )
        : '';
    const trimmedTail = prevTail.trim();
    const content = trimmedTail ? `${trimmedTail}\n${basePart}` : basePart;
    const nextText = rawParts[i + 1] ?? '';
    const nextIsHeading = /^(?:#{1,6}\s+|SECTION\s+\d+|RULE\s+\d+)/i.test(
      nextText.trimStart(),
    );
    chunks.push({
      chunkId: `${doc.documentId}-rc-${String(i + 1).padStart(2, '0')}`,
      documentId: doc.documentId,
      documentName: doc.name,
      sourcePath: doc.sourcePath,
      sectionTitle: currentHeading,
      pageNumber: detectPageNumber(basePart),
      ingestedAt: doc.ingestedAt ?? new Date().toISOString(),
      content,
      overlapTokensApplied: i === 0 ? 0 : estimateTokenCount(trimmedTail),
      boundaryEndType: classifyBoundaryEnd(
        basePart,
        i === rawParts.length - 1,
        nextIsHeading,
      ),
    });
  }

  return chunks;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

/**
 * Local zero-dependency semantic chunker heuristic: detects topic shifts
 * between adjacent paragraphs via lexical Jaccard similarity drop and enforces
 * target chunkSize ceiling without calling external embedding APIs.
 */
function chunkSemantic(
  doc: RagCorpusDocumentInput,
  chunkSize: number,
  overlapTokens: number,
): InternalChunk[] {
  const normalized = doc.text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const paragraphs = normalized
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return [];

  const groups: string[][] = [[paragraphs[0]]];
  let groupTokens = estimateTokenCount(paragraphs[0]);
  let prevTokens = new Set(tokenize(paragraphs[0]));

  for (let i = 1; i < paragraphs.length; i += 1) {
    const para = paragraphs[i];
    const pTokens = estimateTokenCount(para);
    const tokenSet = new Set(tokenize(para));
    const sim = jaccardSimilarity(prevTokens, tokenSet);
    const isHeading =
      /^(?:#{1,6}\s+|SECTION\s+\d+|RULE\s+\d+|UNIT\s+\d+)/i.test(para);

    const shouldBreak =
      groupTokens + pTokens > chunkSize ||
      (groupTokens >= Math.round(chunkSize * 0.45) &&
        (sim < 0.14 || isHeading));

    if (shouldBreak) {
      groups.push([para]);
      groupTokens = pTokens;
    } else {
      groups[groups.length - 1].push(para);
      groupTokens += pTokens;
    }
    prevTokens = tokenSet;
  }

  let currentHeading = doc.title;
  return groups.map((group, idx) => {
    const body = group.join('\n\n');
    currentHeading = detectNearestHeading(body, currentHeading);
    const carryOverlap =
      idx > 0 && overlapTokens > 0
        ? groups[idx - 1][groups[idx - 1].length - 1]
        : '';
    const overlapSnippet =
      carryOverlap && estimateTokenCount(carryOverlap) <= overlapTokens
        ? carryOverlap
        : '';
    const content = overlapSnippet ? `${overlapSnippet}\n\n${body}` : body;
    const nextGroupFirst = groups[idx + 1]?.[0] ?? '';
    const nextIsHeading = /^(?:#{1,6}\s+|SECTION\s+\d+|RULE\s+\d+)/i.test(
      nextGroupFirst,
    );

    return {
      chunkId: `${doc.documentId}-sm-${String(idx + 1).padStart(2, '0')}`,
      documentId: doc.documentId,
      documentName: doc.name,
      sourcePath: doc.sourcePath,
      sectionTitle: currentHeading,
      pageNumber: detectPageNumber(body),
      ingestedAt: doc.ingestedAt ?? new Date().toISOString(),
      content,
      overlapTokensApplied: overlapSnippet
        ? estimateTokenCount(overlapSnippet)
        : 0,
      boundaryEndType: classifyBoundaryEnd(
        body,
        idx === groups.length - 1,
        nextIsHeading,
      ),
    };
  });
}

function chunkDocumentAware(
  doc: RagCorpusDocumentInput,
  chunkSize: number,
  overlapTokens: number,
): InternalChunk[] {
  const sourceEntry = getSourceEntryById(doc.documentId);
  if (sourceEntry && sourceEntry.indexForRetrieval) {
    const cleaned = cleanAndInspectDocument(sourceEntry, doc.text);
    const structured = chunkDocument(cleaned);
    if (structured.length > 0) {
      return structured.map((chunk, idx) => ({
        chunkId: chunk.chunkId,
        documentId: chunk.documentId,
        documentName: doc.name,
        sourcePath: chunk.metadata.sourcePath ?? doc.sourcePath,
        sectionTitle: chunk.sectionTitle,
        pageNumber: detectPageNumber(chunk.content),
        ingestedAt:
          chunk.metadata.ingestedAt ??
          doc.ingestedAt ??
          new Date().toISOString(),
        content: chunk.content,
        overlapTokensApplied: 0, // Structure-aware splits along complete logical sections
        boundaryEndType: classifyBoundaryEnd(
          chunk.content,
          idx === structured.length - 1,
          true,
        ),
      }));
    }
  }

  // Fallback for private KB docs (or arbitrary Markdown/TXT): Skill_KB token-window chunker
  const effectiveTarget = Math.min(Math.max(500, chunkSize), 1000);
  const windowed = chunkWithTokenWindow(doc.text, doc.title, {
    targetTokens: effectiveTarget,
    maxTokens: Math.max(effectiveTarget, 1000),
    overlapTokens,
  });

  return windowed.map((chunk, idx) => {
    const nextText = windowed[idx + 1]?.content ?? '';
    const nextIsHeading =
      windowed[idx + 1]?.sectionTitle !== chunk.sectionTitle ||
      /^(?:#{1,6}\s+|SECTION\s+\d+|RULE\s+\d+)/i.test(nextText.trimStart());
    return {
      chunkId: `${doc.documentId}-da-${String(idx + 1).padStart(2, '0')}`,
      documentId: doc.documentId,
      documentName: doc.name,
      sourcePath: doc.sourcePath,
      sectionTitle: chunk.sectionTitle,
      pageNumber: detectPageNumber(chunk.content),
      ingestedAt: chunk.ingestedAt,
      content: chunk.content,
      overlapTokensApplied: idx === 0 ? 0 : overlapTokens,
      boundaryEndType: classifyBoundaryEnd(
        chunk.content,
        idx === windowed.length - 1,
        nextIsHeading,
      ),
    };
  });
}

function auditBoundaryQuality(
  chunks: ReadonlyArray<InternalChunk>,
): RagBoundaryQualityAudit {
  let natural = 0;
  let midParagraph = 0;
  let midSentence = 0;

  for (const chunk of chunks) {
    if (chunk.boundaryEndType === 'natural') natural += 1;
    else if (chunk.boundaryEndType === 'mid_paragraph') midParagraph += 1;
    else midSentence += 1;
  }

  const total = chunks.length;
  const naturalRate = total > 0 ? natural / total : 1;
  const qualityScore = Math.round(naturalRate * 100);
  const qualityLabel: RagBoundaryQualityAudit['qualityLabel'] =
    qualityScore >= 90
      ? 'excellent'
      : qualityScore >= 75
        ? 'good'
        : qualityScore >= 55
          ? 'fair'
          : 'needs_tuning';

  const notes =
    midSentence > 0
      ? `${midSentence} chunk(s) end mid-sentence; consider switching to document_aware or recursive splitting with overlap.`
      : midParagraph > 0
        ? `No mid-sentence cuts detected; ${midParagraph} chunk(s) split cleanly between list/table lines.`
        : 'All chunk boundaries align with natural section, paragraph, or sentence endings.';

  return {
    totalBoundaries: total,
    naturalBoundaryCount: natural,
    midParagraphBoundaryCount: midParagraph,
    midSentenceBoundaryCount: midSentence,
    naturalBoundaryRate: Number(naturalRate.toFixed(4)),
    qualityScore,
    qualityLabel,
    notes,
  };
}

function auditMetadataPreservation(
  chunks: ReadonlyArray<InternalChunk>,
  documents: ReadonlyArray<RagCorpusDocumentInput>,
): RagMetadataPreservationAudit {
  const total = chunks.length;
  const withSourceDocument = chunks.filter((c) =>
    Boolean(c.documentName && c.sourcePath),
  ).length;
  const withSectionHeading = chunks.filter((c) =>
    Boolean(c.sectionTitle && c.sectionTitle.trim().length > 0),
  ).length;
  const withPageNumber = chunks.filter((c) => c.pageNumber !== null).length;
  const withTimestamp = chunks.filter((c) => Boolean(c.ingestedAt)).length;
  const pageNumberApplicable = documents.some(
    (d) =>
      d.hasPageNumbers ||
      d.format === 'pdf' ||
      /\bpage\s+\d+\b|\f/i.test(d.text),
  );

  const sourceDocumentRate = total > 0 ? withSourceDocument / total : 1;
  const sectionHeadingRate = total > 0 ? withSectionHeading / total : 1;
  const pageNumberRate = total > 0 ? withPageNumber / total : 0;
  const timestampRate = total > 0 ? withTimestamp / total : 1;

  return {
    totalChunks: total,
    withSourceDocument,
    sourceDocumentRate: Number(sourceDocumentRate.toFixed(4)),
    withSectionHeading,
    sectionHeadingRate: Number(sectionHeadingRate.toFixed(4)),
    withPageNumber,
    pageNumberRate: Number(pageNumberRate.toFixed(4)),
    pageNumberApplicable,
    withTimestamp,
    timestampRate: Number(timestampRate.toFixed(4)),
    allRequiredPresent:
      sourceDocumentRate === 1 &&
      sectionHeadingRate === 1 &&
      timestampRate === 1,
  };
}

export function analyzeCorpusChunking(params: {
  documents: ReadonlyArray<RagCorpusDocumentInput>;
  strategy: RagChunkStrategy;
  chunkSize?: number;
  overlapTokens?: number;
  embeddingModel?: string;
  embeddingDimensions?: number;
  maxSamples?: number;
}): RagChunkAnalysisResult {
  const chunkSize = clampChunkSize(params.chunkSize);
  const overlapTokens = resolveOverlap(chunkSize, params.overlapTokens);
  const maxSamples = params.maxSamples ?? 5;

  const allChunks: InternalChunk[] = [];
  for (const doc of params.documents) {
    switch (params.strategy) {
      case 'fixed':
        allChunks.push(...chunkFixed(doc, chunkSize, overlapTokens));
        break;
      case 'recursive':
        allChunks.push(...chunkRecursive(doc, chunkSize, overlapTokens));
        break;
      case 'semantic':
        allChunks.push(...chunkSemantic(doc, chunkSize, overlapTokens));
        break;
      case 'document_aware':
        allChunks.push(...chunkDocumentAware(doc, chunkSize, overlapTokens));
        break;
    }
  }

  const tokenCounts = allChunks.map((c) => estimateTokenCount(c.content));
  const totalChunkTokens = tokenCounts.reduce((acc, n) => acc + n, 0);
  const avgChunkTokens =
    allChunks.length > 0 ? Math.round(totalChunkTokens / allChunks.length) : 0;
  const minChunkTokens = tokenCounts.length > 0 ? Math.min(...tokenCounts) : 0;
  const maxChunkTokens = tokenCounts.length > 0 ? Math.max(...tokenCounts) : 0;

  const sampleChunks: RagAnalyzedChunkSample[] = allChunks
    .slice(0, maxSamples)
    .map((chunk, idx) => ({
      chunkId: chunk.chunkId,
      documentId: chunk.documentId,
      documentName: chunk.documentName,
      sectionTitle: chunk.sectionTitle ?? '(missing heading)',
      sourcePath: chunk.sourcePath,
      pageNumber: chunk.pageNumber,
      estimatedTokens: tokenCounts[idx],
      overlapTokensApplied: chunk.overlapTokensApplied,
      boundaryEndType: chunk.boundaryEndType,
      preview:
        chunk.content.length > 240
          ? `${chunk.content.slice(0, 237)}...`
          : chunk.content,
    }));

  const costAndStorage = estimateCostAndStorage({
    totalTokens: totalChunkTokens,
    chunkCount: allChunks.length,
    embeddingModel: params.embeddingModel,
    dimensions: params.embeddingDimensions,
  });

  return {
    strategy: params.strategy,
    chunkSize,
    overlapTokens:
      params.strategy === 'document_aware' &&
      allChunks.every((c) => c.overlapTokensApplied === 0)
        ? 0
        : overlapTokens,
    totalChunks: allChunks.length,
    totalChunkTokens,
    avgChunkTokens,
    minChunkTokens,
    maxChunkTokens,
    boundaryQuality: auditBoundaryQuality(allChunks),
    metadataPreservation: auditMetadataPreservation(
      allChunks,
      params.documents,
    ),
    costAndStorage,
    sampleChunks,
  };
}
