import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../../backend/src/app.js';
import { loadConfig } from '../../backend/src/config/env.js';
import type { LlmProvider } from '../../backend/src/services/ai/llmProvider.js';
import { buildGroundedRagPrompt } from '../../backend/src/services/ai/promptRegistry.js';
import { detectStudyPlanConflicts } from '../../backend/src/services/studyPlanner/studyPlanService.js';
import { AiNotConfiguredError } from '../../backend/src/utils/errors.js';

// Minimal valid 1x1 PNG binary signature for magic-byte upload tests.
const VALID_PNG_BASE64 = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49,
  0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
]).toString('base64');

const VALID_AUDIO_BASE64 = Buffer.from('RIFF0000WAVEfmt mockaudio').toString(
  'base64',
);

function createTestConfig() {
  return loadConfig({
    NODE_ENV: 'test',
    LOG_LEVEL: 'silent',
    CORS_ALLOWED_ORIGINS: 'http://localhost:5173',
  });
}

async function openSession(
  app: ReturnType<typeof createApp>,
  displayName = 'Stage07 Tester',
) {
  const res = await request(app).post('/api/auth/session').send({
    displayName,
    department: 'BCA',
    role: 'student',
  });
  expect(res.status).toBe(201);
  return res.body.sessionToken as string;
}

