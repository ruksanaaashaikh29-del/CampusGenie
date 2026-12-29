import type {
  CampusEventRecord,
  DocumentChunkRecord,
  DocumentRecord,
  StudyPlanRecord,
} from '../../../types/repositories.js';

/**
 * Deterministic fictional demo fixtures for Northstar Institute of Technology.
 * These records are strictly for repository testing and architecture verification.
 * They are NOT verified institutional policies and are NOT the 9 Stage 03 TXT files.
 */
export const MOCK_FIXED_TIMESTAMP = '2026-12-20T09:00:00.000Z';

export const MOCK_DOCUMENTS: ReadonlyArray<DocumentRecord> = [
  {
    documentId: 'doc-nit-001',
    title: '[DEMO MOCK] Northstar Student Handbook Sample',
    category: 'Institutional Policies',
    department: 'General',
    description:
      'Synthetic placeholder metadata record for Stage 02 repository tests.',
    sourceOwner: 'Northstar Office of Student Affairs (Fictional)',
    authorityLevel: 'institutional_policy',
    confidentialityLevel: 'public',
    version: '1.0',
    status: 'active',
    contentHash: 'mock-hash-doc-nit-001-v1',
    effectiveFrom: '2026-07-01T00:00:00.000Z',
    createdAt: MOCK_FIXED_TIMESTAMP,
    updatedAt: MOCK_FIXED_TIMESTAMP,
    isMockDemoData: true,
  },
  {
    documentId: 'doc-nit-002',
    title: '[DEMO MOCK] BCA Timetable Sample',
    category: 'Timetable',
    department: 'BCA',
    description:
      'Synthetic placeholder metadata record for department filtering tests.',
    sourceOwner: 'Northstar Department of Computer Applications (Fictional)',
    authorityLevel: 'department_academic',
    confidentialityLevel: 'internal',
    version: '1.0',
    status: 'active',
    contentHash: 'mock-hash-doc-nit-002-v1',
    effectiveFrom: '2026-07-15T00:00:00.000Z',
    createdAt: MOCK_FIXED_TIMESTAMP,
    updatedAt: MOCK_FIXED_TIMESTAMP,
    isMockDemoData: true,
  },
  {
    documentId: 'doc-nit-003',
    title: '[DEMO MOCK] Legacy Attendance Draft',
    category: 'Examination',
    department: 'General',
    description: 'Superseded placeholder record for version/status tests.',
    sourceOwner: 'Northstar Controller of Examinations (Fictional)',
    authorityLevel: 'institutional_policy',
    confidentialityLevel: 'public',
    version: '0.9',
    status: 'superseded',
    contentHash: 'mock-hash-doc-nit-003-v09',
    effectiveFrom: '2025-07-01T00:00:00.000Z',
    effectiveUntil: '2026-06-30T23:59:59.000Z',
    createdAt: '2025-06-15T09:00:00.000Z',
    updatedAt: MOCK_FIXED_TIMESTAMP,
    isMockDemoData: true,
  },
];

