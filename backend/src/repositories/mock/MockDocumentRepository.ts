import type {
  DocumentFilter,
  DocumentRecord,
  DocumentStatus,
  RegisterDocumentInput,
  UpdateDocumentInput,
} from '../../types/repositories.js';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from '../../utils/errors.js';
import type { DocumentRepository } from '../interfaces/DocumentRepository.js';
import { MOCK_DOCUMENTS } from './fixtures/mockData.js';

export class MockDocumentRepository implements DocumentRepository {
  private readonly store = new Map<string, DocumentRecord>();
  private readonly seedRecords: ReadonlyArray<DocumentRecord>;

  constructor(seedRecords: ReadonlyArray<DocumentRecord> = MOCK_DOCUMENTS) {
    this.seedRecords = seedRecords;
    this.reset();
  }

  public reset(): void {
    this.store.clear();
    for (const record of this.seedRecords) {
      this.store.set(record.documentId, structuredClone(record));
    }
  }

  public async registerDocument(
    input: RegisterDocumentInput,
  ): Promise<DocumentRecord> {
    const id = input.documentId.trim();
    if (!id || !input.title.trim() || !input.version.trim()) {
      throw new ValidationError(
        'documentId, title, and version are required to register a document',
      );
    }
    if (this.store.has(id)) {
      throw new ConflictError(`Document "${id}" is already registered`);
    }

    const now = new Date().toISOString();
    const record: DocumentRecord = {
      ...structuredClone(input),
      documentId: id,
      status: input.status ?? 'draft',
      isMockDemoData: input.isMockDemoData ?? true,
      createdAt: now,
      updatedAt: now,
    };
    this.store.set(id, record);
    return structuredClone(record);
  }

  public async getDocumentById(
    documentId: string,
  ): Promise<DocumentRecord | null> {
    const record = this.store.get(documentId.trim());
    return record ? structuredClone(record) : null;
  }

  public async listDocuments(
    filter: DocumentFilter = {},
  ): Promise<DocumentRecord[]> {
    const results: DocumentRecord[] = [];
    for (const doc of this.store.values()) {
      if (filter.includeMockData === false && doc.isMockDemoData) {
        continue;
      }
      if (
        filter.category &&
        doc.category.toLowerCase() !== filter.category.toLowerCase()
      ) {
        continue;
      }
      if (
        filter.department &&
        doc.department.toLowerCase() !== filter.department.toLowerCase()
      ) {
        continue;
      }
      if (filter.status && doc.status !== filter.status) {
        continue;
      }
      if (
        filter.confidentialityLevel &&
        doc.confidentialityLevel !== filter.confidentialityLevel
      ) {
        continue;
      }
      results.push(structuredClone(doc));
    }
    return results.sort((a, b) => a.documentId.localeCompare(b.documentId));
  }

  public async updateDocumentMetadata(
    documentId: string,
    updates: UpdateDocumentInput,
  ): Promise<DocumentRecord> {
    const id = documentId.trim();
    const existing = this.store.get(id);
    if (!existing) {
      throw new NotFoundError(`Document "${id}" was not found`);
    }
    if (updates.title !== undefined && !updates.title.trim()) {
      throw new ValidationError('Document title cannot be empty');
    }

    const updated: DocumentRecord = {
      ...existing,
      ...structuredClone(updates),
      documentId: existing.documentId,
      updatedAt: new Date().toISOString(),
    };
    this.store.set(id, updated);
    return structuredClone(updated);
  }

  public async setDocumentStatus(
    documentId: string,
    status: DocumentStatus,
  ): Promise<DocumentRecord> {
    const id = documentId.trim();
    const existing = this.store.get(id);
    if (!existing) {
      throw new NotFoundError(`Document "${id}" was not found`);
    }

    const updated: DocumentRecord = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    this.store.set(id, updated);
    return structuredClone(updated);
  }
}
