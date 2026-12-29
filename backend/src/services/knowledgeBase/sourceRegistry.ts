import path from 'node:path';
import type { KnowledgeBaseSourceEntry } from '../../types/knowledgeBase.js';
import { ValidationError } from '../../utils/errors.js';

export const DEFAULT_KB_SOURCE_DIR = path.resolve(
  process.cwd(),
  'backend',
  'knowledge-base',
  'source',
);

export const EVALUATION_ONLY_DOCUMENT_IDS: ReadonlySet<string> = new Set([
  'NIT-LANG-TEST-2026-01',
]);

/**
 * Authoritative Stage 03 registry for the 9 Northstar Institute of Technology
 * fictional demo TXT files stored under backend/knowledge-base/source/.
 */
export const KNOWLEDGE_BASE_SOURCE_REGISTRY: ReadonlyArray<KnowledgeBaseSourceEntry> =
  [
    {
      documentId: 'NIT-HBK-2026-01',
      filename: 'Student-Handbook.txt',
      title: 'Student Handbook 2026–2027',
      category: 'Institutional Policies',
      department: 'Student Affairs',
      description:
        'Demo handbook covering campus hours, baseline attendance, library borrowing, and student support desks.',
      sourceOwner: 'Office of Student Affairs (Fictional)',
      authorityLevel: 'institutional_policy',
      confidentialityLevel: 'public',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-06-01',
      lastUpdated: '2026-06-15',
      language: 'English',
      chunkingStrategy: 'handbook',
      indexForRetrieval: true,
      isMockDemoData: true,
      targetStatus: 'active',
    },
    {
      documentId: 'NIT-CSE-SYL-2026-01',
      filename: 'Computer-Science-Syllabus.txt',
      title: 'B.Tech Computer Science — Semester 1 Syllabus',
      category: 'Academic',
      department: 'Computer Science and Engineering',
      description:
        'Demo syllabus listing Semester 1 courses, CSE101 units, MAT101 topics, and assessment patterns.',
      sourceOwner: 'Department of Computer Science and Engineering (Fictional)',
      authorityLevel: 'department_academic',
      confidentialityLevel: 'public',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-06-10',
      lastUpdated: '2026-06-10',
      language: 'English',
      chunkingStrategy: 'syllabus_sections',
      indexForRetrieval: true,
      isMockDemoData: true,
      targetStatus: 'active',
    },
    {
      documentId: 'NIT-EVT-2026-01',
      filename: 'Campus-Events.txt',
      title: 'Campus Events Calendar — August to October 2026',
      category: 'Events',
      department: 'Student Affairs',
      description:
        'Demo campus events schedule listing TechNova, Literary Week, and Sports Day.',
      sourceOwner: 'Student Affairs and Events Committee (Fictional)',
      authorityLevel: 'administrative_notice',
      confidentialityLevel: 'public',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-07-20',
      lastUpdated: '2026-07-25',
      language: 'English',
      chunkingStrategy: 'events',
      indexForRetrieval: true,
      isMockDemoData: true,
      targetStatus: 'active',
    },
    {
      documentId: 'NIT-LANG-TEST-2026-01',
      filename: 'Multilingual-Test-Queries.txt',
      title: 'English, Kannada and Hindi Query Test Set',
      category: 'Evaluation',
      department: 'CampusGenie Evaluation',
      description:
        'Evaluation-only query set (15 EN/KN/HI questions). Strictly excluded from authoritative RAG retrieval.',
      sourceOwner: 'CampusGenie Evaluation Team (Fictional)',
      authorityLevel: 'evaluation_reference',
      confidentialityLevel: 'internal',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-07-25',
      lastUpdated: '2026-07-25',
      language: 'Multilingual (English, Kannada, Hindi)',
      chunkingStrategy: 'evaluation_queries',
      indexForRetrieval: false,
      isMockDemoData: true,
      targetStatus: 'inactive',
    },
    {
      documentId: 'NIT-EXAM-RULES-2026-01',
      filename: 'Exam-Attendance-Rules.txt',
      title: 'Examination and Attendance Rules',
      category: 'Examination',
      department: 'All Departments',
      description:
        'Demo policy covering attendance thresholds, condonation, IA re-tests, hall tickets, and revaluation (with pending items).',
      sourceOwner: 'Controller of Examinations (Fictional)',
      authorityLevel: 'institutional_policy',
      confidentialityLevel: 'public',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-07-01',
      lastUpdated: '2026-07-01',
      language: 'English',
      chunkingStrategy: 'exam_rules',
      indexForRetrieval: true,
      isMockDemoData: true,
      targetStatus: 'active',
    },
    {
      documentId: 'CG-BCA-TT-001',
      filename: 'BCA-Timetable.txt',
      title: 'BCA Class and Lab Timetable',
      category: 'Timetable',
      department: 'BCA',
      description:
        'Demo weekly class and lab batch timetable for the BCA department.',
      sourceOwner: 'Department of Computer Applications (Fictional)',
      authorityLevel: 'department_academic',
      confidentialityLevel: 'internal',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-07-15',
      lastUpdated: '2026-07-15',
      language: 'English',
      chunkingStrategy: 'timetable',
      indexForRetrieval: true,
      isMockDemoData: true,
      targetStatus: 'active',
    },
    {
      documentId: 'NIT-CAL-2026-27-01',
      filename: 'Academic-Calendar-Holidays.txt',
      title: 'Academic Calendar and Holidays — Odd Semester 2026–2027',
      category: 'Academic Calendar',
      department: 'Academic Office',
      description:
        'Demo odd-semester calendar with term dates, holidays (3 pending confirmation), and Saturday working-day policy.',
      sourceOwner: 'Academic Office (Fictional)',
      authorityLevel: 'institutional_policy',
      confidentialityLevel: 'public',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-07-01',
      lastUpdated: '2026-07-01',
      language: 'English',
      chunkingStrategy: 'academic_calendar',
      indexForRetrieval: true,
      isMockDemoData: true,
      targetStatus: 'active',
    },
    {
      documentId: 'CG-BCA-SYL-001',
      filename: 'BCA-Syllabus-Subject-Directory.txt',
      title: 'BCA Semester 3 Syllabus and Subject Directory',
      category: 'Academic',
      department: 'BCA',
      description:
        'Demo syllabus directory covering BCA-302 (DBMS) and BCA-303 (Data Structures) units and textbooks.',
      sourceOwner: 'Department of Computer Applications (Fictional)',
      authorityLevel: 'department_academic',
      confidentialityLevel: 'public',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-07-01',
      lastUpdated: '2026-07-01',
      language: 'English',
      chunkingStrategy: 'syllabus_directory',
      indexForRetrieval: true,
      isMockDemoData: true,
      targetStatus: 'active',
    },
    {
      documentId: 'CG-BBA-SYL-001',
      filename: 'BBA-Syllabus-Subject-Directory.txt',
      title: 'BBA Semester 3 Syllabus and Subject Directory',
      category: 'Academic',
      department: 'BBA',
      description:
        'Demo syllabus directory covering BBA-301 (Financial Accounting) and BBA-302 (Marketing Management) units and textbooks.',
      sourceOwner: 'Department of Business Administration (Fictional)',
      authorityLevel: 'department_academic',
      confidentialityLevel: 'public',
      version: '1.0',
      academicYear: '2026–2027',
      effectiveFrom: '2026-07-01',
      lastUpdated: '2026-07-01',
      language: 'English',
      chunkingStrategy: 'syllabus_directory',
      indexForRetrieval: true,
      isMockDemoData: true,
      targetStatus: 'active',
    },
  ];

const SAFE_FILENAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*\.txt$/;

/**
 * Resolves a KB filename safely inside the configured base directory,
 * rejecting path traversal, subdirectories, or non-.txt extensions.
 */
export function resolveSafeSourcePath(
  baseDir: string,
  filename: string,
): string {
  if (!SAFE_FILENAME_PATTERN.test(filename)) {
    throw new ValidationError(
      `Invalid knowledge-base filename "${filename}". Only flat .txt filenames are permitted.`,
    );
  }
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, filename);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) {
    throw new ValidationError(
      `Resolved source path for "${filename}" escapes the knowledge-base directory.`,
    );
  }
  return resolvedTarget;
}

export function getSourceEntryById(
  documentId: string,
): KnowledgeBaseSourceEntry | undefined {
  return KNOWLEDGE_BASE_SOURCE_REGISTRY.find(
    (entry) => entry.documentId === documentId,
  );
}
