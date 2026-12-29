import { describe, expect, it } from 'vitest';
import {
  ConfigValidationError,
  loadConfig,
} from '../../backend/src/config/env.js';
import { redactValue } from '../../backend/src/utils/logger.js';

describe('Environment config validation', () => {
  it('loads valid defaults and ignores placeholder APP_URL', () => {
    const config = loadConfig({
      APP_URL: 'MY_APP_URL',
    });

    expect(config.nodeEnv).toBe('development');
    expect(config.port).toBe(3000);
    expect(config.requestBodyLimit).toBe('100kb');
    expect(config.corsAllowedOrigins).toEqual([]);
    expect(config.appUrl).toBeUndefined();
  });

  it('normalizes valid allowlisted CORS origins and valid APP_URL', () => {
    const config = loadConfig({
      PORT: '8080',
      CORS_ALLOWED_ORIGINS:
        'http://localhost:5173, https://app.example.edu/path',
      APP_URL: 'https://preview.example.edu',
      REQUEST_BODY_LIMIT: '250kb',
    });

    expect(config.port).toBe(8080);
    expect(config.requestBodyLimit).toBe('250kb');
    expect(config.corsAllowedOrigins).toEqual([
      'http://localhost:5173',
      'https://app.example.edu',
      'https://preview.example.edu',
    ]);
  });

  it('rejects wildcard CORS origin', () => {
    expect(() => loadConfig({ CORS_ALLOWED_ORIGINS: '*' })).toThrow(
      ConfigValidationError,
    );
  });

  it('rejects invalid PORT and invalid REQUEST_BODY_LIMIT', () => {
    expect(() => loadConfig({ PORT: '99999' })).toThrow(ConfigValidationError);
    expect(() => loadConfig({ REQUEST_BODY_LIMIT: 'unlimited' })).toThrow(
      ConfigValidationError,
    );
  });
});

describe('Logger redaction', () => {
  it('redacts sensitive keys and secret-like string values recursively', () => {
    const sanitized = redactValue({
      requestId: 'req-12345678',
      authorization: 'Bearer super-secret-jwt-token',
      nested: {
        GEMINI_API_KEY: 'AIzaSyFakeKey1234567890123456',
        supabase_service_role_key: 'service-role-secret',
        note: 'Header was Bearer another-secret-token',
      },
    }) as Record<string, unknown>;

    expect(sanitized.requestId).toBe('req-12345678');
    expect(sanitized.authorization).toBe('[REDACTED]');
    expect(sanitized.nested).toEqual({
      GEMINI_API_KEY: '[REDACTED]',
      supabase_service_role_key: '[REDACTED]',
      note: 'Header was Bearer [REDACTED]',
    });
  });
});
