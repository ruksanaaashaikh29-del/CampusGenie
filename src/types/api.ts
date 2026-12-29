export type DemoRole = 'student' | 'guest';

export type DemoDepartment = 'BCA' | 'BBA' | 'CS' | 'General';

export type DepartmentFilterOption = 'All' | DemoDepartment;

export interface ClientHealthResponse {
  status: 'ok';
  service: 'campusgenie-api';
  institution: string;
  environment: 'development' | 'test' | 'production';
  version: string;
  requestId: string;
  timestamp: string;
  integrations: {
    gemini: 'configured' | 'missing_key';
    supabase: 'configured' | 'not_configured';
    rag: 'supabase_hybrid' | 'hybrid_mock';
  };
}

export interface ClientApiErrorPayload {
  status: 'error';
  error: {
    code: string;
    message: string;
  };
  requestId?: string;
  timestamp?: string;
}

export interface DemoIdentity {
  displayName: string;
  department: DemoDepartment;
  role: DemoRole;
}

export interface SessionPublicInfo {
  sessionRef: string;
  identity: DemoIdentity;
  createdAt: string;
  lastActiveAt: string;
  idleExpiresAt: string;
  expiresAt: string;
  conversationCount: number;
  demoNotice: string;
}

export interface CreateSessionRequest {
  displayName: string;
  department: DemoDepartment;
  role: DemoRole;
}

export interface CreateSessionResponse {
  status: 'ok';
  session: SessionPublicInfo;
  sessionToken: string;
  tokenType: 'Bearer';
  requestId: string;
}

export interface GetSessionResponse {
  status: 'ok';
  session: SessionPublicInfo;
  requestId: string;
}

export interface DeleteSessionResponse {
  status: 'ok';
  message: string;
  requestId: string;
}

export interface SourceReference {
  documentId: string;
  documentTitle: string;
  documentVersion: string;
  chunkId?: string;
  sectionTitle?: string;
  pageNumber?: number;
}

export interface VerifiedCitation {
  citationLabel: string;
  sourceReference: SourceReference;
}

export type ChatResponseStatus =
  | 'answered'
  | 'refused_guardrail'
  | 'insufficient_evidence'
  | 'urgent_safety'
  | 'clarification_needed';

export interface TokenBudgetSnapshot {
  maxContextTokens: number;
  reservedTokens: number;
  availableContextTokens: number;
  rolloverTriggerTokens: number;
  summaryTokens: number;
  recentMessagesTokens: number;
  totalHistoryTokens: number;
  activeContextTokens: number;
  remainingTokens: number;
  needsRollover: boolean;
}

export type SupportedLanguage = 'en' | 'kn' | 'hi';

export type WorkspaceView = 'chat' | 'events' | 'planner' | 'notice';

export interface ChatRequestPayload {
  message: string;
  conversationId?: string;
  departmentFilter?: DemoDepartment;
  topK?: number;
  language?: SupportedLanguage;
}

export interface ChatTurnApiResponse {
  conversationId: string;
  messageId: string;
  status: ChatResponseStatus;
  guardrailDecision: string;
  answer: string;
  citations: VerifiedCitation[];
  removedFabricatedCitations: string[];
  hasPendingConfirmation: boolean;
  pendingItems: string[];
  confidence?: {
    level: 'high' | 'medium' | 'low';
    explanation: string;
  };
  hasConflictingSources?: boolean;
  rolledOver: boolean;
  summaryVersion: number | null;
  contextBudget: TokenBudgetSnapshot;
  isMockRetrieval: boolean;
  retrievalMode: 'hybrid_mock' | 'supabase_hybrid';
  demoNotice: string;
  requestId: string;
  modelMeta?: {
    provider: 'gemini' | 'mock';
    modelId: string;
    promptId: string;
    promptVersion: string;
    latencyMs: number;
    usage?: {
      inputTokens?: number;
      outputTokens?: number;
      totalTokens?: number;
    };
  };
}

export interface ConversationSummaryItem {
  conversationId: string;
  messageCount: number;
  archivedMessageCount: number;
  summaryVersion: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListConversationsResponse {
  status: 'ok';
  conversations: ConversationSummaryItem[];
  requestId: string;
}

export interface ConversationMessageApi {
  messageId: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  sourceReferences: SourceReference[];
}

export interface GetConversationResponse {
  status: 'ok';
  conversation: {
    conversationId: string;
    messages: ConversationMessageApi[];
    summary: {
      version: number;
      coveredMessageCount: number;
      provider: 'mock' | 'gemini';
      updatedAt: string;
    } | null;
    archivedMessageCount: number;
    createdAt: string;
    updatedAt: string;
  };
  requestId: string;
}

export interface DeleteConversationResponse {
  status: 'ok';
  message: string;
  conversationId: string;
  requestId: string;
}

export interface UiChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  status?: ChatResponseStatus;
  citations: VerifiedCitation[];
  removedFabricatedCitations: string[];
  hasPendingConfirmation: boolean;
  pendingItems: string[];
  confidence?: {
    level: 'high' | 'medium' | 'low';
    explanation: string;
  };
  hasConflictingSources?: boolean;
  rolledOver?: boolean;
  summaryVersion?: number | null;
  isMockRetrieval?: boolean;
}

