import type {
  ChunkFilter,
  CreateChunkInput,
  DocumentChunkRecord,
} from '../../types/repositories.js';
import { ConflictError, ValidationError } from '../../utils/errors.js';
import type { ChunkRepository } from '../interfaces/ChunkRepository.js';
import { MOCK_CHUNKS } from './fixtures/mockData.js';

export class MockChunkRepository implements ChunkRepository {
  private readonly store = new Map<string, DocumentChunkRecord>();
  private readonly seedRecords: ReadonlyArray<DocumentChunkRecord>;

  constructor(seedRecords: ReadonlyArray<DocumentChunkRecord> = MOCK_CHUNKS) {
    this.seedRecords = seedRecords;
    this.reset();
  }

  public reset(): void {
    this.store.clear();
    for (const chunk of this.seedRecords) {
      this.store.set(chunk.chunkId, structuredClone(chunk));
    }
  }

  public async saveChunks(
    chunks: CreateChunkInput[],
  ): Promise<DocumentChunkRecord[]> {
    const seenIds = new Set<string>();
    for (const chunk of chunks) {
      if (!chunk.chunkId.trim() || !chunk.documentId.trim()) {
        throw new ValidationError('chunkId and documentId are required');
      }
      if (chunk.chunkIndex < 0 || !Number.isInteger(chunk.chunkIndex)) {
        throw new ValidationError('chunkIndex must be a non-negative integer');
      }
      if (seenIds.has(chunk.chunkId) || this.store.has(chunk.chunkId)) {
        throw new ConflictError(`Chunk "${chunk.chunkId}" already exists`);
      }
      seenIds.add(chunk.chunkId);
    }

    const now = new Date().toISOString();
    const saved: DocumentChunkRecord[] = [];
    for (const chunk of chunks) {
      const record: DocumentChunkRecord = {
        ...structuredClone(chunk),
        isMockDemoData: chunk.isMockDemoData ?? true,
        createdAt: now,
      };
      this.store.set(record.chunkId, record);
      saved.push(structuredClone(record));
    }
    return saved;
  }

  public async getChunksByDocumentId(
    documentId: string,
    documentVersion?: string,
  ): Promise<DocumentChunkRecord[]> {
    return this.listChunks({ documentId, documentVersion });
  }

  public async listChunks(
    filter: ChunkFilter = {},
  ): Promise<DocumentChunkRecord[]> {
    const results: DocumentChunkRecord[] = [];
    for (const chunk of this.store.values()) {
      if (filter.documentId && chunk.documentId !== filter.documentId) {
        continue;
      }
      if (
        filter.documentVersion &&
        chunk.documentVersion !== filter.documentVersion
      ) {
        continue;
      }
      if (
        filter.department &&
        chunk.department.toLowerCase() !== filter.department.toLowerCase()
      ) {
        continue;
      }
      if (
        filter.category &&
        chunk.category.toLowerCase() !== filter.category.toLowerCase()
      ) {
        continue;
      }
      if (filter.accessLevel && chunk.accessLevel !== filter.accessLevel) {
        continue;
      }
      results.push(structuredClone(chunk));
    }

    return results.sort((a, b) => {
      if (a.documentId !== b.documentId) {
        return a.documentId.localeCompare(b.documentId);
      }
      return a.chunkIndex - b.chunkIndex;
    });
  }

  public async replaceChunksForDocument(
    documentId: string,
    documentVersion: string,
    newChunks: CreateChunkInput[],
  ): Promise<DocumentChunkRecord[]> {
    const targetDocId = documentId.trim();
    const targetVersion = documentVersion.trim();
    if (!targetDocId || !targetVersion) {
      throw new ValidationError('documentId and documentVersion are required');
    }

    const seenIds = new Set<string>();
    for (const chunk of newChunks) {
      if (chunk.documentId !== targetDocId) {
        throw new ValidationError(
          `Replacement chunk "${chunk.chunkId}" does not match documentId "${targetDocId}"`,
        );
      }
      if (chunk.documentVersion !== targetVersion) {
        throw new ValidationError(
          `Replacement chunk "${chunk.chunkId}" does not match documentVersion "${targetVersion}"`,
        );
      }
      if (seenIds.has(chunk.chunkId)) {
        throw new ConflictError(
          `Duplicate chunkId "${chunk.chunkId}" in replacement batch`,
        );
      }
      seenIds.add(chunk.chunkId);
    }

    for (const [id, existing] of this.store.entries()) {
      if (existing.documentId === targetDocId) {
        this.store.delete(id);
      }
    }

    return this.saveChunks(newChunks);
  }

  public async deleteChunksByDocumentId(documentId: string): Promise<number> {
    let deleted = 0;
    for (const [id, existing] of this.store.entries()) {
      if (existing.documentId === documentId) {
        this.store.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }
}
