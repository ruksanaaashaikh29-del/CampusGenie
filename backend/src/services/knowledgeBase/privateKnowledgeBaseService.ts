import crypto from 'node:crypto';
import type { RetrievalResultItem } from '../../types/retrieval.js';
import {
  CapacityExceededError,
  ConflictError,
  NotFoundError,
} from '../../utils/errors.js';
import { computeSha256 } from './documentCleaner.js';
import {
  DEFAULT_MAX_KB_FILE_BYTES,
  SUPPORTED_KB_FORMATS,
  parseKbDocument,
  type SupportedKbFormat,
} from './documentParser.js';
import { chunkWithTokenWindow } from './tokenWindowChunker.js';
import { tokenize } from '../retrieval/tokenizer.js';

export interface PrivateKbDocumentRecord {
  documentId: string;
  ownerSessionRef: string;
  name: string;
  title: string;
  sourcePath: string;
  format: SupportedKbFormat;
  sizeBytes: number;
  chunkCount: number;
  version: number;
  contentHash: string;
  ingestedAt: string;
  updatedAt: string;
  warnings: string[];
  extractedText: string;
}

export interface PrivateKbDocumentPublic {
  documentId: string;
  name: string;
  title: string;
  sourcePath: string;
  format: SupportedKbFormat;
  sizeBytes: number;
  chunkCount: number;
  version: number;
  ingestedAt: string;
  updatedAt: string;
  warnings: string[];
}

export interface PrivateKbChunkRecord {
  chunkId: string;
  documentId: string;
  ownerSessionRef: string;
  documentName: string;
  documentTitle: string;
  documentVersion: number;
  sourcePath: string;
  chunkIndex: number;
  sectionTitle: string;
  content: string;
  estimatedTokens: number;
  contentHash: string;
  ingestedAt: string;
  citationLabel: string;
}

export interface PrivateKbStatus {
  totalDocuments: number;
  totalChunks: number;
  indexSizeBytes: number;
  maxDocuments: number;
  maxChunks: number;
  maxFileSizeBytes: number;
  lastUpdatedAt: string | null;
  supportedFormats: ReadonlyArray<SupportedKbFormat>;
}

export interface IngestPrivateDocInput {
  filename: string;
  title?: string;
  sourcePath?: string;
  content?: string;
  contentBase64?: string;
}

export interface PrivateKbServiceOptions {
  maxDocumentsPerSession?: number;
  maxChunksPerSession?: number;
  maxFileBytes?: number;
}

const DEFAULT_MAX_DOCS_PER_SESSION = 20;
const DEFAULT_MAX_CHUNKS_PER_SESSION = 400;

function toPublicDocument(
  record: PrivateKbDocumentRecord,
): PrivateKbDocumentPublic {
  return {
    documentId: record.documentId,
    name: record.name,
    title: record.title,
    sourcePath: record.sourcePath,
    format: record.format,
    sizeBytes: record.sizeBytes,
    chunkCount: record.chunkCount,
    version: record.version,
    ingestedAt: record.ingestedAt,
    updatedAt: record.updatedAt,
    warnings: [...record.warnings],
  };
}

/**
 * Session-isolated private RAG knowledge base implementing Skill_KB v0.3.0:
 * - Supports Markdown, TXT, JSON, CSV, HTML, and text-based PDFs
 * - Chunks with 500–1000 token window & ~100 token overlap at natural boundaries
 * - Detects duplicates by SHA-256 content hash and filename
 * - Strictly isolates documents and chunks per authenticated sessionRef
 * - Supports list, ingest, update, remove, status, and grounded retrieval
 * - Never exposes raw embeddings or internal vector math to callers
 */
export class PrivateKnowledgeBaseService {
  private readonly docsBySession = new Map<
    string,
    Map<string, PrivateKbDocumentRecord>
  >();
  private readonly chunksBySession = new Map<
    string,
    Map<string, PrivateKbChunkRecord[]>
  >();
  private readonly maxDocumentsPerSession: number;
  private readonly maxChunksPerSession: number;
  private readonly maxFileBytes: number;

  constructor(options: PrivateKbServiceOptions = {}) {
    this.maxDocumentsPerSession =
      options.maxDocumentsPerSession ?? DEFAULT_MAX_DOCS_PER_SESSION;
    this.maxChunksPerSession =
      options.maxChunksPerSession ?? DEFAULT_MAX_CHUNKS_PER_SESSION;
    this.maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_KB_FILE_BYTES;
  }

