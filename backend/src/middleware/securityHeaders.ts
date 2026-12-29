import type { NextFunction, Request, Response } from 'express';

/**
 * Sets baseline browser hardening headers for API responses.
 * X-Frame-Options is intentionally omitted so iframe-based preview environments
 * remain compatible; frame embedding policy should be configured at the host edge.
 */
export function securityHeadersMiddleware(
  _req: Request,
  res: Response,
  next: NextFunction,
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(self), geolocation=()',
  );
  // API responses are protected by an explicit CORS allowlist and support
  // cross-site Vercel -> Render deployments.
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Cache-Control', 'no-store');
  next();
}
