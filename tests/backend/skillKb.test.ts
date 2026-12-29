import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../../backend/src/app.js';
import { loadConfig } from '../../backend/src/config/env.js';
import { validateAndGroundCitations } from '../../backend/src/services/ai/citationValidator.js';
import { validateRetrievedEvidence } from '../../backend/src/services/guardrails/evidenceValidator.js';
import { GUARDRAIL_MESSAGES } from '../../backend/src/services/guardrails/refusalMessages.js';
import {
  PrivateKnowledgeBaseService,
  chunkWithTokenWindow,
  parseKbDocument,
  sanitizeDocumentFilename,
} from '../../backend/src/services/knowledgeBase/index.js';
import type { LlmProvider } from '../../backend/src/services/ai/llmProvider.js';

function createTestConfig() {
  return loadConfig({
    NODE_ENV: 'test',
    GEMINI_API_KEY: '',
    LOG_LEVEL: 'error',
    AUTH_RATE_LIMIT_MAX_REQUESTS: '50',
    RATE_LIMIT_MAX_REQUESTS: '200',
  });
}

describe('Skill_KB v0.3.0 — Multi-Format Ingestion, Chunking, Private Isolation & Grounding', () => {
  it('parses Markdown, TXT, JSON, CSV, and HTML while rejecting unsupported formats and oversized files', () => {
    const md = parseKbDocument({
      filename: 'guide.md',
      content: '# Attendance Policy\n\nMinimum attendance is 75%.',
    });
    expect(md.format).toBe('md');
    expect(md.extractedText).toContain('# Attendance Policy');

    const json = parseKbDocument({
      filename: 'fees.json',
      content: JSON.stringify({
        tuition: { semester1: 45000, currency: 'INR' },
        scholarships: ['Merit', 'Sports'],
      }),
    });
    expect(json.format).toBe('json');
    expect(json.extractedText).toContain('## tuition');
    expect(json.extractedText).toContain('45000');

    const csv = parseKbDocument({
      filename: 'deadlines.csv',
      content: 'Item,Date,Notes\n"Lab Record",2026-10-12,"Submit in room 204"',
    });
    expect(csv.format).toBe('csv');
    expect(csv.extractedText).toContain('| Item | Date | Notes |');
    expect(csv.extractedText).toContain('Lab Record');

    const html = parseKbDocument({
      filename: 'notice.html',
      content:
        '<html><script>alert(1)</script><body><h1>Hostel Rules</h1><ul><li>Quiet hours 10 PM</li></ul></body></html>',
    });
    expect(html.format).toBe('html');
    expect(html.extractedText).toContain('# Hostel Rules');
    expect(html.extractedText).toContain('- Quiet hours 10 PM');
    expect(html.extractedText).not.toContain('alert(1)');

    expect(() =>
      parseKbDocument({ filename: 'malware.exe', content: 'binary' }),
    ).toThrow(/Unsupported document format/i);

    expect(() =>
      parseKbDocument({
        filename: 'tiny.txt',
        content: '0123456789abcdef',
        maxFileBytes: 8,
      }),
    ).toThrow(/maximum allowed size/i);

    expect(sanitizeDocumentFilename('../../secret/notes.md')).toBe('notes.md');
  });

  it('chunks long text into 500–1000 token windows with overlap and natural boundaries', () => {
    const sentence =
      'Students enrolled in the capstone track must submit milestone reviews every Friday afternoon with verified citation notes.';
    const paragraph = Array.from({ length: 14 }, () => sentence).join(' ');
    const longDoc = `# Capstone Guide\n\n${paragraph}\n\n${paragraph}\n\n${paragraph}`;

    const chunks = chunkWithTokenWindow(longDoc, 'Capstone Guide', {
      targetTokens: 650,
      maxTokens: 900,
      overlapTokens: 100,
    });

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    expect(chunks[0].sectionTitle).toBe('Capstone Guide');
    expect(chunks[0].ingestedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    for (const chunk of chunks) {
      expect(chunk.estimatedTokens).toBeLessThanOrEqual(980);
      expect(chunk.content.endsWith('.')).toBe(true);
    }

    // Confirm overlap carried content from chunk 0 into chunk 1.
    expect(chunks[1].content).toContain(
      'milestone reviews every Friday afternoon',
    );
  });

  it('validates both campus [NIT-...] and Skill_KB [Source: ..., Section: ...] citations and strips fabrications', () => {
    const evidence = [
      {
        chunkId: 'KB-1111-c01',
        documentId: 'KB-1111',
        documentTitle: 'Hostel Rules',
        documentVersion: 'v1',
        sectionTitle: 'Quiet Hours',
        content: 'Quiet hours start at 10 PM.',
        department: 'Private',
        category: 'Private KB',
        accessLevel: 'internal' as const,
        score: 0.05,
        normalizedScore: 1,
        rank: 1,
        strategyScores: { keyword: 0.05 },
        matchedTerms: ['quiet', 'hours'],
        sourceReference: {
          documentId: 'KB-1111',
          documentTitle: 'hostel-rules.md',
          documentVersion: 'v1',
          chunkId: 'KB-1111-c01',
          sectionTitle: 'Quiet Hours',
        },
        citationLabel: '[Source: hostel-rules.md, Section: Quiet Hours]',
        hasPendingConfirmation: false,
        pendingItems: [],
        isMockDemoData: false,
      },
    ];

    const result = validateAndGroundCitations(
      'Quiet hours begin at 10 PM [Source: hostel-rules.md, Section: Quiet Hours]. Fake [Source: ghost.md, Section: None] [NIT-FAKE-999, X].',
      evidence,
    );

    expect(result.verifiedCitations).toHaveLength(1);
    expect(result.removedFabricatedCitations).toEqual([
      '[NIT-FAKE-999, X]',
      '[Source: ghost.md, Section: None]',
    ]);
    expect(result.sanitizedAnswer).not.toContain('ghost.md');
    expect(result.sanitizedAnswer).not.toContain('NIT-FAKE-999');
  });

  it('assigns High / Medium / Low confidence and uses Skill_KB missing-evidence message', () => {
    const empty = validateRetrievedEvidence({
      query: 'missing topic',
      normalizedQuery: 'missing topic',
      retrievalMode: 'hybrid_mock',
      isMockRetrieval: true,
      totalCandidatesEvaluated: 10,
      excludedByAccessOrStatus: 0,
      results: [],
      appliedFilter: {},
    });
    expect(empty.sufficient).toBe(false);
    expect(empty.fallbackMessage).toBe(GUARDRAIL_MESSAGES.MISSING_EVIDENCE);

    const makeHit = (id: string, norm: number, terms: string[]) => ({
      chunkId: id,
      documentId: 'DOC-1',
      documentTitle: 'Guide',
      documentVersion: 'v1',
      sectionTitle: 'Section',
      content: 'Verified details.',
      department: 'General',
      category: 'Policy',
      accessLevel: 'public' as const,
      score: 0.04,
      normalizedScore: norm,
      rank: 1,
      strategyScores: { keyword: 0.04 },
      matchedTerms: terms,
      sourceReference: {
        documentId: 'DOC-1',
        documentTitle: 'guide.md',
        documentVersion: 'v1',
        chunkId: id,
      },
      citationLabel: '[Source: guide.md, Section: Section]',
      hasPendingConfirmation: false,
      pendingItems: [],
      isMockDemoData: false,
    });

    const high = validateRetrievedEvidence({
      query: 'attendance rule',
      normalizedQuery: 'attendance rule',
      retrievalMode: 'hybrid_mock',
      isMockRetrieval: true,
      totalCandidatesEvaluated: 5,
      excludedByAccessOrStatus: 0,
      results: [
        makeHit('c1', 1, ['attendance', 'rule']),
        makeHit('c2', 0.8, ['attendance', 'minimum']),
      ],
      appliedFilter: {},
    });
    expect(high.confidence?.level).toBe('high');

    const low = validateRetrievedEvidence({
      query: 'rare term',
      normalizedQuery: 'rare term',
      retrievalMode: 'hybrid_mock',
      isMockRetrieval: true,
      totalCandidatesEvaluated: 5,
      excludedByAccessOrStatus: 0,
      results: [makeHit('c1', 1, ['rare'])],
      appliedFilter: {},
    });
    expect(low.confidence?.level).toBe('low');
  });

  it('enforces auth, duplicate detection, list/update/remove/status, and strict cross-session isolation on /api/kb/*', async () => {
    const mockLlm: LlmProvider = {
      providerName: 'mock',
      modelId: 'mock-test',
      isConfigured: () => true,
      async generateText() {
        return {
          text: 'Quiet hours start at 10 PM [Source: hostel-guide.md, Section: Quiet Hours].',
          provider: 'mock',
          modelId: 'mock-test',
          latencyMs: 5,
          isMockProvider: true,
        };
      },
    };

    const app = createApp(createTestConfig(), {
      llmProvider: mockLlm,
      privateKbService: new PrivateKnowledgeBaseService({
        maxDocumentsPerSession: 2,
      }),
    });

    // Unauthenticated call is blocked.
    const unauth = await request(app).get('/api/kb/documents');
    expect(unauth.status).toBe(401);

    const sessARes = await request(app).post('/api/auth/session').send({
      displayName: 'Alice Student',
      department: 'BCA',
      role: 'student',
    });
    const tokenA = sessARes.body.sessionToken as string;

    const sessBRes = await request(app).post('/api/auth/session').send({
      displayName: 'Bob Student',
      department: 'CS',
      role: 'student',
    });
    const tokenB = sessBRes.body.sessionToken as string;

    // Session A uploads a private Markdown doc.
    const uploadRes = await request(app)
      .post('/api/kb/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'hostel-guide.md',
        content:
          '# Quiet Hours\n\nQuiet hours start at 10 PM every night inside Block A.',
      });
    expect(uploadRes.status).toBe(201);
    const docId = uploadRes.body.document.documentId as string;
    expect(uploadRes.body.indexStatus.totalDocuments).toBe(1);

    // Duplicate upload is rejected with 409 Conflict.
    const dupRes = await request(app)
      .post('/api/kb/documents')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'hostel-copy.md',
        content:
          '# Quiet Hours\n\nQuiet hours start at 10 PM every night inside Block A.',
      });
    expect(dupRes.status).toBe(409);

    // Session B MUST NOT see, update, or remove Session A's private document.
    const listB = await request(app)
      .get('/api/kb/documents')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.documents).toHaveLength(0);

    const deleteByB = await request(app)
      .delete(`/api/kb/documents/${docId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(deleteByB.status).toBe(404);

    // Session A can query its own private document via /api/chat and receive confidence + citation.
    const chatRes = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        message: 'When do quiet hours start in Block A?',
      });
    expect(chatRes.status).toBe(200);
    expect(chatRes.body.status).toBe('answered');
    expect(chatRes.body.citations).toHaveLength(1);
    expect(chatRes.body.confidence).toBeDefined();

    // Update replaces previous version atomically.
    const updateRes = await request(app)
      .put(`/api/kb/documents/${docId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        filename: 'hostel-guide.md',
        content:
          '# Quiet Hours\n\nUpdated rule: quiet hours start at 11 PM on weekends.',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.document.version).toBe(2);

    // Status exposes health metadata cleanly (no raw embeddings).
    const statusRes = await request(app)
      .get('/api/kb/status')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.indexStatus.totalDocuments).toBe(1);
    expect(JSON.stringify(statusRes.body)).not.toMatch(/embedding|vector/i);

    // Remove deletes document and its chunks cleanly.
    const delRes = await request(app)
      .delete(`/api/kb/documents/${docId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.indexStatus.totalDocuments).toBe(0);
    expect(delRes.body.indexStatus.totalChunks).toBe(0);
  });
});
