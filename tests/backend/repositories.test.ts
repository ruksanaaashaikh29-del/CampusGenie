import { describe, expect, it } from 'vitest';
import {
  MockChunkRepository,
  MockDocumentRepository,
  MockEventRepository,
  MockFeedbackRepository,
  MockStudyPlanRepository,
} from '../../backend/src/repositories/mock/index.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../../backend/src/utils/errors.js';

describe('MockDocumentRepository', () => {
  it('returns deterministic seeded records marked as mock demo data', async () => {
    const repo = new MockDocumentRepository();
    const docs = await repo.listDocuments();

    expect(docs.length).toBe(3);
    expect(docs.every((d) => d.isMockDemoData)).toBe(true);
    expect(docs.map((d) => d.documentId)).toEqual([
      'doc-nit-001',
      'doc-nit-002',
      'doc-nit-003',
    ]);
  });

  it('registers, filters, updates metadata, changes status, prevents duplicates, and resets', async () => {
    const repo = new MockDocumentRepository();

    await expect(
      repo.registerDocument({
        documentId: 'doc-nit-001',
        title: 'Duplicate',
        category: 'General',
        department: 'General',
        description: 'Duplicate test',
        sourceOwner: 'Test',
        authorityLevel: 'institutional_policy',
        confidentialityLevel: 'public',
        version: '1.0',
        contentHash: 'dup-hash',
        effectiveFrom: '2026-07-01T00:00:00.000Z',
      }),
    ).rejects.toThrow(ConflictError);

    const created = await repo.registerDocument({
      documentId: 'doc-nit-900',
      title: '[DEMO] BBA Syllabus Placeholder',
      category: 'Academic',
      department: 'BBA',
      description: 'Test record',
      sourceOwner: 'BBA Dept',
      authorityLevel: 'department_academic',
      confidentialityLevel: 'internal',
      version: '1.0',
      contentHash: 'hash-900',
      effectiveFrom: '2026-08-01T00:00:00.000Z',
    });
    expect(created.status).toBe('draft');

    const activeBca = await repo.listDocuments({
      department: 'BCA',
      status: 'active',
    });
    expect(activeBca.map((d) => d.documentId)).toEqual(['doc-nit-002']);

    const updated = await repo.updateDocumentMetadata('doc-nit-900', {
      version: '1.1',
      description: 'Updated version',
    });
    expect(updated.version).toBe('1.1');

    const activated = await repo.setDocumentStatus('doc-nit-900', 'active');
    expect(activated.status).toBe('active');

    await expect(
      repo.setDocumentStatus('missing-doc', 'inactive'),
    ).rejects.toThrow(NotFoundError);
    expect(await repo.getDocumentById('missing-doc')).toBeNull();

    const nonMock = await repo.listDocuments({ includeMockData: false });
    expect(nonMock).toEqual([]);

    repo.reset();
    expect(await repo.getDocumentById('doc-nit-900')).toBeNull();
  });

  it('prevents callers from mutating internal store state', async () => {
    const repo = new MockDocumentRepository();
    const doc = await repo.getDocumentById('doc-nit-001');
    expect(doc).not.toBeNull();
    doc!.title = 'MUTATED EXTERNALLY';

    const refetched = await repo.getDocumentById('doc-nit-001');
    expect(refetched!.title).not.toBe('MUTATED EXTERNALLY');
  });
});

