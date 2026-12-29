import type { Request, Response } from 'express';
import type { AppConfig } from '../config/env.js';
import type { HealthResponse } from '../types/api.js';

export function createHealthController(config: AppConfig) {
  return function getHealth(_req: Request, res: Response): void {
    const requestId =
      typeof res.locals.requestId === 'string'
        ? res.locals.requestId
        : 'unknown';

    const supabaseConfigured = Boolean(
      config.supabase.url && config.supabase.serviceRoleKey,
    );
    const ragMode =
      supabaseConfigured && config.gemini.apiKey
        ? 'supabase_hybrid'
        : 'hybrid_mock';

    const payload: HealthResponse = {
      status: 'ok',
      service: 'campusgenie-api',
      institution: 'Northstar Institute of Technology (Demo)',
      environment: config.nodeEnv,
      version: config.apiVersion,
      requestId,
      timestamp: new Date().toISOString(),
      integrations: {
        gemini: config.gemini.apiKey ? 'configured' : 'missing_key',
        supabase: supabaseConfigured ? 'configured' : 'not_configured',
        rag: ragMode,
      },
    };

    res.status(200).json(payload);
  };
}
