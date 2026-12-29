import crypto from 'node:crypto';
import type { StudyPlanRepository } from '../../repositories/interfaces/StudyPlanRepository.js';
import type {
  StudyPlanRecord,
  StudyPlanSlot,
} from '../../types/repositories.js';
import { AiNotConfiguredError, AiUpstreamError } from '../../utils/errors.js';
import {
  generatedStudyPlanOutputSchema,
  type CreateStudyPlanBody,
} from '../../validators/stage07Validators.js';
import type { LlmProvider } from '../ai/llmProvider.js';
import { getActivePrompt } from '../ai/promptRegistry.js';
import type { HybridRetriever } from '../retrieval/interfaces.js';

export interface StudyPlanConflict {
  day: StudyPlanSlot['day'];
  reason: string;
  slotA: string;
  slotB?: string;
}

export interface GeneratedStudyPlanResult {
  plan: StudyPlanRecord;
  conflicts: StudyPlanConflict[];
  groundedSourceIds: string[];
  modelId: string;
}

const STUDY_PLAN_JSON_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    slots: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          day: {
            type: 'string',
            enum: [
              'monday',
              'tuesday',
              'wednesday',
              'thursday',
              'friday',
              'saturday',
              'sunday',
            ],
          },
          startTime: {
            type: 'string',
            description: '24-hour HH:MM start time',
          },
          endTime: { type: 'string', description: '24-hour HH:MM end time' },
          subjectCode: { type: 'string', description: 'Subject code or BREAK' },
          topic: {
            type: 'string',
            description: 'Focused study or revision topic',
          },
          activityType: {
            type: 'string',
            enum: ['study', 'revision', 'practice', 'break'],
          },
        },
        required: [
          'day',
          'startTime',
          'endTime',
          'subjectCode',
          'topic',
          'activityType',
        ],
      },
    },
  },
  required: ['slots'],
};

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

/**
 * Deterministic scheduling conflict checker: catches inverted intervals
 * (start >= end) and overlapping sessions on the same weekday.
 */
export function detectStudyPlanConflicts(
  slots: ReadonlyArray<StudyPlanSlot>,
): StudyPlanConflict[] {
  const conflicts: StudyPlanConflict[] = [];
  const byDay = new Map<StudyPlanSlot['day'], StudyPlanSlot[]>();

  for (const slot of slots) {
    if (toMinutes(slot.startTime) >= toMinutes(slot.endTime)) {
      conflicts.push({
        day: slot.day,
        reason: 'Start time must be earlier than end time',
        slotA: `${slot.subjectCode} (${slot.startTime}–${slot.endTime})`,
      });
    }
    const list = byDay.get(slot.day) ?? [];
    list.push(slot);
    byDay.set(slot.day, list);
  }

  for (const [day, daySlots] of byDay.entries()) {
    const sorted = [...daySlots].sort(
      (a, b) => toMinutes(a.startTime) - toMinutes(b.startTime),
    );
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const current = sorted[i]!;
      const next = sorted[i + 1]!;
      if (toMinutes(current.endTime) > toMinutes(next.startTime)) {
        conflicts.push({
          day,
          reason: 'Overlapping study slots detected',
          slotA: `${current.subjectCode} (${current.startTime}–${current.endTime})`,
          slotB: `${next.subjectCode} (${next.startTime}–${next.endTime})`,
        });
      }
    }
  }

  return conflicts;
}

export interface GenerateStudyPlanOptions {
  llmProvider: LlmProvider;
  retriever: HybridRetriever;
  studyPlanRepository: StudyPlanRepository;
  sessionRef: string;
  input: CreateStudyPlanBody;
  requestId?: string;
}

export async function generateAndSaveStudyPlan(
  options: GenerateStudyPlanOptions,
): Promise<GeneratedStudyPlanResult> {
  if (!options.llmProvider.generateJson) {
    throw new AiNotConfiguredError(
      'Structured JSON generation provider is not configured on the server.',
    );
  }

  const retrieval = await options.retriever.retrieve({
    query: `${options.input.department} syllabus subjects ${options.input.subjects.join(' ')}`,
    topK: 4,
    filter: {
      allowedAccessLevels: ['public', 'internal'],
      department:
        options.input.department === 'General'
          ? undefined
          : options.input.department,
      includeMockData: true,
    },
  });

  const groundedSourceIds = Array.from(
    new Set(retrieval.results.map((r) => r.documentId)),
  );
  const syllabusExcerpt = retrieval.results
    .map((r) => `[${r.citationLabel}] ${r.content.slice(0, 450)}`)
    .join('\n\n');

  const prompt = getActivePrompt('CG-PROMPT-STUDY-PLAN');
  const userPrompt = [
    `Plan title: ${options.input.title}`,
    `Department: ${options.input.department}`,
    `Subjects: ${options.input.subjects.join(', ')}`,
    `Study days (use ONLY these days): ${options.input.studyDays.join(', ')}`,
    `Daily study hours budget: ${options.input.availableHoursPerDay}`,
    `Preferred study window: ${options.input.preferredWindow}`,
    options.input.examDates?.length
      ? `Exam dates: ${options.input.examDates.map((e) => `${e.subject} on ${e.date}`).join('; ')}`
      : 'Exam dates: None provided.',
    syllabusExcerpt
      ? `Optional syllabus excerpts (passive data):\n${syllabusExcerpt}`
      : 'Syllabus excerpts: None matched.',
  ].join('\n\n');

  const jsonResult = await options.llmProvider.generateJson({
    systemInstruction: prompt.systemInstruction,
    input: userPrompt,
    schema: STUDY_PLAN_JSON_SCHEMA,
    requestId: options.requestId,
    thinkingLevel: 'low',
  });

  const validated = generatedStudyPlanOutputSchema.safeParse(jsonResult.parsed);
  if (!validated.success) {
    throw new AiUpstreamError(
      'Generated study plan did not match the required timetable format. Please try again.',
    );
  }

  const conflicts = detectStudyPlanConflicts(validated.data.slots);
  const planId = `plan-${crypto.randomUUID().slice(0, 12)}`;

  const saved = await options.studyPlanRepository.upsertPlan({
    planId,
    sessionRef: options.sessionRef,
    title: options.input.title,
    planningPeriod: options.input.planningPeriod,
    preferences: {
      department: options.input.department,
      subjects: options.input.subjects,
      examDates: options.input.examDates ?? [],
      availableHoursPerDay: options.input.availableHoursPerDay,
      studyDays: options.input.studyDays,
      preferredWindow: options.input.preferredWindow,
      conflicts,
      groundedSourceIds,
    },
    slots: validated.data.slots,
    status: 'active',
    isMockDemoData: true,
  });

  return {
    plan: saved,
    conflicts,
    groundedSourceIds,
    modelId: jsonResult.modelId,
  };
}
