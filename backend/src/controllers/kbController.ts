import type { NextFunction, Request, Response } from 'express';
import type { PrivateKnowledgeBaseService } from '../services/knowledgeBase/privateKnowledgeBaseService.js';
import type { SessionPublicInfo } from '../types/session.js';
import { NotFoundError } from '../utils/errors.js';
import type {
  IngestKbDocumentBody,
  KbDocumentIdParams,
} from '../validators/kbValidators.js';

function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string'
    ? res.locals.requestId
    : 'unknown';
}

export function createKbController(
  privateKbService: PrivateKnowledgeBaseService,
) {
  return {
    listDocuments(_req: Request, res: Response): void {
      const session = res.locals.session as SessionPublicInfo;
      const documents = privateKbService.listDocuments(session.sessionRef);
      const status = privateKbService.getStatus(session.sessionRef);

      res.status(200).json({
        status: 'ok',
        documents,
        indexStatus: status,
        requestId: getRequestId(res),
      });
    },

    ingestDocument(_req: Request, res: Response, next: NextFunction): void {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const validated = res.locals.validated as {
          body: IngestKbDocumentBody;
        };
        const document = privateKbService.ingestDocument(
          session.sessionRef,
          validated.body,
        );
        const indexStatus = privateKbService.getStatus(session.sessionRef);

        res.status(201).json({
          status: 'ok',
          document,
          indexStatus,
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },

    updateDocument(_req: Request, res: Response, next: NextFunction): void {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const validated = res.locals.validated as {
          params: KbDocumentIdParams;
          body: IngestKbDocumentBody;
        };
        const document = privateKbService.updateDocument(
          session.sessionRef,
          validated.params.documentId.toUpperCase(),
          validated.body,
        );
        const indexStatus = privateKbService.getStatus(session.sessionRef);

        res.status(200).json({
          status: 'ok',
          document,
          indexStatus,
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },

    removeDocument(_req: Request, res: Response, next: NextFunction): void {
      const session = res.locals.session as SessionPublicInfo;
      const validated = res.locals.validated as { params: KbDocumentIdParams };
      const documentId = validated.params.documentId.toUpperCase();
      const deleted = privateKbService.removeDocument(
        session.sessionRef,
        documentId,
      );
      if (!deleted) {
        next(
          new NotFoundError('Document was not found in your knowledge base.'),
        );
        return;
      }

      const indexStatus = privateKbService.getStatus(session.sessionRef);
      res.status(200).json({
        status: 'ok',
        message: 'Document and all its indexed chunks were removed.',
        documentId,
        indexStatus,
        requestId: getRequestId(res),
      });
    },

    getStatus(_req: Request, res: Response): void {
      const session = res.locals.session as SessionPublicInfo;
      const indexStatus = privateKbService.getStatus(session.sessionRef);

      res.status(200).json({
        status: 'ok',
        indexStatus,
        requestId: getRequestId(res),
      });
    },
  };
}
