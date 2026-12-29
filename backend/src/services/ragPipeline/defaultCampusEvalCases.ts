import type { RetrievalEvalCase } from '../../types/retrieval.js';

const EVAL_ONLY_DOC_ID = 'NIT-LANG-TEST-2026-01';

/**
 * Backend-resident default evaluation dataset covering all 8 authoritative
 * Northstar Institute of Technology demo documents (mirrors the curated
 * English benchmark without importing from tests/).
 */
export const DEFAULT_CAMPUS_EVAL_CASES: ReadonlyArray<RetrievalEvalCase> = [
  {
    caseId: 'rag-en-01',
    query: 'What are the campus building and library opening hours?',
    language: 'en',
    category: 'handbook',
    expectedDocumentIds: ['NIT-HBK-2026-01'],
    expectedKeywords: ['8:00 AM', '8:00 PM'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-02',
    query:
      'How many books can a student borrow from the library and for how long?',
    language: 'en',
    category: 'handbook',
    expectedDocumentIds: ['NIT-HBK-2026-01'],
    expectedKeywords: ['three books', 'fourteen'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-03',
    query:
      'What is covered under EXAM-ATT-001 medical condonation between 65% and 74%?',
    language: 'en',
    category: 'exam_rules',
    expectedDocumentIds: ['NIT-EXAM-RULES-2026-01'],
    expectedKeywords: ['EXAM-ATT-001', '65%', '74%'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-04',
    query:
      'When is a re-test allowed for a missed internal assessment IA-1 or IA-2?',
    language: 'en',
    category: 'exam_rules',
    expectedDocumentIds: ['NIT-EXAM-RULES-2026-01'],
    expectedKeywords: ['EXAM-IA-001', '3 working days'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-05',
    query:
      'Are mobile phones and smartwatches allowed in the exam hall with hall ticket?',
    language: 'en',
    category: 'exam_rules',
    expectedDocumentIds: ['NIT-EXAM-RULES-2026-01'],
    expectedKeywords: ['EXAM-HALL-001', 'prohibited'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-06',
    query:
      'List the units and assessment pattern for CSE101 Programming Fundamentals',
    language: 'en',
    category: 'cs_syllabus',
    expectedDocumentIds: ['NIT-CSE-SYL-2026-01'],
    expectedKeywords: ['CSE101', '40 marks', '60 marks'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-07',
    query: 'When and where is TechNova held and when does registration close?',
    language: 'en',
    category: 'events',
    expectedDocumentIds: ['NIT-EVT-2026-01'],
    expectedKeywords: ['2026-08-21', 'Main Auditorium'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-08',
    query: 'Which class and lab batch does BCA have on Monday afternoon?',
    language: 'en',
    category: 'timetable',
    expectedDocumentIds: ['CG-BCA-TT-001'],
    expectedKeywords: ['Batch A', 'DBMS Lab'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-09',
    query:
      'When does odd semester commence and what is the Saturday working-day policy?',
    language: 'en',
    category: 'academic_calendar',
    expectedDocumentIds: ['NIT-CAL-2026-27-01'],
    expectedKeywords: ['August 10, 2026', 'First and third Saturdays'],
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-10',
    query:
      'What is taught in BCA-302 Database Management Systems Unit 3 transactions?',
    language: 'en',
    category: 'bca_syllabus',
    expectedDocumentIds: ['CG-BCA-SYL-001'],
    expectedKeywords: ['BCA-302', 'ACID'],
    filter: { department: 'BCA' },
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID, 'CG-BBA-SYL-001'],
    origin: 'curated_english',
  },
  {
    caseId: 'rag-en-11',
    query: 'Explain BBA-301 Financial Accounting Unit 2 final accounts',
    language: 'en',
    category: 'bba_syllabus',
    expectedDocumentIds: ['CG-BBA-SYL-001'],
    expectedKeywords: ['BBA-301', 'Balance sheet'],
    filter: { department: 'BBA' },
    forbiddenDocumentIds: [EVAL_ONLY_DOC_ID, 'CG-BCA-SYL-001'],
    origin: 'curated_english',
  },
];