  private getDocMap(sessionRef: string): Map<string, PrivateKbDocumentRecord> {
    let map = this.docsBySession.get(sessionRef);
    if (!map) {
      map = new Map();
      this.docsBySession.set(sessionRef, map);
    }
    return map;
  }

  private getChunkMap(sessionRef: string): Map<string, PrivateKbChunkRecord[]> {
    let map = this.chunksBySession.get(sessionRef);
    if (!map) {
      map = new Map();
      this.chunksBySession.set(sessionRef, map);
    }
    return map;
  }

  private countChunks(sessionRef: string): number {
    const chunkMap = this.chunksBySession.get(sessionRef);
    if (!chunkMap) return 0;
    let total = 0;
    for (const list of chunkMap.values()) {
      total += list.length;
    }
    return total;
  }

  public ingestDocument(
    sessionRef: string,
    input: IngestPrivateDocInput,
  ): PrivateKbDocumentPublic {
    const docMap = this.getDocMap(sessionRef);
    const chunkMap = this.getChunkMap(sessionRef);

    if (docMap.size >= this.maxDocumentsPerSession) {
      throw new CapacityExceededError(
        `Private knowledge base limit reached (${this.maxDocumentsPerSession} documents). Remove an older document before uploading another.`,
      );
    }

    const parsed = parseKbDocument({
      filename: input.filename,
      sourcePath: input.sourcePath,
      content: input.content,
      contentBase64: input.contentBase64,
      maxFileBytes: this.maxFileBytes,
    });

    const contentHash = computeSha256(parsed.extractedText);

    // Duplicate detection by normalized content hash or filename inside this session only.
    for (const existing of docMap.values()) {
      if (existing.contentHash === contentHash) {
        throw new ConflictError(
          `Duplicate content detected: this document matches "${existing.name}" already in your knowledge base. Use Update to replace it instead.`,
        );
      }
      if (
        existing.name.toLowerCase() === parsed.sanitizedFilename.toLowerCase()
      ) {
        throw new ConflictError(
          `A document named "${existing.name}" already exists in your knowledge base. Use Update to replace its contents.`,
        );
      }
    }

    const title =
      input.title?.trim() ||
      parsed.sanitizedFilename.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
    const windowed = chunkWithTokenWindow(parsed.extractedText, title);
    if (windowed.length === 0) {
      throw new ConflictError(
        'No indexable chunks were created from this file.',
      );
    }

    const currentChunks = this.countChunks(sessionRef);
    if (currentChunks + windowed.length > this.maxChunksPerSession) {
      throw new CapacityExceededError(
        `Adding this document (${windowed.length} chunks) exceeds your private index capacity (${this.maxChunksPerSession} chunks). Remove unused documents and try again.`,
      );
    }

    const nowIso = new Date().toISOString();
    const documentId = `KB-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
    const docRecord: PrivateKbDocumentRecord = {
      documentId,
      ownerSessionRef: sessionRef,
      name: parsed.sanitizedFilename,
      title,
      sourcePath: parsed.sourcePath,
      format: parsed.format,
      sizeBytes: parsed.sizeBytes,
      chunkCount: windowed.length,
      version: 1,
      contentHash,
      ingestedAt: nowIso,
      updatedAt: nowIso,
      warnings: parsed.warnings,
      extractedText: parsed.extractedText,
    };

    const chunkRecords: PrivateKbChunkRecord[] = windowed.map((chunk) => ({
      chunkId: `${documentId}-c${String(chunk.chunkIndex + 1).padStart(2, '0')}`,
      documentId,
      ownerSessionRef: sessionRef,
      documentName: parsed.sanitizedFilename,
      documentTitle: title,
      documentVersion: 1,
      sourcePath: parsed.sourcePath,
      chunkIndex: chunk.chunkIndex,
      sectionTitle: chunk.sectionTitle,
      content: chunk.content,
      estimatedTokens: chunk.estimatedTokens,
      contentHash: chunk.contentHash,
      ingestedAt: chunk.ingestedAt,
      citationLabel: `[Source: ${parsed.sanitizedFilename}, Section: ${chunk.sectionTitle}]`,
    }));

    docMap.set(documentId, docRecord);
    chunkMap.set(documentId, chunkRecords);

    return toPublicDocument(docRecord);
  }

  public updateDocument(
    sessionRef: string,
    documentId: string,
    input: IngestPrivateDocInput,
  ): PrivateKbDocumentPublic {
    const docMap = this.docsBySession.get(sessionRef);
    const chunkMap = this.chunksBySession.get(sessionRef);
    const existing = docMap?.get(documentId);
    if (!docMap || !chunkMap || !existing) {
      throw new NotFoundError('Document was not found in your knowledge base.');
    }

    const parsed = parseKbDocument({
      filename: input.filename || existing.name,
      sourcePath: input.sourcePath ?? existing.sourcePath,
      content: input.content,
      contentBase64: input.contentBase64,
      maxFileBytes: this.maxFileBytes,
    });

    const contentHash = computeSha256(parsed.extractedText);
    const title =
      input.title?.trim() ||
      existing.title ||
      parsed.sanitizedFilename.replace(/\.[^.]+$/, '');

    const windowed = chunkWithTokenWindow(parsed.extractedText, title);
    const otherChunksCount = this.countChunks(sessionRef) - existing.chunkCount;
    if (otherChunksCount + windowed.length > this.maxChunksPerSession) {
      throw new CapacityExceededError(
        `Updating this document (${windowed.length} chunks) exceeds your private index capacity (${this.maxChunksPerSession} chunks).`,
      );
    }

    const nextVersion = existing.version + 1;
    const nowIso = new Date().toISOString();
    const updatedRecord: PrivateKbDocumentRecord = {
      ...existing,
      name: parsed.sanitizedFilename,
      title,
      sourcePath: parsed.sourcePath,
      format: parsed.format,
      sizeBytes: parsed.sizeBytes,
      chunkCount: windowed.length,
      version: nextVersion,
      contentHash,
      updatedAt: nowIso,
      warnings: parsed.warnings,
      extractedText: parsed.extractedText,
    };

    const chunkRecords: PrivateKbChunkRecord[] = windowed.map((chunk) => ({
      chunkId: `${documentId}-v${nextVersion}-c${String(chunk.chunkIndex + 1).padStart(2, '0')}`,
      documentId,
      ownerSessionRef: sessionRef,
      documentName: parsed.sanitizedFilename,
      documentTitle: title,
      documentVersion: nextVersion,
      sourcePath: parsed.sourcePath,
      chunkIndex: chunk.chunkIndex,
      sectionTitle: chunk.sectionTitle,
      content: chunk.content,
      estimatedTokens: chunk.estimatedTokens,
      contentHash: chunk.contentHash,
      ingestedAt: chunk.ingestedAt,
      citationLabel: `[Source: ${parsed.sanitizedFilename}, Section: ${chunk.sectionTitle}]`,
    }));

    // Atomically replace previous version's chunks.
    docMap.set(documentId, updatedRecord);
    chunkMap.set(documentId, chunkRecords);

    return toPublicDocument(updatedRecord);
  }

  public listDocuments(sessionRef: string): PrivateKbDocumentPublic[] {
    const docMap = this.docsBySession.get(sessionRef);
    if (!docMap) return [];
    return Array.from(docMap.values())
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map(toPublicDocument);
  }

  /**
   * Returns raw extracted text and metadata strictly for the owning sessionRef
   * so RAG Pipeline Studio can run chunking, boundary, and design analysis
   * without cross-session leakage or overlap distortion.
   */
  public getSessionDocumentsForAnalysis(sessionRef: string): Array<{
    documentId: string;
    name: string;
    title: string;
    sourcePath: string;
    format: SupportedKbFormat;
    text: string;
    ingestedAt: string;
  }> {
    const docMap = this.docsBySession.get(sessionRef);
    if (!docMap) return [];
    return Array.from(docMap.values())
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .map((doc) => ({
        documentId: doc.documentId,
        name: doc.name,
        title: doc.title,
        sourcePath: doc.sourcePath,
        format: doc.format,
        text: doc.extractedText,
        ingestedAt: doc.ingestedAt,
      }));
  }

  public removeDocument(sessionRef: string, documentId: string): boolean {
    const docMap = this.docsBySession.get(sessionRef);
    const chunkMap = this.chunksBySession.get(sessionRef);
    if (!docMap || !docMap.has(documentId)) {
      return false;
    }
    docMap.delete(documentId);
    chunkMap?.delete(documentId);
    return true;
  }

  public getStatus(sessionRef: string): PrivateKbStatus {
    const docs = this.listDocuments(sessionRef);
    const indexSizeBytes = docs.reduce((sum, doc) => sum + doc.sizeBytes, 0);
    const totalChunks = docs.reduce((sum, doc) => sum + doc.chunkCount, 0);
    const lastUpdatedAt = docs.length > 0 ? docs[0].updatedAt : null;

    return {
      totalDocuments: docs.length,
      totalChunks,
      indexSizeBytes,
      maxDocuments: this.maxDocumentsPerSession,
      maxChunks: this.maxChunksPerSession,
      maxFileSizeBytes: this.maxFileBytes,
      lastUpdatedAt,
      supportedFormats: SUPPORTED_KB_FORMATS,
    };
  }

  /**
   * Searches strictly within this sessionRef's private documents.
   * Returns RetrievalResultItem entries compatible with the existing RAG pipeline.
   */
  public retrieve(
    sessionRef: string,
    query: string,
    topK = 6,
  ): RetrievalResultItem[] {
    const chunkMap = this.chunksBySession.get(sessionRef);
    if (!chunkMap || chunkMap.size === 0) return [];

    const queryTokens = Array.from(new Set(tokenize(query)));
    if (queryTokens.length === 0) return [];
    const lowerQuery = query.toLowerCase().trim();

    const scored: Array<{
      chunk: PrivateKbChunkRecord;
      score: number;
      matchedTerms: string[];
    }> = [];

    for (const chunkList of chunkMap.values()) {
      for (const chunk of chunkList) {
        const lowerContent = chunk.content.toLowerCase();
        const lowerSection = chunk.sectionTitle.toLowerCase();
        const lowerDocName = chunk.documentName.toLowerCase();
        const contentTokenSet = new Set(tokenize(chunk.content));
        const sectionTokenSet = new Set(
          tokenize(`${chunk.sectionTitle} ${chunk.documentTitle}`),
        );

        const matchedTerms: string[] = [];
        let rawScore = 0;

        for (const term of queryTokens) {
          const inSection = sectionTokenSet.has(term);
          const inContent = contentTokenSet.has(term);
          if (inSection || inContent) {
            matchedTerms.push(term);
            rawScore += inSection ? 0.024 : 0.015;
          } else if (
            term.length >= 4 &&
            (lowerContent.includes(term) ||
              lowerSection.includes(term) ||
              lowerDocName.includes(term))
          ) {
            matchedTerms.push(term);
            rawScore += 0.012;
          }
        }

        if (matchedTerms.length === 0) continue;

        // Coverage boost + exact phrase bonus.
        const coverage = matchedTerms.length / queryTokens.length;
        rawScore += coverage * 0.02;
        if (lowerQuery.length >= 6 && lowerContent.includes(lowerQuery)) {
          rawScore += 0.03;
        }

        scored.push({ chunk, score: rawScore, matchedTerms });
      }
    }

    scored.sort((a, b) => b.score - a.score);
    const maxScore = scored[0]?.score ?? 1;

    return scored.slice(0, topK).map((entry, idx) => ({
      chunkId: entry.chunk.chunkId,
      documentId: entry.chunk.documentId,
      documentTitle: entry.chunk.documentTitle,
      documentVersion: `v${entry.chunk.documentVersion}`,
      sectionTitle: entry.chunk.sectionTitle,
      content: entry.chunk.content,
      department: 'Private',
      category: 'Private KB',
      accessLevel: 'internal',
      score: Number(entry.score.toFixed(6)),
      normalizedScore: Number((entry.score / maxScore).toFixed(4)),
      rank: idx + 1,
      strategyScores: {
        keyword: Number(entry.score.toFixed(6)),
      },
      matchedTerms: entry.matchedTerms,
      sourceReference: {
        documentId: entry.chunk.documentId,
        documentTitle: entry.chunk.documentName,
        documentVersion: `v${entry.chunk.documentVersion}`,
        chunkId: entry.chunk.chunkId,
        sectionTitle: entry.chunk.sectionTitle,
      },
      citationLabel: entry.chunk.citationLabel,
      hasPendingConfirmation: /PENDING CONFIRMATION/i.test(entry.chunk.content),
      pendingItems: [],
      isMockDemoData: false,
    }));
  }

  public clearSession(sessionRef: string): void {
    this.docsBySession.delete(sessionRef);
    this.chunksBySession.delete(sessionRef);
  }
}