export const MOCK_CHUNKS: ReadonlyArray<DocumentChunkRecord> = [
  {
    chunkId: 'chk-nit-001-01',
    documentId: 'doc-nit-001',
    documentVersion: '1.0',
    chunkIndex: 0,
    content:
      '[DEMO MOCK DATA] Placeholder handbook excerpt used solely to verify repository chunk ordering and source references.',
    sectionTitle: 'Demo Section 1 — Overview',
    pageNumber: 1,
    department: 'General',
    category: 'Institutional Policies',
    accessLevel: 'public',
    contentHash: 'mock-hash-chk-nit-001-01',
    createdAt: MOCK_FIXED_TIMESTAMP,
    isMockDemoData: true,
  },
  {
    chunkId: 'chk-nit-001-02',
    documentId: 'doc-nit-001',
    documentVersion: '1.0',
    chunkIndex: 1,
    content:
      '[DEMO MOCK DATA] Placeholder handbook excerpt used solely to verify multi-chunk retrieval by document ID.',
    sectionTitle: 'Demo Section 2 — Campus Conduct Placeholder',
    pageNumber: 2,
    department: 'General',
    category: 'Institutional Policies',
    accessLevel: 'public',
    contentHash: 'mock-hash-chk-nit-001-02',
    createdAt: MOCK_FIXED_TIMESTAMP,
    isMockDemoData: true,
  },
  {
    chunkId: 'chk-nit-002-01',
    documentId: 'doc-nit-002',
    documentVersion: '1.0',
    chunkIndex: 0,
    content:
      '[DEMO MOCK DATA] Placeholder BCA schedule slot used solely to verify department metadata filtering.',
    sectionTitle: 'Demo BCA Schedule Block',
    pageNumber: 1,
    department: 'BCA',
    category: 'Timetable',
    accessLevel: 'internal',
    contentHash: 'mock-hash-chk-nit-002-01',
    createdAt: MOCK_FIXED_TIMESTAMP,
    isMockDemoData: true,
  },
];

export const MOCK_EVENTS: ReadonlyArray<CampusEventRecord> = [
  {
    eventId: 'evt-nit-001',
    name: '[DEMO] Winter Coding Clinic',
    description:
      'Fictional Northstar workshop record for Stage 02 upcoming event filtering.',
    category: 'Workshop',
    department: 'CS',
    venue: 'Northstar Innovation Lab B2',
    startDateTime: '2027-01-15T10:00:00.000Z',
    endDateTime: '2027-01-15T12:30:00.000Z',
    registrationDeadline: '2027-01-12T17:00:00.000Z',
    isMockDemoData: true,
    createdAt: MOCK_FIXED_TIMESTAMP,
    updatedAt: MOCK_FIXED_TIMESTAMP,
  },
  {
    eventId: 'evt-nit-002',
    name: '[DEMO] Library Orientation Session',
    description:
      'Fictional Northstar event record spanning the deterministic reference clock for ongoing status tests.',
    category: 'Orientation',
    department: 'General',
    venue: 'Central Reading Hall',
    startDateTime: '2026-12-29T06:00:00.000Z',
    endDateTime: '2026-12-29T12:00:00.000Z',
    isMockDemoData: true,
    createdAt: MOCK_FIXED_TIMESTAMP,
    updatedAt: MOCK_FIXED_TIMESTAMP,
  },
  {
    eventId: 'evt-nit-003',
    name: '[DEMO] Autumn Management Colloquium',
    description:
      'Fictional Northstar past event record for completed status filtering.',
    category: 'Seminar',
    department: 'BBA',
    venue: 'Auditorium Annex',
    startDateTime: '2026-11-10T09:30:00.000Z',
    endDateTime: '2026-11-10T13:00:00.000Z',
    isMockDemoData: true,
    createdAt: MOCK_FIXED_TIMESTAMP,
    updatedAt: MOCK_FIXED_TIMESTAMP,
  },
];

export const MOCK_STUDY_PLANS: ReadonlyArray<StudyPlanRecord> = [
  {
    planId: 'plan-nit-001',
    sessionRef: 'demo-session-fixture',
    title: '[DEMO] Sample Weekly Revision Plan',
    planningPeriod: '2027-W02',
    preferences: { dailyHours: 2, preferredWindow: 'evening' },
    slots: [
      {
        day: 'monday',
        startTime: '18:00',
        endTime: '19:30',
        subjectCode: 'BCA-101',
        topic: 'Demo placeholder revision topic',
        activityType: 'study',
      },
      {
        day: 'monday',
        startTime: '19:30',
        endTime: '19:45',
        subjectCode: 'BREAK',
        topic: 'Short break',
        activityType: 'break',
      },
    ],
    status: 'draft',
    isMockDemoData: true,
    createdAt: MOCK_FIXED_TIMESTAMP,
    updatedAt: MOCK_FIXED_TIMESTAMP,
  },
];
