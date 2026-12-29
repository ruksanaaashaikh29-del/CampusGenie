import { z } from 'zod';

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export const eventListQuerySchema = z
  .object({
    category: z.string().trim().min(1).max(40).optional(),
    department: z.enum(['BCA', 'BBA', 'CS', 'General']).optional(),
    status: z.enum(['upcoming', 'ongoing', 'completed']).optional(),
    search: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const eventIdParamSchema = z
  .object({
    id: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-zA-Z0-9-]+$/, 'Invalid event identifier'),
  })
  .strict();

export const createStudyPlanBodySchema = z
  .object({
    title: z.string().trim().min(2).max(80),
    department: z.enum(['BCA', 'BBA', 'CS', 'General']),
    subjects: z
      .array(z.string().trim().min(2).max(60))
      .min(1, 'Provide at least one subject')
      .max(8, 'At most 8 subjects per plan'),
    examDates: z
      .array(
        z
          .object({
            subject: z.string().trim().min(2).max(60),
            date: z
              .string()
              .trim()
              .regex(ISO_DATE_PATTERN, 'Exam date must be YYYY-MM-DD'),
          })
          .strict(),
      )
      .max(8)
      .optional(),
    availableHoursPerDay: z.number().min(1).max(12),
    studyDays: z
      .array(
        z.enum([
          'monday',
          'tuesday',
          'wednesday',
          'thursday',
          'friday',
          'saturday',
          'sunday',
        ]),
      )
      .min(1, 'Select at least one study day')
      .max(7),
    preferredWindow: z
      .enum(['morning', 'afternoon', 'evening', 'mixed'])
      .default('evening'),
    planningPeriod: z.string().trim().min(2).max(30).default('Current Week'),
  })
  .strict();

export const studyPlanIdParamSchema = z
  .object({
    planId: z
      .string()
      .trim()
      .min(2)
      .max(80)
      .regex(/^[a-zA-Z0-9-]+$/, 'Invalid study plan identifier'),
  })
  .strict();

export const generatedStudyPlanOutputSchema = z.object({
  slots: z
    .array(
      z.object({
        day: z.enum([
          'monday',
          'tuesday',
          'wednesday',
          'thursday',
          'friday',
          'saturday',
          'sunday',
        ]),
        startTime: z.string().regex(TIME_24H_PATTERN),
        endTime: z.string().regex(TIME_24H_PATTERN),
        subjectCode: z.string().trim().min(1).max(40),
        topic: z.string().trim().min(1).max(120),
        activityType: z.enum(['study', 'revision', 'practice', 'break']),
      }),
    )
    .min(1)
    .max(56),
});

export const noticeUploadBodySchema = z
  .object({
    mimeType: z.enum(['image/png', 'image/jpeg', 'image/webp']),
    dataBase64: z.string().trim().min(16).max(6_000_000),
    question: z.string().trim().max(400).optional(),
  })
  .strict();

export const voiceTranscribeBodySchema = z
  .object({
    mimeType: z.enum([
      'audio/webm',
      'audio/wav',
      'audio/mpeg',
      'audio/mp3',
      'audio/mp4',
      'audio/ogg',
    ]),
    dataBase64: z.string().trim().min(16).max(7_000_000),
    languageHint: z.enum(['en', 'kn', 'hi']).optional(),
  })
  .strict();

export type EventListQuery = z.infer<typeof eventListQuerySchema>;
export type EventIdParam = z.infer<typeof eventIdParamSchema>;
export type CreateStudyPlanBody = z.infer<typeof createStudyPlanBodySchema>;
export type StudyPlanIdParam = z.infer<typeof studyPlanIdParamSchema>;
export type NoticeUploadBody = z.infer<typeof noticeUploadBodySchema>;
export type VoiceTranscribeBody = z.infer<typeof voiceTranscribeBodySchema>;
