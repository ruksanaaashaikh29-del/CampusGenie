import { clientConfig } from '../config/env';
import type {
  ChatRequestPayload,
  ChatTurnApiResponse,
  ClientApiErrorPayload,
  ClientHealthResponse,
  CreateSessionRequest,
  CreateSessionResponse,
  CreateStudyPlanRequest,
  CreateStudyPlanResponse,
  DeleteConversationResponse,
  DeleteKbDocumentResponse,
  DeleteSessionResponse,
  EventLifecycleStatus,
  GetConversationResponse,
  GetSessionResponse,
  KbStatusResponse,
  ListConversationsResponse,
  ListEventsResponse,
  ListKbDocumentsResponse,
  ListStudyPlansResponse,
  MutateKbDocumentResponse,
  NoticeUploadResponse,
  RagChunkStrategy,
  RagCorpusTarget,
  RagPipelineApiResponse,
  SupportedLanguage,
  VoiceTranscribeResponse,
} from '../types/api';

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly requestId?: string;

  constructor(
    statusCode: number,
    code: string,
    message: string,
    requestId?: string,
  ) {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = code;
    this.requestId = requestId;
  }
}

function buildUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${clientConfig.apiBaseUrl}${normalizedPath}`;
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {},
  sessionToken?: string,
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path), {
      ...init,
      headers,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw error;
    }
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      'Unable to reach the CampusGenie server. Please check your connection and try again.',
    );
  }

  const requestId = response.headers.get('x-request-id') ?? undefined;
  const contentType = response.headers.get('content-type') ?? '';
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const errPayload = data as ClientApiErrorPayload | null;
    const isLikelyMissingBackend =
      !clientConfig.apiBaseUrl &&
      (response.status === 404 ||
        response.status === 405 ||
        contentType.toLowerCase().includes('text/html'));
    throw new ApiClientError(
      response.status,
      errPayload?.error?.code ??
        (isLikelyMissingBackend ? 'API_NOT_CONFIGURED' : 'HTTP_ERROR'),
      errPayload?.error?.message ??
        (isLikelyMissingBackend
          ? 'CampusGenie backend API URL is not configured (VITE_API_BASE_URL) or the backend server is unreachable.'
          : 'Unable to reach the CampusGenie API.'),
      errPayload?.requestId ?? requestId,
    );
  }

  if (data === null && response.status !== 204) {
    throw new ApiClientError(
      502,
      !clientConfig.apiBaseUrl ? 'API_NOT_CONFIGURED' : 'INVALID_API_RESPONSE',
      !clientConfig.apiBaseUrl
        ? 'CampusGenie backend API URL is not configured (VITE_API_BASE_URL) — received HTML instead of JSON.'
        : 'Received an unexpected non-JSON response from the CampusGenie API.',
      requestId,
    );
  }

  return data as T;
}

export async function fetchHealthStatus(
  signal?: AbortSignal,
): Promise<ClientHealthResponse> {
  return apiRequest<ClientHealthResponse>('/api/health', {
    method: 'GET',
    signal,
  });
}

export async function createDemoSession(
  payload: CreateSessionRequest,
  signal?: AbortSignal,
): Promise<CreateSessionResponse> {
  return apiRequest<CreateSessionResponse>('/api/auth/session', {
    method: 'POST',
    body: JSON.stringify(payload),
    signal,
  });
}

export async function getCurrentSession(
  sessionToken: string,
  signal?: AbortSignal,
): Promise<GetSessionResponse> {
  return apiRequest<GetSessionResponse>(
    '/api/auth/session',
    { method: 'GET', signal },
    sessionToken,
  );
}

export async function endDemoSession(
  sessionToken: string,
  signal?: AbortSignal,
): Promise<DeleteSessionResponse> {
  return apiRequest<DeleteSessionResponse>(
    '/api/auth/session',
    { method: 'DELETE', signal },
    sessionToken,
  );
}

export async function sendChatMessage(
  sessionToken: string,
  payload: ChatRequestPayload,
  signal?: AbortSignal,
): Promise<ChatTurnApiResponse> {
  return apiRequest<ChatTurnApiResponse>(
    '/api/chat',
    {
      method: 'POST',
      body: JSON.stringify(payload),
      signal,
    },
    sessionToken,
  );
}

export async function listConversations(
  sessionToken: string,
  signal?: AbortSignal,
): Promise<ListConversationsResponse> {
  return apiRequest<ListConversationsResponse>(
    '/api/conversations',
    { method: 'GET', signal },
    sessionToken,
  );
}

export async function getConversation(
  sessionToken: string,
  conversationId: string,
  signal?: AbortSignal,
): Promise<GetConversationResponse> {
  return apiRequest<GetConversationResponse>(
    `/api/conversations/${encodeURIComponent(conversationId)}`,
    { method: 'GET', signal },
    sessionToken,
  );
}

export async function deleteConversation(
  sessionToken: string,
  conversationId: string,
  signal?: AbortSignal,
): Promise<DeleteConversationResponse> {
  return apiRequest<DeleteConversationResponse>(
    `/api/conversations/${encodeURIComponent(conversationId)}`,
    { method: 'DELETE', signal },
    sessionToken,
  );
}

export async function listCampusEvents(
  sessionToken: string,
  params: {
    department?: string;
    category?: string;
    status?: EventLifecycleStatus;
    search?: string;
  } = {},
  signal?: AbortSignal,
): Promise<ListEventsResponse> {
  const query = new URLSearchParams();
  if (params.department) query.set('department', params.department);
  if (params.category) query.set('category', params.category);
  if (params.status) query.set('status', params.status);
  if (params.search) query.set('search', params.search);
  const qs = query.toString();
  return apiRequest<ListEventsResponse>(
    `/api/events${qs ? `?${qs}` : ''}`,
    { method: 'GET', signal },
    sessionToken,
  );
}

export async function listStudyPlans(
  sessionToken: string,
  signal?: AbortSignal,
): Promise<ListStudyPlansResponse> {
  return apiRequest<ListStudyPlansResponse>(
    '/api/study-plans',
    { method: 'GET', signal },
    sessionToken,
  );
}

export async function createStudyPlan(
  sessionToken: string,
  payload: CreateStudyPlanRequest,
  signal?: AbortSignal,
): Promise<CreateStudyPlanResponse> {
  return apiRequest<CreateStudyPlanResponse>(
    '/api/study-plans',
    { method: 'POST', body: JSON.stringify(payload), signal },
    sessionToken,
  );
}

export async function deleteStudyPlan(
  sessionToken: string,
  planId: string,
  signal?: AbortSignal,
): Promise<{ status: 'ok'; planId: string }> {
  return apiRequest<{ status: 'ok'; planId: string }>(
    `/api/study-plans/${encodeURIComponent(planId)}`,
    { method: 'DELETE', signal },
    sessionToken,
  );
}

export async function analyzeNoticeUpload(
  sessionToken: string,
  payload: {
    mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
    dataBase64: string;
    question?: string;
  },
  signal?: AbortSignal,
): Promise<NoticeUploadResponse> {
  return apiRequest<NoticeUploadResponse>(
    '/api/upload/notice',
    { method: 'POST', body: JSON.stringify(payload), signal },
    sessionToken,
  );
}

export async function transcribeVoiceUpload(
  sessionToken: string,
  payload: {
    mimeType:
      | 'audio/webm'
      | 'audio/wav'
      | 'audio/mpeg'
      | 'audio/mp3'
      | 'audio/mp4'
      | 'audio/ogg';
    dataBase64: string;
    languageHint?: SupportedLanguage;
  },
  signal?: AbortSignal,
): Promise<VoiceTranscribeResponse> {
  return apiRequest<VoiceTranscribeResponse>(
    '/api/voice/transcribe',
    { method: 'POST', body: JSON.stringify(payload), signal },
    sessionToken,
  );
}

export async function listKbDocuments(
  sessionToken: string,
  signal?: AbortSignal,
): Promise<ListKbDocumentsResponse> {
  return apiRequest<ListKbDocumentsResponse>(
    '/api/kb/documents',
    { method: 'GET', signal },
    sessionToken,
  );
}

export async function getKbStatus(
  sessionToken: string,
  signal?: AbortSignal,
): Promise<KbStatusResponse> {
  return apiRequest<KbStatusResponse>(
    '/api/kb/status',
    { method: 'GET', signal },
    sessionToken,
  );
}

export async function ingestKbDocument(
  sessionToken: string,
  payload: {
    filename: string;
    title?: string;
    sourcePath?: string;
    content?: string;
    contentBase64?: string;
  },
  signal?: AbortSignal,
): Promise<MutateKbDocumentResponse> {
  return apiRequest<MutateKbDocumentResponse>(
    '/api/kb/documents',
    { method: 'POST', body: JSON.stringify(payload), signal },
    sessionToken,
  );
}

export async function updateKbDocument(
  sessionToken: string,
  documentId: string,
  payload: {
    filename: string;
    title?: string;
    sourcePath?: string;
    content?: string;
    contentBase64?: string;
  },
  signal?: AbortSignal,
): Promise<MutateKbDocumentResponse> {
  return apiRequest<MutateKbDocumentResponse>(
    `/api/kb/documents/${encodeURIComponent(documentId)}`,
    { method: 'PUT', body: JSON.stringify(payload), signal },
    sessionToken,
  );
}

export async function deleteKbDocument(
  sessionToken: string,
  documentId: string,
  signal?: AbortSignal,
): Promise<DeleteKbDocumentResponse> {
  return apiRequest<DeleteKbDocumentResponse>(
    `/api/kb/documents/${encodeURIComponent(documentId)}`,
    { method: 'DELETE', signal },
    sessionToken,
  );
}

export async function runRagDesign(
  sessionToken: string,
  payload: {
    corpus: RagCorpusTarget;
    strategy?: RagChunkStrategy;
    chunkSize?: number;
    embeddingModel?: 'gemini-embedding-2' | 'text-embedding-3-small';
    embeddingDimensions?: 768 | 1536;
  },
  signal?: AbortSignal,
): Promise<RagPipelineApiResponse> {
  return apiRequest<RagPipelineApiResponse>(
    '/api/rag/pipeline/design',
    { method: 'POST', body: JSON.stringify(payload), signal },
    sessionToken,
  );
}

export async function runRagChunkAnalysis(
  sessionToken: string,
  payload: {
    corpus: RagCorpusTarget;
    strategy: RagChunkStrategy;
    chunkSize: number;
    overlapTokens?: number;
    embeddingModel?: 'gemini-embedding-2' | 'text-embedding-3-small';
    embeddingDimensions?: 768 | 1536;
  },
  signal?: AbortSignal,
): Promise<RagPipelineApiResponse> {
  return apiRequest<RagPipelineApiResponse>(
    '/api/rag/pipeline/chunk',
    { method: 'POST', body: JSON.stringify(payload), signal },
    sessionToken,
  );
}

export async function runRagPipelineEvaluation(
  sessionToken: string,
  payload: {
    corpus: RagCorpusTarget;
    topK?: number;
    compareWithBaseline?: boolean;
    baselineTopK?: number;
  },
  signal?: AbortSignal,
): Promise<RagPipelineApiResponse> {
  return apiRequest<RagPipelineApiResponse>(
    '/api/rag/pipeline/evaluate',
    { method: 'POST', body: JSON.stringify(payload), signal },
    sessionToken,
  );
}
