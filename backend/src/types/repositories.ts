export type DocumentStatus = 'draft' | 'active' | 'inactive' | 'superseded';

export type ConfidentialityLevel =
  'public' | 'internal' | 'confidential' | 'restricted_personal_data';

export type AuthorityLevel =
  | 'institutional_policy'
  | 'department_academic'
  | 'administrative_notice'
  | 'evaluation_reference';

export interface DocumentRecord {
  documentId: string;
  title: string;
  category: string;
  department: string;
  description: string;
  sourceOwner: string;
  authorityLevel: AuthorityLevel;
  confidentialityLevel: ConfidentialityLevel;
  version: string;
  status: DocumentStatus;
  contentHash: string;
  effectiveFrom: string;
  effectiveUntil?: string;
  createdAt: string;
  updatedAt: string;
  /** Clearly marks fictional mock records so they cannot be mistaken for official institutional policy. */
  isMockDemoData: boolean;
}

export interface RegisterDocumentInput {
  documentId: string;
  title: string;
  category: string;
  department: string;
  description: string;
  sourceOwner: string;
  authorityLevel: AuthorityLevel;
  confidentialityLevel: ConfidentialityLevel;
  version: string;
  status?: DocumentStatus;
  contentHash: string;
  effectiveFrom: string;
  effectiveUntil?: string;
  isMockDemoData?: boolean;
}

export interface UpdateDocumentInput {
  title?: string;
  category?: string;
  department?: string;
  description?: string;
  sourceOwner?: string;
  authorityLevel?: AuthorityLevel;
  confidentialityLevel?: ConfidentialityLevel;
  version?: string;
  contentHash?: string;
  effectiveFrom?: string;
  effectiveUntil?: string;
}

export interface DocumentFilter {
  category?: string;
  department?: string;
  status?: DocumentStatus;
  confidentialityLevel?: ConfidentialityLevel;
  includeMockData?: boolean;
}

export interface SourceReference {
  documentId: string;
  documentTitle: string;
  documentVersion: string;
  chunkId?: string;
  sectionTitle?: string;
  pageNumber?: number;
}

export interface DocumentChunkRecord {
  chunkId: string;
  documentId: string;
  documentVersion: string;
  chunkIndex: number;
  content: string;
  sectionTitle: string;
  pageNumber?: number;
  department: string;
  category: string;
  accessLevel: ConfidentialityLevel;
  contentHash: string;
  createdAt: string;
  isMockDemoData: boolean;
}

export interface CreateChunkInput {
  chunkId: string;
  documentId: string;
  documentVersion: string;
  chunkIndex: number;
  content: string;
  sectionTitle: string;
  pageNumber?: number;
  department: string;
  category: string;
  accessLevel: ConfidentialityLevel;
  contentHash: string;
  isMockDemoData?: boolean;
}

export interface ChunkFilter {
  documentId?: string;
  documentVersion?: string;
  department?: string;
  category?: string;
  accessLevel?: ConfidentialityLevel;
}

export type EventLifecycleStatus = 'upcoming' | 'ongoing' | 'completed';

export interface CampusEventRecord {
  eventId: string;
  name: string;
  description: string;
  category: string;
  department: string;
  venue: string;
  startDateTime: string;
  endDateTime: string;
  registrationDeadline?: string;
  registrationUrl?: string;
  isMockDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EventFilter {
  category?: string;
  department?: string;
  status?: EventLifecycleStatus;
  fromDate?: string;
  toDate?: string;
  /** Reference clock used to compute upcoming/ongoing/completed deterministically. */
  referenceTime?: string;
}

export type FeedbackRating = 'positive' | 'negative';

export interface FeedbackRecord {
  feedbackId: string;
  sessionRef: string;
  conversationId: string;
  messageId: string;
  rating: FeedbackRating;
  comment?: string;
  createdAt: string;
}

export interface CreateFeedbackInput {
  sessionRef: string;
  conversationId: string;
  messageId: string;
  rating: FeedbackRating;
  comment?: string;
}

export interface FeedbackFilter {
  sessionRef?: string;
  conversationId?: string;
  rating?: FeedbackRating;
}

export type StudyPlanStatus = 'draft' | 'active' | 'archived';

export interface StudyPlanSlot {
  day:
    | 'monday'
    | 'tuesday'
    | 'wednesday'
    | 'thursday'
    | 'friday'
    | 'saturday'
    | 'sunday';
  startTime: string;
  endTime: string;
  subjectCode: string;
  topic: string;
  activityType: 'study' | 'revision' | 'practice' | 'break';
}

export interface StudyPlanRecord {
  planId: string;
  sessionRef: string;
  title: string;
  planningPeriod: string;
  preferences: Record<string, unknown>;
  slots: StudyPlanSlot[];
  status: StudyPlanStatus;
  isMockDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpsertStudyPlanInput {
  planId: string;
  sessionRef: string;
  title: string;
  planningPeriod: string;
  preferences: Record<string, unknown>;
  slots: StudyPlanSlot[];
  status?: StudyPlanStatus;
  isMockDemoData?: boolean;
}