describe('Stage 07 — Events, Planner, Notice, Voice & Multilingual Support', () => {
  it('lists and filters fictional campus events and enforces session auth', async () => {
    const app = createApp(createTestConfig());
    const unauth = await request(app).get('/api/events');
    expect(unauth.status).toBe(401);

    const token = await openSession(app);
    const allRes = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${token}`);
    expect(allRes.status).toBe(200);
    expect(allRes.body.isMockDemoData).toBe(true);
    expect(allRes.body.events.length).toBeGreaterThanOrEqual(6);

    const filtered = await request(app)
      .get('/api/events?department=CS&search=Coding')
      .set('Authorization', `Bearer ${token}`);
    expect(filtered.status).toBe(200);
    expect(filtered.body.events).toHaveLength(1);
    expect(filtered.body.events[0].eventId).toBe('nit-evt-coding-clinic-2027');

    const detail = await request(app)
      .get('/api/events/nit-evt-technova-2026')
      .set('Authorization', `Bearer ${token}`);
    expect(detail.status).toBe(200);
    expect(detail.body.event.name).toContain('TechNova');

    const missing = await request(app)
      .get('/api/events/does-not-exist')
      .set('Authorization', `Bearer ${token}`);
    expect(missing.status).toBe(404);
  });

  it('rejects spoofed notice image magic bytes and explains valid untrusted PNG notices', async () => {
    const mediaSpy = vi.fn().mockResolvedValue({
      text: JSON.stringify({
        extractedText: 'Internal Test on 2027-01-20 at Room 204',
        explanation: 'Announces an internal test scheduled on 20 January 2027.',
        keyPoints: ['Date: 2027-01-20', 'Venue: Room 204'],
        warnings: ['Verify official circular with your department.'],
      }),
      provider: 'gemini' as const,
      modelId: 'gemini-helium',
      latencyMs: 12,
      isMockProvider: false,
    });

    const mockLlm: LlmProvider = {
      providerName: 'gemini',
      modelId: 'gemini-helium',
      isConfigured: () => true,
      generateText: vi.fn(),
      generateWithMedia: mediaSpy,
    };

    const app = createApp(createTestConfig(), { llmProvider: mockLlm });
    const token = await openSession(app);

    const spoofed = await request(app)
      .post('/api/upload/notice')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mimeType: 'image/png',
        dataBase64: Buffer.from('not-a-real-png-file-at-all').toString(
          'base64',
        ),
      });
    expect(spoofed.status).toBe(400);
    expect(mediaSpy).not.toHaveBeenCalled();

    const valid = await request(app)
      .post('/api/upload/notice')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mimeType: 'image/png',
        dataBase64: `data:image/png;base64,${VALID_PNG_BASE64}`,
        question: 'When is the test?',
      });
    expect(valid.status).toBe(200);
    expect(valid.body.analysis.untrustedNotice).toBe(true);
    expect(valid.body.analysis.keyPoints).toContain('Date: 2027-01-20');
    expect(mediaSpy).toHaveBeenCalledTimes(1);
  });

  it('transcribes audio transiently and propagates missing-key errors without fake text', async () => {
    const mediaSpy = vi.fn().mockResolvedValue({
      text: 'What is the minimum attendance rule?',
      provider: 'gemini' as const,
      modelId: 'gemini-3.5-transcribe',
      latencyMs: 18,
      isMockProvider: false,
    });

    const mockLlm: LlmProvider = {
      providerName: 'gemini',
      modelId: 'gemini-helium',
      isConfigured: () => true,
      generateText: vi.fn(),
      generateWithMedia: mediaSpy,
    };

    const app = createApp(createTestConfig(), { llmProvider: mockLlm });
    const token = await openSession(app);

    const res = await request(app)
      .post('/api/voice/transcribe')
      .set('Authorization', `Bearer ${token}`)
      .send({
        mimeType: 'audio/wav',
        dataBase64: VALID_AUDIO_BASE64,
        languageHint: 'en',
      });
    expect(res.status).toBe(200);
    expect(res.body.transcription.transcript).toBe(
      'What is the minimum attendance rule?',
    );
    expect(mediaSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        modality: 'audio',
        modelOverride: 'gemini-3.5-transcribe',
      }),
    );

    const unconfiguredApp = createApp(createTestConfig(), {
      llmProvider: {
        providerName: 'gemini',
        modelId: 'gemini-helium',
        isConfigured: () => false,
        generateText: vi.fn(),
        generateWithMedia: vi
          .fn()
          .mockRejectedValue(new AiNotConfiguredError()),
      },
    });
    const unauthToken = await openSession(unconfiguredApp, 'Unconfigured User');
    const failRes = await request(unconfiguredApp)
      .post('/api/voice/transcribe')
      .set('Authorization', `Bearer ${unauthToken}`)
      .send({
        mimeType: 'audio/wav',
        dataBase64: VALID_AUDIO_BASE64,
      });
    expect(failRes.status).toBe(503);
    expect(failRes.body.error.code).toBe('AI_NOT_CONFIGURED');
  });

  it('generates validated study plans, detects conflicts, and enforces session isolation', async () => {
    const mockLlm: LlmProvider = {
      providerName: 'gemini',
      modelId: 'gemini-helium',
      isConfigured: () => true,
      generateText: vi.fn(),
      generateJson: vi.fn().mockResolvedValue({
        text: '{}',
        provider: 'gemini' as const,
        modelId: 'gemini-helium',
        latencyMs: 25,
        isMockProvider: false,
        parsed: {
          slots: [
            {
              day: 'monday',
              startTime: '18:00',
              endTime: '19:30',
              subjectCode: 'BCA-101',
              topic: 'Arrays and linked lists',
              activityType: 'study',
            },
            {
              day: 'monday',
              startTime: '19:00',
              endTime: '20:00',
              subjectCode: 'BCA-102',
              topic: 'SQL joins practice',
              activityType: 'practice',
            },
          ],
        },
      }),
    };

    const app = createApp(createTestConfig(), { llmProvider: mockLlm });
    const ownerToken = await openSession(app, 'Planner Owner');
    const otherToken = await openSession(app, 'Other Student');

    const created = await request(app)
      .post('/api/study-plans')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Mid-Sem Plan',
        department: 'BCA',
        subjects: ['Data Structures', 'DBMS'],
        availableHoursPerDay: 2,
        studyDays: ['monday', 'tuesday'],
        preferredWindow: 'evening',
      });
    expect(created.status).toBe(201);
    expect(created.body.conflicts.length).toBeGreaterThanOrEqual(1);
    expect(created.body.conflicts[0].reason).toContain('Overlapping');
    const planId = created.body.plan.planId as string;

    const otherList = await request(app)
      .get('/api/study-plans')
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherList.body.plans).toHaveLength(0);

    const otherDelete = await request(app)
      .delete(`/api/study-plans/${planId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    expect(otherDelete.status).toBe(404);

    const ownerDelete = await request(app)
      .delete(`/api/study-plans/${planId}`)
      .set('Authorization', `Bearer ${ownerToken}`);
    expect(ownerDelete.status).toBe(200);

    const invertedConflicts = detectStudyPlanConflicts([
      {
        day: 'friday',
        startTime: '20:00',
        endTime: '19:00',
        subjectCode: 'CS-101',
        topic: 'Invalid interval',
        activityType: 'revision',
      },
    ]);
    expect(invertedConflicts).toHaveLength(1);
  });

  it('includes explicit Kannada and Hindi directives in grounded RAG prompts', () => {
    const knPrompt = buildGroundedRagPrompt({
      query: 'ಹಾಜರಾತಿ ನಿಯಮ ಏನು?',
      acceptedResults: [],
      previousSummary: null,
      recentMessages: [],
      hasPendingConfirmation: false,
      language: 'kn',
    });
    expect(knPrompt.formattedInput).toContain('Kannada (ಕನ್ನಡ)');

    const hiPrompt = buildGroundedRagPrompt({
      query: 'उपस्थिति नियम क्या है?',
      acceptedResults: [],
      previousSummary: null,
      recentMessages: [],
      hasPendingConfirmation: false,
      language: 'hi',
    });
    expect(hiPrompt.formattedInput).toContain('Hindi (हिन्दी)');
  });
});
