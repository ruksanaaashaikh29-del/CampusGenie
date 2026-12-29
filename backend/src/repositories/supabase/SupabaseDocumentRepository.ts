import type {
  AuthorityLevel,
  ConfidentialityLevel,
  DocumentFilter,
  DocumentRecord,
  DocumentStatus,
  RegisterDocumentInput,
  UpdateDocumentInput,
} from '../../types/repositories.js';
import { NotFoundError } from '../../utils/errors.js';
import type { DocumentRepository } from '../interfaces/DocumentRepository.js';
import type {
  QueryParamValue,
  SupabaseRestClient,
} from './supabaseRestClient.js';

interface DocumentRow {
  document_id: string;
  title: string;
  category: string;
  department: string;
  description: string;
  source_owner: string;
  authority_level: AuthorityLevel;
  confidentiality_level: ConfidentialityLevel;
  version: string;
  status: DocumentStatus;
  content_hash: string;
  effective_from: string;
  effective_until: string | null;
  is_mock_demo_data: boolean;
  created_at: string;
  updated_at: string;
}

function mapRowToRecord(row: DocumentRow): DocumentRecord {
  return {
    documentId: row.document_id,
    title: row.title,
    category: row.category,
    department: row.department,
    description: row.description,
    sourceOwner: row.source_owner,
    authorityLevel: row.authority_level,
    confidentialityLevel: row.confidentiality_level,
    version: row.version,
    status: row.status,
    contentHash: row.content_hash,
    effectiveFrom: row.effective_from,
    ...(row.effective_until ? { effectiveUntil: row.effective_until } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    isMockDemoData: row.is_mock_demo_data,
  };
}

export class SupabaseDocumentRepository implements DocumentRepository {
  private readonly client: SupabaseRestClient;

  constructor(client: SupabaseRestClient) {
    this.client = client;
  }

  public async registerDocument(
    input: RegisterDocumentInput,
  ): Promise<DocumentRecord> {
    const rows = await this.client.insert<DocumentRow>(
      'documents',
      {
        document_id: input.documentId.trim(),
        title: input.title,
        category: input.category,
        department: input.department,
        description: input.description,
        source_owner: input.sourceOwner,
        authority_level: input.authorityLevel,
        confidentiality_level: input.confidentialityLevel,
        version: input.version,
        status: input.status ?? 'draft',
        content_hash: input.contentHash,
        effective_from: input.effectiveFrom,
        effective_until: input.effectiveUntil ?? null,
        is_mock_demo_data: input.isMockDemoData ?? false,
      },
      { upsert: true, onConflict: 'document_id' },
    );
    return mapRowToRecord(rows[0]);
  }

  public async getDocumentById(
    documentId: string,
  ): Promise<DocumentRecord | null> {
    const rows = await this.client.select<DocumentRow>('documents', {
      document_id: `eq.${documentId.trim()}`,
      limit: 1,
    });
    return rows[0] ? mapRowToRecord(rows[0]) : null;
  }

  public async listDocuments(
    filter: DocumentFilter = {},
  ): Promise<DocumentRecord[]> {
    const query: Record<string, QueryParamValue> = {
      order: 'document_id.asc',
    };
    if (filter.category) {
      query.category = `eq.${filter.category}`;
    }
    if (filter.department) {
      query.department = `eq.${filter.department}`;
    }
    if (filter.status) {
      query.status = `eq.${filter.status}`;
    }
    if (filter.confidentialityLevel) {
      query.confidentiality_level = `eq.${filter.confidentialityLevel}`;
    }
    if (filter.includeMockData === false) {
      query.is_mock_demo_data = 'eq.false';
    }

    const rows = await this.client.select<DocumentRow>('documents', query);
    return rows.map(mapRowToRecord);
  }

  public async updateDocumentMetadata(
    documentId: string,
    updates: UpdateDocumentInput,
  ): Promise<DocumentRecord> {
    const patch: Record<string, unknown> = {};
    if (updates.title !== undefined) patch.title = updates.title;
    if (updates.category !== undefined) patch.category = updates.category;
    if (updates.department !== undefined) patch.department = updates.department;
    if (updates.description !== undefined)
      patch.description = updates.description;
    if (updates.sourceOwner !== undefined)
      patch.source_owner = updates.sourceOwner;
    if (updates.authorityLevel !== undefined)
      patch.authority_level = updates.authorityLevel;
    if (updates.confidentialityLevel !== undefined)
      patch.confidentiality_level = updates.confidentialityLevel;
    if (updates.version !== undefined) patch.version = updates.version;
    if (updates.contentHash !== undefined)
      patch.content_hash = updates.contentHash;
    if (updates.effectiveFrom !== undefined)
      patch.effective_from = updates.effectiveFrom;
    if (updates.effectiveUntil !== undefined)
      patch.effective_until = updates.effectiveUntil;

    const rows = await this.client.update<DocumentRow>(
      'documents',
      { document_id: `eq.${documentId.trim()}` },
      patch,
    );
    if (!rows[0]) {
      throw new NotFoundError(`Document "${documentId}" was not found`);
    }
    return mapRowToRecord(rows[0]);
  }

  public async setDocumentStatus(
    documentId: string,
    status: DocumentStatus,
  ): Promise<DocumentRecord> {
    const rows = await this.client.update<DocumentRow>(
      'documents',
      { document_id: `eq.${documentId.trim()}` },
      { status },
    );
    if (!rows[0]) {
      throw new NotFoundError(`Document "${documentId}" was not found`);
    }
    return mapRowToRecord(rows[0]);
  }
}
