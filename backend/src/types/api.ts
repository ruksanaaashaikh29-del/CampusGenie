export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Array<{ path: string; message: string }>;
}

export interface ApiErrorResponse {
  status: 'error';
  error: ApiErrorBody;
  requestId: string;
  timestamp: string;
}

export interface HealthResponse {
  status: 'ok';
  service: 'campusgenie-api';
  institution: 'Northstar Institute of Technology (Demo)';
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
