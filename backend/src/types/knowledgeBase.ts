import type {
  AuthorityLevel,
  ConfidentialityLevel,
  DocumentStatus,
} from './repositories.js';

export type ChunkingStrategy =
  | 'handbook'
  | 'syllabus_sections'
  | 'events'
  | 'exam_rules'
  | 'timetable'
  | 'academic_calendar'
  | 'syllabus_directory'
  | 'evaluation_queries';

export interface KnowledgeBaseSourceEntry {
  documentId: string;
  filename: string;
  title: string;
  category: string;
  department: string;
  description: string;
  sourceOwner: string;
  authorityLevel: AuthorityLevel;
  confidentialityLevel: ConfidentialityLevel;
  version: string;
  academicYear: string;
  effectiveFrom: string;
  lastUpdated: string;
  language: string;
  chunkingStrategy: ChunkingStrategy;
  /**
   * When false, the document is registered strictly for evaluation/testing
   * and MUST NOT be indexed into authoritative RAG retrieval chunks.
   */
  indexForRetrieval: boolean;
  /** All Stage 03 demo files remain explicitly marked as fictional demo data. */
  isMockDemoData: boolean;
  /** Desired repository status once successfully processed. */
  targetStatus: DocumentStatus;
}

export interface StrippedFooterBlock {
  marker: string;
  lineCount: number;
  kind: 'metadata' | 'instructions' | 'citation_note' | 'warning';
}

export interface CleanedDocument {
  source: KnowledgeBaseSourceEntry;
  rawSha256: string;
  normalizedSha256: string;
  cleanedBody: string;
  headerMetadata: Record<string, string>;
  strippedFooters: StrippedFooterBlock[];
  pendingItems: string[];
  extractedKeywords: string[];
  warnings: string[];
  headerIdMatchesRegistry: boolean;
  detectedHeaderDocumentId?: string;
}

export interface ChunkMetadata {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  documentVersion: string;
  sectionTitle: string;
  citationLabel: string;
  strategy: ChunkingStrategy;
  ruleId?: string;
  subjectCodes: string[];
  dates: string[];
  dayOfWeek?: string;
  semester?: string;
  eventName?: string;
  hasPendingConfirmation: boolean;
  pendingItems: string[];
  keywords: string[];
  department: string;
  category: string;
  accessLevel: ConfidentialityLevel;
  authorityLevel: AuthorityLevel;
  isMockDemoData: boolean;
  sourcePath?: string;
  ingestedAt?: string;
}

export interface StructuredChunk {
  chunkId: string;
  documentId: string;
  documentVersion: string;
  chunkIndex: number;
  content: string;
  sectionTitle: string;
  department: string;
  category: string;
  accessLevel: ConfidentialityLevel;
  contentHash: string;
  isMockDemoData: boolean;
  metadata: ChunkMetadata;
}

export type EvaluationLanguage = 'en' | 'kn' | 'hi';

export interface MultilingualEvalQuery {
  queryId: string;
  language: EvaluationLanguage;
  number: number;
  query: string;
  expectedDocumentIds: string[];
  sourceDocumentId: string;
}

export type IngestionItemStatus =
  | 'ingested'
  | 'updated'
  | 'skipped_duplicate'
  | 'excluded_evaluation_only'
  | 'failed';

export interface IngestionItemReport {
  documentId: string;
  filename: string;
  status: IngestionItemStatus;
  chunkCount: number;
  rawSha256?: string;
  normalizedSha256?: string;
  strippedFooterCount: number;
  pendingConfirmationCount: number;
  warnings: string[];
  error?: string;
}

export interface IngestionReport {
  startedAt: string;
  completedAt: string;
  sourceDirectory: string;
  totalSources: number;
  ingestedCount: number;
  updatedCount: number;
  skippedDuplicateCount: number;
  excludedEvaluationCount: number;
  failedCount: number;
  totalChunksIndexed: number;
  items: IngestionItemReport[];
  multilingualEvalQueries: MultilingualEvalQuery[];
}
