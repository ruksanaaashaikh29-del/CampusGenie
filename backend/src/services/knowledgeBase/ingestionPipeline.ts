import { readFile, stat } from 'node:fs/promises';
import type {
  ChunkMetadata,
  IngestionItemReport,
  IngestionReport,
  KnowledgeBaseSourceEntry,
  MultilingualEvalQuery,
  StructuredChunk,
} from '../../types/knowledgeBase.js';
import type { ChunkRepository } from '../../repositories/interfaces/ChunkRepository.js';
import type { DocumentRepository } from '../../repositories/interfaces/DocumentRepository.js';
import type { CreateChunkInput } from '../../types/repositories.js';
import {
  cleanAndInspectDocument,
  parseMultilingualEvalQueries,
} from './documentCleaner.js';
import {
  DEFAULT_KB_SOURCE_DIR,
  EVALUATION_ONLY_DOCUMENT_IDS,
  KNOWLEDGE_BASE_SOURCE_REGISTRY,
  resolveSafeSourcePath,
} from './sourceRegistry.js';
import { chunkDocument } from './structureChunker.js';

export const DEFAULT_MAX_SOURCE_FILE_BYTES = 2 * 1024 * 1024; // 2 MB

export interface KnowledgeBaseIngestionOptions {
  sourceDirectory?: string;
  registry?: ReadonlyArray<KnowledgeBaseSourceEntry>;
  maxFileBytes?: number;
  documentRepository: DocumentRepository;
  chunkRepository: ChunkRepository;
  /** Optional sidecar metadata store indexed by chunkId (avoids mutating Stage 02 repo types). */
  chunkMetadataStore?: Map<string, ChunkMetadata>;
  /** Optional per-document raw text override for deterministic unit testing. */
  fileReader?: (absolutePath: string) => Promise<string>;
}

export interface IngestedKnowledgeBaseResult {
  report: IngestionReport;
  chunkMetadata: Map<string, ChunkMetadata>;
}

function toChunkInput(chunk: StructuredChunk): CreateChunkInput {
  return {
    chunkId: chunk.chunkId,
    documentId: chunk.documentId,
    documentVersion: chunk.documentVersion,
    chunkIndex: chunk.chunkIndex,
    content: chunk.content,
    sectionTitle: chunk.sectionTitle,
    department: chunk.department,
    category: chunk.category,
    accessLevel: chunk.accessLevel,
    contentHash: chunk.contentHash,
    isMockDemoData: chunk.isMockDemoData,
  };
}

/**
 * Manually ingests the approved Stage 03 TXT knowledge base sources into
 * the injected DocumentRepository and ChunkRepository (mock stores in Stage 03).
 *
 * Guarantees:
 * - Source path confinement inside sourceDirectory (blocks traversal)
 * - Max file size enforcement
 * - Stripping of embedded metadata / instruction footers before chunking
 * - Duplicate detection via SHA-256 content hash
 * - Atomic chunk replacement when a document version or content changes
 * - Strict exclusion of evaluation-only files (Multilingual-Test-Queries.txt)
 */
