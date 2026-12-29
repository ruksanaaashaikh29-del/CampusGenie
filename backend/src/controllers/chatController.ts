import type { NextFunction, Request, Response } from 'express';
import type { RagOrchestrator } from '../services/rag/ragOrchestrator.js';
import type { ConversationManager } from '../services/session/conversationManager.js';
import type { SessionPublicInfo } from '../types/session.js';
import { NotFoundError } from '../utils/errors.js';
import type {
  ChatRequestBody,
  ConversationIdParams,
} from '../validators/chatValidators.js';

function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string'
    ? res.locals.requestId
    : 'unknown';
}

export function createChatController(
  ragOrchestrator: RagOrchestrator,
  conversationManager: ConversationManager,
) {
  return {
    async sendMessage(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const validated = res.locals.validated as { body: ChatRequestBody };
        const requestId = getRequestId(res);

        const result = await ragOrchestrator.handleChatTurn({
          sessionRef: session.sessionRef,
          identity: session.identity,
          request: validated.body,
          requestId,
        });

        res.status(200).json({
          ...result,
          requestId,
        });
      } catch (error) {
        next(error);
      }
    },

    listConversations(_req: Request, res: Response): void {
      const session = res.locals.session as SessionPublicInfo;
      const conversations = conversationManager
        .listConversations(session.sessionRef)
        .map((conv) => ({
          conversationId: conv.conversationId,
          messageCount: conv.messages.length,
          archivedMessageCount: conv.archivedMessageCount,
          summaryVersion: conv.summary?.version ?? null,
          createdAt: conv.createdAt,
          updatedAt: conv.updatedAt,
        }));

      res.status(200).json({
        status: 'ok',
        conversations,
        requestId: getRequestId(res),
      });
    },

    getConversation(_req: Request, res: Response, next: NextFunction): void {
      const session = res.locals.session as SessionPublicInfo;
      const validated = res.locals.validated as {
        params: ConversationIdParams;
      };
      const conversation = conversationManager.getConversation(
        session.sessionRef,
        validated.params.conversationId,
      );
      if (!conversation) {
        next(new NotFoundError('Conversation was not found for this session'));
        return;
      }

      res.status(200).json({
        status: 'ok',
        conversation: {
          conversationId: conversation.conversationId,
          messages: conversation.messages.map((msg) => ({
            messageId: msg.messageId,
            role: msg.role,
            content: msg.content,
            timestamp: msg.timestamp,
            sourceReferences: msg.sourceReferences ?? [],
          })),
          summary: conversation.summary
            ? {
                version: conversation.summary.version,
                coveredMessageCount: conversation.summary.coveredMessageCount,
                provider: conversation.summary.provider,
                updatedAt: conversation.summary.updatedAt,
              }
            : null,
          archivedMessageCount: conversation.archivedMessageCount,
          createdAt: conversation.createdAt,
          updatedAt: conversation.updatedAt,
        },
        requestId: getRequestId(res),
      });
    },

    deleteConversation(_req: Request, res: Response, next: NextFunction): void {
      const session = res.locals.session as SessionPublicInfo;
      const validated = res.locals.validated as {
        params: ConversationIdParams;
      };
      const deleted = conversationManager.deleteConversation(
        session.sessionRef,
        validated.params.conversationId,
      );
      if (!deleted) {
        next(new NotFoundError('Conversation was not found for this session'));
        return;
      }

      res.status(200).json({
        status: 'ok',
        message: 'Temporary conversation deleted',
        conversationId: validated.params.conversationId,
        requestId: getRequestId(res),
      });
    },
  };
}
