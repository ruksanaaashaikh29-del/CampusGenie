import type {
  ChunkFilter,
  ConfidentialityLevel,
  CreateChunkInput,
  DocumentChunkRecord,
} from '../../types/repositories.js';
import type { ChunkRepository } from '../interfaces/ChunkRepository.js';
import type {
  QueryParamValue,
  SupabaseRestClient,
} from './supabaseRestClient.js';

export interface EnrichedChunkWriteInput extends CreateChunkInput {
  embedding?: number[];
  embeddingModel?: string;
  hasPendingConfirmation?: boolean;
  pendingItems?: string[];
  citationLabel?: string;
}

interface ChunkRow {
  chunk_id: string;
  document_id: string;
  document_version: string;
  chunk_index: number;
  content: string;
  section_title: string;
  page_number: number | null;
  department: string;
  category: string;
  access_level: ConfidentialityLevel;
  content_hash: string;
  is_mock_demo_data: boolean;
  created_at: string;
}

const CHUNK_SELECT_COLUMNS =
  'chunk_id,document_id,document_version,chunk_index,content,section_title,page_number,department,category,access_level,content_hash,is_mock_demo_data,created_at';

function mapRowToRecord(row: ChunkRow): DocumentChunkRecord {
  return {
    chunkId: row.chunk_id,
    documentId: row.document_id,
    documentVersion: row.document_version,
    chunkIndex: row.chunk_index,
    content: row.content,
    sectionTitle: row.section_title,
    ...(row.page_number !== null ? { pageNumber: row.page_number } : {}),
    department: row.department,
    category: row.category,
    accessLevel: row.access_level,
    contentHash: row.content_hash,
    createdAt: row.created_at,
    isMockDemoData: row.is_mock_demo_data,
  };
}

function serializeVector(values: number[]): string {
  return `[${values.map((v) => Number(v)).join(',')}]`;
}

export class SupabaseChunkRepository implements ChunkRepository {
  private readonly client: SupabaseRestClient;

  constructor(client: SupabaseRestClient) {
    this.client = client;
  }

  public async saveChunks(
    chunks: CreateChunkInput[],
  ): Promise<DocumentChunkRecord[]> {
    return this.saveEnrichedChunks(chunks);
  }

  public async saveEnrichedChunks(
    chunks: EnrichedChunkWriteInput[],
  ): Promise<DocumentChunkRecord[]> {
    if (chunks.length === 0) {
      return [];
    }

    const payload = chunks.map((chunk) => ({
      chunk_id: chunk.chunkId,
      document_id: chunk.documentId,
      document_version: chunk.documentVersion,
      chunk_index: chunk.chunkIndex,
      content: chunk.content,
      section_title: chunk.sectionTitle,
      page_number: chunk.pageNumber ?? null,
      department: chunk.department,
      category: chunk.category,
      access_level: chunk.accessLevel,
      content_hash: chunk.contentHash,
      is_mock_demo_data: chunk.isMockDemoData ?? false,
      ...(chunk.embedding
        ? { embedding: serializeVector(chunk.embedding) }
        : {}),
      ...(chunk.embeddingModel
        ? { embedding_model: chunk.embeddingModel }
        : {}),
      ...(chunk.hasPendingConfirmation !== undefined
        ? { has_pending_confirmation: chunk.hasPendingConfirmation }
        : {}),
      ...(chunk.pendingItems ? { pending_items: chunk.pendingItems } : {}),
      ...(chunk.citationLabel ? { citation_label: chunk.citationLabel } : {}),
    }));

    const rows = await this.client.insert<ChunkRow>(
      'document_chunks',
      payload,
      {
        upsert: true,
        onConflict: 'chunk_id',
      },
    );
    return rows.map(mapRowToRecord);
  }

  public async getChunksByDocumentId(
    documentId: string,
    documentVersion?: string,
  ): Promise<DocumentChunkRecord[]> {
    const query: Record<string, QueryParamValue> = {
      select: CHUNK_SELECT_COLUMNS,
      document_id: `eq.${documentId.trim()}`,
      order: 'chunk_index.asc',
    };
    if (documentVersion) {
      query.document_version = `eq.${documentVersion.trim()}`;
    }

    const rows = await this.client.select<ChunkRow>('document_chunks', query);
    return rows.map(mapRowToRecord);
  }

  public async listChunks(
    filter: ChunkFilter = {},
  ): Promise<DocumentChunkRecord[]> {
    const query: Record<string, QueryParamValue> = {
      select: CHUNK_SELECT_COLUMNS,
      order: 'document_id.asc,chunk_index.asc',
    };
    if (filter.documentId) {
      query.document_id = `eq.${filter.documentId}`;
    }
    if (filter.documentVersion) {
      query.document_version = `eq.${filter.documentVersion}`;
    }
    if (filter.department) {
      query.department = `eq.${filter.department}`;
    }
    if (filter.category) {
      query.category = `eq.${filter.category}`;
    }
    if (filter.accessLevel) {
      query.access_level = `eq.${filter.accessLevel}`;
    }

    const rows = await this.client.select<ChunkRow>('document_chunks', query);
    return rows.map(mapRowToRecord);
  }

  public async replaceChunksForDocument(
    documentId: string,
    documentVersion: string,
    newChunks: CreateChunkInput[],
  ): Promise<DocumentChunkRecord[]> {
    await this.client.delete('document_chunks', {
      document_id: `eq.${documentId.trim()}`,
      document_version: `eq.${documentVersion.trim()}`,
    });
    return this.saveChunks(newChunks);
  }

  public async deleteChunksByDocumentId(documentId: string): Promise<number> {
    const deleted = await this.client.delete<{ chunk_id: string }>(
      'document_chunks',
      { document_id: `eq.${documentId.trim()}` },
    );
    return deleted.length;
  }
}
