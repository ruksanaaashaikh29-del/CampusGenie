import { Router } from 'express';
import type { AppConfig } from '../config/env.js';
import { createHealthController } from '../controllers/healthController.js';

export function createHealthRouter(config: AppConfig): Router {
  const router = Router();
  router.get('/health', createHealthController(config));
  return router;
}