export async function ingestKnowledgeBase(
  options: KnowledgeBaseIngestionOptions,
): Promise<IngestedKnowledgeBaseResult> {
  const startedAt = new Date().toISOString();
  const sourceDirectory = options.sourceDirectory ?? DEFAULT_KB_SOURCE_DIR;
  const registry = options.registry ?? KNOWLEDGE_BASE_SOURCE_REGISTRY;
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_SOURCE_FILE_BYTES;
  const chunkMetadata =
    options.chunkMetadataStore ?? new Map<string, ChunkMetadata>();
  const readText =
    options.fileReader ??
    (async (filePath: string) => {
      const info = await stat(filePath);
      if (!info.isFile()) {
        throw new Error('Source path is not a regular file');
      }
      if (info.size > maxFileBytes) {
        throw new Error(
          `Source file exceeds maximum allowed size of ${maxFileBytes} bytes`,
        );
      }
      return readFile(filePath, 'utf8');
    });

  const items: IngestionItemReport[] = [];
  const multilingualEvalQueries: MultilingualEvalQuery[] = [];
  let ingestedCount = 0;
  let updatedCount = 0;
  let skippedDuplicateCount = 0;
  let excludedEvaluationCount = 0;
  let failedCount = 0;
  let totalChunksIndexed = 0;

  for (const entry of registry) {
    try {
      const safePath = resolveSafeSourcePath(sourceDirectory, entry.filename);
      const rawText = await readText(safePath);

      if (!rawText.trim()) {
        throw new Error('Source file is empty');
      }

      const isEvalOnly =
        !entry.indexForRetrieval ||
        entry.authorityLevel === 'evaluation_reference' ||
        EVALUATION_ONLY_DOCUMENT_IDS.has(entry.documentId);

      const cleaned = cleanAndInspectDocument(entry, rawText);

      if (isEvalOnly) {
        const parsedQueries = parseMultilingualEvalQueries(
          entry.documentId,
          rawText,
        );
        multilingualEvalQueries.push(...parsedQueries);

        const existing = await options.documentRepository.getDocumentById(
          entry.documentId,
        );
        if (!existing) {
          await options.documentRepository.registerDocument({
            documentId: entry.documentId,
            title: entry.title,
            category: entry.category,
            department: entry.department,
            description: entry.description,
            sourceOwner: entry.sourceOwner,
            authorityLevel: 'evaluation_reference',
            confidentialityLevel: entry.confidentialityLevel,
            version: entry.version,
            status: 'inactive',
            contentHash: cleaned.rawSha256,
            effectiveFrom: entry.effectiveFrom,
            isMockDemoData: entry.isMockDemoData,
          });
        } else if (existing.contentHash !== cleaned.rawSha256) {
          await options.documentRepository.updateDocumentMetadata(
            entry.documentId,
            {
              version: entry.version,
              contentHash: cleaned.rawSha256,
              effectiveFrom: entry.effectiveFrom,
            },
          );
        }

        // Defensively guarantee zero indexed chunks exist for evaluation files.
        await options.chunkRepository.deleteChunksByDocumentId(
          entry.documentId,
        );
        for (const [chunkId, meta] of chunkMetadata.entries()) {
          if (meta.documentId === entry.documentId) {
            chunkMetadata.delete(chunkId);
          }
        }

        excludedEvaluationCount += 1;
        items.push({
          documentId: entry.documentId,
          filename: entry.filename,
          status: 'excluded_evaluation_only',
          chunkCount: 0,
          rawSha256: cleaned.rawSha256,
          normalizedSha256: cleaned.normalizedSha256,
          strippedFooterCount: cleaned.strippedFooters.length,
          pendingConfirmationCount: cleaned.pendingItems.length,
          warnings: cleaned.warnings,
        });
        continue;
      }

      const existing = await options.documentRepository.getDocumentById(
        entry.documentId,
      );

      // Skip re-chunking when both normalized content hash and version are unchanged.
      if (
        existing &&
        existing.contentHash === cleaned.normalizedSha256 &&
        existing.version === entry.version
      ) {
        const existingChunks =
          await options.chunkRepository.getChunksByDocumentId(
            entry.documentId,
            entry.version,
          );
        if (existingChunks.length > 0) {
          skippedDuplicateCount += 1;
          totalChunksIndexed += existingChunks.length;
          items.push({
            documentId: entry.documentId,
            filename: entry.filename,
            status: 'skipped_duplicate',
            chunkCount: existingChunks.length,
            rawSha256: cleaned.rawSha256,
            normalizedSha256: cleaned.normalizedSha256,
            strippedFooterCount: cleaned.strippedFooters.length,
            pendingConfirmationCount: cleaned.pendingItems.length,
            warnings: cleaned.warnings,
          });
          continue;
        }
      }

      const chunks = chunkDocument(cleaned);
      if (chunks.length === 0) {
        throw new Error('No structured chunks produced from document body');
      }

      if (!existing) {
        await options.documentRepository.registerDocument({
          documentId: entry.documentId,
          title: entry.title,
          category: entry.category,
          department: entry.department,
          description: entry.description,
          sourceOwner: entry.sourceOwner,
          authorityLevel: entry.authorityLevel,
          confidentialityLevel: entry.confidentialityLevel,
          version: entry.version,
          status: entry.targetStatus,
          contentHash: cleaned.normalizedSha256,
          effectiveFrom: entry.effectiveFrom,
          isMockDemoData: entry.isMockDemoData,
        });
        await options.chunkRepository.saveChunks(chunks.map(toChunkInput));
        ingestedCount += 1;
      } else {
        await options.documentRepository.updateDocumentMetadata(
          entry.documentId,
          {
            title: entry.title,
            category: entry.category,
            department: entry.department,
            description: entry.description,
            sourceOwner: entry.sourceOwner,
            authorityLevel: entry.authorityLevel,
            confidentialityLevel: entry.confidentialityLevel,
            version: entry.version,
            contentHash: cleaned.normalizedSha256,
            effectiveFrom: entry.effectiveFrom,
          },
        );
        await options.documentRepository.setDocumentStatus(
          entry.documentId,
          entry.targetStatus,
        );
        await options.chunkRepository.replaceChunksForDocument(
          entry.documentId,
          entry.version,
          chunks.map(toChunkInput),
        );
        updatedCount += 1;
      }

      // Replace sidecar metadata entries for this documentId.
      for (const [chunkId, meta] of chunkMetadata.entries()) {
        if (meta.documentId === entry.documentId) {
          chunkMetadata.delete(chunkId);
        }
      }
      for (const chunk of chunks) {
        chunkMetadata.set(chunk.chunkId, chunk.metadata);
      }

      totalChunksIndexed += chunks.length;
      items.push({
        documentId: entry.documentId,
        filename: entry.filename,
        status: existing ? 'updated' : 'ingested',
        chunkCount: chunks.length,
        rawSha256: cleaned.rawSha256,
        normalizedSha256: cleaned.normalizedSha256,
        strippedFooterCount: cleaned.strippedFooters.length,
        pendingConfirmationCount: cleaned.pendingItems.length,
        warnings: cleaned.warnings,
      });
    } catch (error) {
      failedCount += 1;
      items.push({
        documentId: entry.documentId,
        filename: entry.filename,
        status: 'failed',
        chunkCount: 0,
        strippedFooterCount: 0,
        pendingConfirmationCount: 0,
        warnings: [],
        error:
          error instanceof Error ? error.message : 'Unknown ingestion failure',
      });
    }
  }

  return {
    report: {
      startedAt,
      completedAt: new Date().toISOString(),
      sourceDirectory,
      totalSources: registry.length,
      ingestedCount,
      updatedCount,
      skippedDuplicateCount,
      excludedEvaluationCount,
      failedCount,
      totalChunksIndexed,
      items,
      multilingualEvalQueries,
    },
    chunkMetadata,
  };
}
