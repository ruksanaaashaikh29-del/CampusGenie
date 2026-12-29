import type { NextFunction, Request, Response } from 'express';
import type { PrivateKnowledgeBaseService } from '../services/knowledgeBase/privateKnowledgeBaseService.js';
import { runRagPipeline } from '../services/ragPipeline/index.js';
import type { HybridRetriever } from '../services/retrieval/interfaces.js';
import type { SessionPublicInfo } from '../types/session.js';
import type {
  RagChunkBody,
  RagDesignBody,
  RagEvaluateBody,
} from '../validators/ragPipelineValidators.js';

function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string'
    ? res.locals.requestId
    : 'unknown';
}

export interface RagPipelineControllerDeps {
  retriever: HybridRetriever;
  privateKbService?: PrivateKnowledgeBaseService;
}

export function createRagPipelineController(deps: RagPipelineControllerDeps) {
  return {
    async design(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const validated = res.locals.validated as { body: RagDesignBody };
        const pipeline = await runRagPipeline(
          {
            action: 'design',
            corpus: validated.body.corpus,
            strategy: validated.body.strategy,
            chunkSize: validated.body.chunkSize,
            overlapTokens: validated.body.overlapTokens,
            embeddingModel: validated.body.embeddingModel,
            embeddingDimensions: validated.body.embeddingDimensions,
          },
          {
            retriever: deps.retriever,
            privateKbService: deps.privateKbService,
            sessionRef: session.sessionRef,
          },
        );
        res.status(200).json({
          status: 'ok',
          pipeline,
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },

    async chunk(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const validated = res.locals.validated as { body: RagChunkBody };
        const pipeline = await runRagPipeline(
          {
            action: 'chunk',
            corpus: validated.body.corpus,
            strategy: validated.body.strategy,
            chunkSize: validated.body.chunkSize,
            overlapTokens: validated.body.overlapTokens,
            embeddingModel: validated.body.embeddingModel,
            embeddingDimensions: validated.body.embeddingDimensions,
          },
          {
            retriever: deps.retriever,
            privateKbService: deps.privateKbService,
            sessionRef: session.sessionRef,
          },
        );
        res.status(200).json({
          status: 'ok',
          pipeline,
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },

    async evaluate(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const validated = res.locals.validated as { body: RagEvaluateBody };
        const pipeline = await runRagPipeline(
          {
            action: 'evaluate',
            corpus: validated.body.corpus,
            strategy: validated.body.strategy,
            chunkSize: validated.body.chunkSize,
            topK: validated.body.topK,
            compareWithBaseline: validated.body.compareWithBaseline,
            baselineTopK: validated.body.baselineTopK,
            customQueries: validated.body.customQueries,
          },
          {
            retriever: deps.retriever,
            privateKbService: deps.privateKbService,
            sessionRef: session.sessionRef,
          },
        );
        res.status(200).json({
          status: 'ok',
          pipeline,
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },
  };
}