export type SessionFeedbackVote = 'up' | 'down';

export type EventLifecycleStatus = 'upcoming' | 'ongoing' | 'completed';

export interface CampusEventItem {
  eventId: string;
  name: string;
  description: string;
  category: string;
  department: string;
  venue: string;
  startDateTime: string;
  endDateTime: string;
  registrationDeadline?: string;
  status: EventLifecycleStatus;
  isMockDemoData: boolean;
}

export interface ListEventsResponse {
  status: 'ok';
  events: CampusEventItem[];
  isMockDemoData: boolean;
  requestId: string;
}

export type WeekdayName =
  | 'monday'
  | 'tuesday'
  | 'wednesday'
  | 'thursday'
  | 'friday'
  | 'saturday'
  | 'sunday';

export interface StudyPlanSlot {
  day: WeekdayName;
  startTime: string;
  endTime: string;
  subjectCode: string;
  topic: string;
  activityType: 'study' | 'revision' | 'practice' | 'break';
}

export interface StudyPlanConflict {
  day: WeekdayName;
  reason: string;
  slotA: string;
  slotB?: string;
}

export interface StudyPlanRecord {
  planId: string;
  sessionRef: string;
  title: string;
  planningPeriod: string;
  preferences: {
    department?: DemoDepartment;
    subjects?: string[];
    availableHoursPerDay?: number;
    studyDays?: WeekdayName[];
    preferredWindow?: string;
    conflicts?: StudyPlanConflict[];
    groundedSourceIds?: string[];
  };
  slots: StudyPlanSlot[];
  status: 'draft' | 'active' | 'archived';
  isMockDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateStudyPlanRequest {
  title: string;
  department: DemoDepartment;
  subjects: string[];
  examDates?: Array<{ subject: string; date: string }>;
  availableHoursPerDay: number;
  studyDays: WeekdayName[];
  preferredWindow: 'morning' | 'afternoon' | 'evening' | 'mixed';
  planningPeriod: string;
}

export interface CreateStudyPlanResponse {
  status: 'ok';
  plan: StudyPlanRecord;
  conflicts: StudyPlanConflict[];
  groundedSourceIds: string[];
  modelId: string;
  requestId: string;
}

export interface ListStudyPlansResponse {
  status: 'ok';
  plans: StudyPlanRecord[];
  requestId: string;
}

export interface NoticeAnalysisResult {
  extractedText: string;
  explanation: string;
  keyPoints: string[];
  warnings: string[];
  untrustedNotice: true;
  ingestionNote: string;
  modelId: string;
}

export interface NoticeUploadResponse {
  status: 'ok';
  analysis: NoticeAnalysisResult;
  requestId: string;
}

export interface VoiceTranscriptionResult {
  transcript: string;
  languageHint: SupportedLanguage;
  modelId: string;
  privacyNote: string;
}

export interface VoiceTranscribeResponse {
  status: 'ok';
  transcription: VoiceTranscriptionResult;
  requestId: string;
}

export type KbFormat = 'md' | 'txt' | 'json' | 'csv' | 'html' | 'pdf';

export interface KbDocumentItem {
  documentId: string;
  name: string;
  title: string;
  sourcePath: string;
  format: KbFormat;
  sizeBytes: number;
  chunkCount: number;
  version: number;
  ingestedAt: string;
  updatedAt: string;
  warnings: string[];
}

export interface KbIndexStatus {
  totalDocuments: number;
  totalChunks: number;
  indexSizeBytes: number;
  maxDocuments: number;
  maxChunks: number;
  maxFileSizeBytes: number;
  lastUpdatedAt: string | null;
  supportedFormats: KbFormat[];
}

export interface ListKbDocumentsResponse {
  status: 'ok';
  documents: KbDocumentItem[];
  indexStatus: KbIndexStatus;
  requestId: string;
}

export interface MutateKbDocumentResponse {
  status: 'ok';
  document: KbDocumentItem;
  indexStatus: KbIndexStatus;
  requestId: string;
}

export interface DeleteKbDocumentResponse {
  status: 'ok';
  message: string;
  documentId: string;
  indexStatus: KbIndexStatus;
  requestId: string;
}

export interface KbStatusResponse {
  status: 'ok';
  indexStatus: KbIndexStatus;
  requestId: string;
}

export type RagPipelineAction = 'design' | 'chunk' | 'evaluate';
export type RagCorpusTarget = 'campus' | 'private';
export type RagChunkStrategy =
  'fixed' | 'recursive' | 'semantic' | 'document_aware';
export type RagRelevanceTier = 'HIGH' | 'MEDIUM' | 'LOW';

export interface RagCorpusStats {
  corpus: RagCorpusTarget;
  corpusLabel: string;
  documentCount: number;
  excludedEvalDocCount: number;
  totalCharacters: number;
  totalTokens: number;
  avgTokensPerDocument: number;
  minTokensPerDocument: number;
  maxTokensPerDocument: number;
  formatBreakdown: Record<string, number>;
  structureSignals: {
    documentsWithHeadings: number;
    documentsWithLists: number;
    documentsWithTables: number;
    documentsWithRuleIds: number;
    documentsWithPageMarkers: number;
  };
}

export interface RagCostAndStorageEstimate {
  embeddingModel: string;
  dimensions: number;
  pricingPerMillionTokensUsd: number;
  pricingNote: string;
  estimatedEmbeddingCostUsd: number;
  vectorStorageBytes: number;
  metadataOverheadBytes: number;
  totalStorageBytes: number;
  formattedTotalStorage: string;
  chunkCountUsed: number;
}

export interface RagEmbeddingModelComparison {
  model: string;
  dimensions: number;
  pricingPerMillionTokensUsd: number;
  estimatedCostUsd: number;
  estimatedStorageBytes: number;
  recommended: boolean;
  notes: string;
}

export interface RagDesignRecommendation {
  recommendedStrategy: RagChunkStrategy;
  chunkingRationale: string;
  recommendedChunkSize: number;
  recommendedOverlap: number;
  embeddingModel: string;
  embeddingDimensions: number;
  embeddingPricingPerMillionUsd: number;
  recommendedTopK: number;
  rerankerRecommendation: string;
  retrievalRationale: string;
  modelComparison: RagEmbeddingModelComparison[];
  costAndStorage: RagCostAndStorageEstimate;
}

export interface RagBoundaryQualityAudit {
  totalBoundaries: number;
  naturalBoundaryCount: number;
  midParagraphBoundaryCount: number;
  midSentenceBoundaryCount: number;
  naturalBoundaryRate: number;
  qualityScore: number;
  qualityLabel: 'excellent' | 'good' | 'fair' | 'needs_tuning';
  notes: string;
}

export interface RagMetadataPreservationAudit {
  totalChunks: number;
  withSourceDocument: number;
  sourceDocumentRate: number;
  withSectionHeading: number;
  sectionHeadingRate: number;
  withPageNumber: number;
  pageNumberRate: number;
  pageNumberApplicable: boolean;
  withTimestamp: number;
  timestampRate: number;
  allRequiredPresent: boolean;
}

export interface RagAnalyzedChunkSample {
  chunkId: string;
  documentId: string;
  documentName: string;
  sectionTitle: string;
  sourcePath: string;
  pageNumber: number | null;
  estimatedTokens: number;
  overlapTokensApplied: number;
  boundaryEndType: 'natural' | 'mid_paragraph' | 'mid_sentence';
  preview: string;
}

export interface RagChunkAnalysisResult {
  strategy: RagChunkStrategy;
  chunkSize: number;
  overlapTokens: number;
  totalChunks: number;
  totalChunkTokens: number;
  avgChunkTokens: number;
  minChunkTokens: number;
  maxChunkTokens: number;
  boundaryQuality: RagBoundaryQualityAudit;
  metadataPreservation: RagMetadataPreservationAudit;
  costAndStorage: RagCostAndStorageEstimate;
  sampleChunks: RagAnalyzedChunkSample[];
}

export interface RagEvalCaseOutcome {
  caseId: string;
  query: string;
  precisionAtK: number;
  recallAtK: number;
  reciprocalRank: number;
  hitAtK: boolean;
  keywordHit: boolean;
  forbiddenViolation: boolean;
  relevance: RagRelevanceTier;
  expectedDocumentIds: string[];
  retrievedDocumentIds: string[];
  topCitation?: string;
}

export interface RagEvalBaselineComparison {
  baselineLabel: string;
  baselineTopK: number;
  baselineMeanPrecisionAtK: number;
  baselineMeanRecallAtK: number;
  baselineMeanReciprocalRank: number;
  deltaPrecisionAtK: number;
  deltaRecallAtK: number;
  deltaMrr: number;
  verdict: 'improved' | 'regressed' | 'unchanged';
}

export interface RagEvaluationResult {
  topK: number;
  totalQueries: number;
  hitRateAtK: number;
  meanPrecisionAtK: number;
  meanRecallAtK: number;
  meanReciprocalRank: number;
  keywordHitRate: number;
  forbiddenViolations: number;
  relevanceBreakdown: {
    high: number;
    medium: number;
    low: number;
  };
  isMockRetrieval: boolean;
  usedCustomQueries: boolean;
  cases: RagEvalCaseOutcome[];
  baselineComparison?: RagEvalBaselineComparison;
}

export interface RagPipelineResult {
  action: RagPipelineAction;
  corpus: RagCorpusTarget;
  corpusStats: RagCorpusStats;
  strategyUsed: RagChunkStrategy;
  chunkSizeUsed: number;
  overlapTokensUsed: number;
  designRecommendation: RagDesignRecommendation;
  chunkAnalysis?: RagChunkAnalysisResult;
  evaluation?: RagEvaluationResult;
  nextSteps: string[];
  formattedReport: string;
  generatedAt: string;
}

export interface RagPipelineApiResponse {
  status: 'ok';
  pipeline: RagPipelineResult;
  requestId: string;
}
