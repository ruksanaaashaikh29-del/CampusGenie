import type { NextFunction, Request, Response } from 'express';
import type { EventRepository } from '../repositories/interfaces/EventRepository.js';
import type { StudyPlanRepository } from '../repositories/interfaces/StudyPlanRepository.js';
import type { LlmProvider } from '../services/ai/llmProvider.js';
import { analyzeNoticeImage } from '../services/media/noticeService.js';
import { transcribeVoiceAudio } from '../services/media/voiceService.js';
import type { HybridRetriever } from '../services/retrieval/interfaces.js';
import { generateAndSaveStudyPlan } from '../services/studyPlanner/studyPlanService.js';
import type { SessionPublicInfo } from '../types/session.js';
import { NotFoundError } from '../utils/errors.js';
import type {
  CreateStudyPlanBody,
  EventIdParam,
  EventListQuery,
  NoticeUploadBody,
  StudyPlanIdParam,
  VoiceTranscribeBody,
} from '../validators/stage07Validators.js';

function getRequestId(res: Response): string {
  return typeof res.locals.requestId === 'string'
    ? res.locals.requestId
    : 'unknown';
}

export interface Stage07ControllerDeps {
  eventRepository: EventRepository;
  studyPlanRepository: StudyPlanRepository;
  llmProvider: LlmProvider;
  retriever: HybridRetriever;
}

export function createStage07Controller(deps: Stage07ControllerDeps) {
  return {
    async listEvents(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const validated = (res.locals.validated ?? {}) as {
          query?: EventListQuery;
        };
        const query = validated.query ?? {};
        const nowIso = new Date().toISOString();
        const records = await deps.eventRepository.listEvents({
          category: query.category,
          department: query.department,
          status: query.status,
          referenceTime: nowIso,
        });

        const searchLower = query.search?.toLowerCase();
        const filtered = searchLower
          ? records.filter(
              (ev) =>
                ev.name.toLowerCase().includes(searchLower) ||
                ev.description.toLowerCase().includes(searchLower) ||
                ev.venue.toLowerCase().includes(searchLower),
            )
          : records;

        const events = filtered.map((ev) => ({
          ...ev,
          status: deps.eventRepository.getEventStatus(ev, nowIso),
        }));

        res.status(200).json({
          status: 'ok',
          events,
          isMockDemoData: events.some((ev) => ev.isMockDemoData),
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },

    async getEventById(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const validated = res.locals.validated as { params: EventIdParam };
        const record = await deps.eventRepository.getEventById(
          validated.params.id,
        );
        if (!record) {
          next(new NotFoundError('Campus event was not found'));
          return;
        }
        const nowIso = new Date().toISOString();
        res.status(200).json({
          status: 'ok',
          event: {
            ...record,
            status: deps.eventRepository.getEventStatus(record, nowIso),
          },
          isMockDemoData: record.isMockDemoData,
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },

    async listStudyPlans(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const plans = await deps.studyPlanRepository.listPlansBySession(
          session.sessionRef,
        );
        res.status(200).json({
          status: 'ok',
          plans,
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },

    async createStudyPlan(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const validated = res.locals.validated as { body: CreateStudyPlanBody };
        const requestId = getRequestId(res);

        const result = await generateAndSaveStudyPlan({
          llmProvider: deps.llmProvider,
          retriever: deps.retriever,
          studyPlanRepository: deps.studyPlanRepository,
          sessionRef: session.sessionRef,
          input: validated.body,
          requestId,
        });

        res.status(201).json({
          status: 'ok',
          ...result,
          requestId,
        });
      } catch (error) {
        next(error);
      }
    },

    async deleteStudyPlan(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const session = res.locals.session as SessionPublicInfo;
        const validated = res.locals.validated as { params: StudyPlanIdParam };
        const deleted = await deps.studyPlanRepository.deletePlanById(
          validated.params.planId,
          session.sessionRef,
        );
        if (!deleted) {
          next(new NotFoundError('Study plan was not found for this session'));
          return;
        }
        res.status(200).json({
          status: 'ok',
          message: 'Temporary study plan deleted',
          planId: validated.params.planId,
          requestId: getRequestId(res),
        });
      } catch (error) {
        next(error);
      }
    },

    async uploadNotice(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const validated = res.locals.validated as { body: NoticeUploadBody };
        const requestId = getRequestId(res);
        const analysis = await analyzeNoticeImage(deps.llmProvider, {
          ...validated.body,
          requestId,
        });
        res.status(200).json({
          status: 'ok',
          analysis,
          requestId,
        });
      } catch (error) {
        next(error);
      }
    },

    async transcribeVoice(
      _req: Request,
      res: Response,
      next: NextFunction,
    ): Promise<void> {
      try {
        const validated = res.locals.validated as { body: VoiceTranscribeBody };
        const requestId = getRequestId(res);
        const transcription = await transcribeVoiceAudio(deps.llmProvider, {
          ...validated.body,
          requestId,
        });
        res.status(200).json({
          status: 'ok',
          transcription,
          requestId,
        });
      } catch (error) {
        next(error);
      }
    },
  };
}