describe('MockChunkRepository', () => {
  it('preserves ordering, filters metadata, replaces versions cleanly, and deletes by document', async () => {
    const repo = new MockChunkRepository();

    const ordered = await repo.getChunksByDocumentId('doc-nit-001');
    expect(ordered.map((c) => c.chunkIndex)).toEqual([0, 1]);

    const bcaOnly = await repo.listChunks({ department: 'BCA' });
    expect(bcaOnly.map((c) => c.chunkId)).toEqual(['chk-nit-002-01']);

    await expect(
      repo.replaceChunksForDocument('doc-nit-001', '2.0', [
        {
          chunkId: 'chk-bad',
          documentId: 'doc-nit-999',
          documentVersion: '2.0',
          chunkIndex: 0,
          content: 'Mismatched doc id',
          sectionTitle: 'Bad',
          department: 'General',
          category: 'Institutional Policies',
          accessLevel: 'public',
          contentHash: 'bad-hash',
        },
      ]),
    ).rejects.toThrow(ValidationError);

    const replaced = await repo.replaceChunksForDocument('doc-nit-001', '2.0', [
      {
        chunkId: 'chk-nit-001-v2-01',
        documentId: 'doc-nit-001',
        documentVersion: '2.0',
        chunkIndex: 0,
        content: '[DEMO MOCK DATA] Version 2 replacement chunk.',
        sectionTitle: 'Updated Section 1',
        department: 'General',
        category: 'Institutional Policies',
        accessLevel: 'public',
        contentHash: 'hash-v2-01',
      },
    ]);
    expect(replaced).toHaveLength(1);
    expect(await repo.getChunksByDocumentId('doc-nit-001', '1.0')).toEqual([]);
    expect(await repo.getChunksByDocumentId('doc-nit-001', '2.0')).toHaveLength(
      1,
    );

    expect(await repo.deleteChunksByDocumentId('doc-nit-001')).toBe(1);
    repo.reset();
    expect(await repo.getChunksByDocumentId('doc-nit-001')).toHaveLength(2);
  });
});

describe('MockEventRepository', () => {
  it('distinguishes upcoming, ongoing, and completed events deterministically', async () => {
    const repo = new MockEventRepository();
    const referenceTime = '2026-12-29T08:00:00.000Z';

    const upcoming = await repo.listEvents({
      status: 'upcoming',
      referenceTime,
    });
    const ongoing = await repo.listEvents({
      status: 'ongoing',
      referenceTime,
    });
    const completed = await repo.listEvents({
      status: 'completed',
      referenceTime,
    });

    expect(upcoming.map((e) => e.eventId)).toEqual(['evt-nit-001']);
    expect(ongoing.map((e) => e.eventId)).toEqual(['evt-nit-002']);
    expect(completed.map((e) => e.eventId)).toEqual(['evt-nit-003']);

    const workshops = await repo.listEvents({ category: 'workshop' });
    expect(workshops.map((e) => e.eventId)).toEqual(['evt-nit-001']);
    expect(await repo.getEventById('evt-missing')).toBeNull();
  });
});

describe('MockFeedbackRepository & MockStudyPlanRepository', () => {
  it('records and filters feedback references without storing conversation content', async () => {
    const repo = new MockFeedbackRepository();
    const fb = await repo.recordFeedback({
      sessionRef: 'sess-a',
      conversationId: 'conv-1',
      messageId: 'msg-1',
      rating: 'positive',
      comment: 'Clear mock response',
    });

    expect(fb.feedbackId).toBe('fb-mock-0001');
    expect(await repo.getFeedbackById(fb.feedbackId)).toEqual(fb);
    expect(await repo.listFeedback({ sessionRef: 'sess-a' })).toHaveLength(1);
    expect(await repo.listFeedback({ sessionRef: 'sess-b' })).toHaveLength(0);

    await expect(
      repo.recordFeedback({
        sessionRef: 'sess-a',
        conversationId: 'conv-1',
        messageId: 'msg-2',
        rating: 'negative',
        comment: 'x'.repeat(501),
      }),
    ).rejects.toThrow(ValidationError);

    repo.reset();
    expect(await repo.listFeedback()).toEqual([]);
  });

  it('enforces session ownership isolation on study plans', async () => {
    const repo = new MockStudyPlanRepository();

    const plan = await repo.upsertPlan({
      planId: 'plan-user-a',
      sessionRef: 'sess-a',
      title: 'Weekly Demo Plan',
      planningPeriod: '2027-W03',
      preferences: { hoursPerDay: 3 },
      slots: [],
    });
    expect(plan.sessionRef).toBe('sess-a');

    expect(await repo.getPlanById('plan-user-a', 'sess-b')).toBeNull();
    await expect(
      repo.upsertPlan({
        planId: 'plan-user-a',
        sessionRef: 'sess-b',
        title: 'Tampered Plan',
        planningPeriod: '2027-W03',
        preferences: {},
        slots: [],
      }),
    ).rejects.toThrow(ForbiddenError);

    expect(await repo.deletePlansBySession('sess-a')).toBe(1);
    expect(await repo.listPlansBySession('sess-a')).toEqual([]);
  });
});
