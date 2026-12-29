import type {
  ChunkMetadata,
  CleanedDocument,
  StructuredChunk,
} from '../../types/knowledgeBase.js';
import { computeSha256 } from './documentCleaner.js';

const SUBJECT_CODE_PATTERN = /\b(?:CSE|MAT|PHY|ENG|MEC|BCA|BBA)-?\d{3}\b/gi;
const ISO_DATE_PATTERN = /\b20\d{2}-\d{2}-\d{2}\b/g;
const LONG_DATE_PATTERN =
  /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:[–-](?:(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+)?\d{1,2})?,?\s+20\d{2}\b/gi;
const PENDING_LINE_PATTERN = /PENDING CONFIRMATION/i;
const EXCLUDED_META_SECTION_PATTERN =
  /^(?:EVENT INFORMATION RULE|IMPORTANT INTERPRETATION RULES|SOURCE AND CITATION NOTE|SUGGESTED SOURCE CITATIONS)$/i;

function extractSubjectCodes(text: string): string[] {
  const matches = text.match(SUBJECT_CODE_PATTERN) ?? [];
  return Array.from(new Set(matches.map((code) => code.toUpperCase())));
}

function extractDates(text: string): string[] {
  const iso = text.match(ISO_DATE_PATTERN) ?? [];
  const long = text.match(LONG_DATE_PATTERN) ?? [];
  return Array.from(new Set([...iso, ...long]));
}

function extractPendingItems(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => PENDING_LINE_PATTERN.test(line));
}

function makeChunk(
  doc: CleanedDocument,
  chunkIndex: number,
  sectionTitle: string,
  content: string,
  extra: Partial<
    Pick<
      ChunkMetadata,
      | 'ruleId'
      | 'dayOfWeek'
      | 'semester'
      | 'eventName'
      | 'citationLabel'
      | 'keywords'
    >
  > = {},
): StructuredChunk {
  const trimmedContent = content.trim();
  const chunkId = `${doc.source.documentId}-c${String(chunkIndex + 1).padStart(2, '0')}`;
  const pendingItems = extractPendingItems(trimmedContent);
  const subjectCodes = extractSubjectCodes(trimmedContent);
  const dates = extractDates(trimmedContent);
  const citationLabel =
    extra.citationLabel ?? `[${doc.source.documentId}, ${sectionTitle}]`;

  const metadata: ChunkMetadata = {
    chunkId,
    documentId: doc.source.documentId,
    documentTitle: doc.source.title,
    documentVersion: doc.source.version,
    sectionTitle,
    citationLabel,
    strategy: doc.source.chunkingStrategy,
    ruleId: extra.ruleId,
    subjectCodes,
    dates,
    dayOfWeek: extra.dayOfWeek,
    semester: extra.semester ?? doc.headerMetadata['semester'],
    eventName: extra.eventName,
    hasPendingConfirmation: pendingItems.length > 0,
    pendingItems,
    keywords: Array.from(
      new Set([
        ...doc.extractedKeywords,
        ...(extra.keywords ?? []),
        ...subjectCodes.map((c) => c.toLowerCase()),
        ...(extra.ruleId ? [extra.ruleId.toLowerCase()] : []),
      ]),
    ),
    department: doc.source.department,
    category: doc.source.category,
    accessLevel: doc.source.confidentialityLevel,
    authorityLevel: doc.source.authorityLevel,
    isMockDemoData: doc.source.isMockDemoData,
    sourcePath: doc.source.filename,
    ingestedAt: new Date().toISOString(),
  };

  return {
    chunkId,
    documentId: doc.source.documentId,
    documentVersion: doc.source.version,
    chunkIndex,
    content: trimmedContent,
    sectionTitle,
    department: doc.source.department,
    category: doc.source.category,
    accessLevel: doc.source.confidentialityLevel,
    contentHash: computeSha256(`${sectionTitle}\n${trimmedContent}`),
    isMockDemoData: doc.source.isMockDemoData,
    metadata,
  };
}

function splitBySectionHeaders(
  doc: CleanedDocument,
  options: {
    isEvent?: boolean;
    isCalendar?: boolean;
    isSyllabus?: boolean;
  } = {},
): StructuredChunk[] {
  const lines = doc.cleanedBody.split('\n');
  const sections: Array<{
    heading: string;
    shortLabel: string;
    lines: string[];
  }> = [];
  let current: { heading: string; shortLabel: string; lines: string[] } | null =
    null;

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(/^SECTION\s+(\d+)\s+[—-]\s+(.+)$/i);
    if (match) {
      if (current) {
        sections.push(current);
      }
      current = {
        heading: `Section ${match[1]} — ${match[2].trim()}`,
        shortLabel: match[2].trim(),
        lines: [],
      };
      continue;
    }
    if (current) {
      current.lines.push(line);
    }
  }
  if (current) {
    sections.push(current);
  }

  const semFromTitle = doc.source.title.match(/\bSemester\s+(\d+)\b/i)?.[1];
  const chunks: StructuredChunk[] = [];
  for (const sec of sections) {
    if (EXCLUDED_META_SECTION_PATTERN.test(sec.shortLabel)) {
      continue;
    }
    const body = sec.lines.join('\n').trim();
    if (!body) {
      continue;
    }
    const content = options.isSyllabus
      ? `${doc.source.title} | Department: ${doc.source.department}\n${sec.heading}\n${body}`
      : `${sec.heading}\n${body}`;
    chunks.push(
      makeChunk(doc, chunks.length, sec.heading, content, {
        semester: options.isSyllabus ? semFromTitle : undefined,
        eventName: options.isEvent ? sec.shortLabel : undefined,
        keywords: options.isCalendar
          ? ['academic calendar', 'holiday', 'semester']
          : options.isEvent
            ? ['campus event', sec.shortLabel.toLowerCase()]
            : options.isSyllabus && semFromTitle
              ? ['syllabus', 'subjects', `semester ${semFromTitle}`]
              : [],
      }),
    );
  }

  return chunks;
}

function chunkExamRules(doc: CleanedDocument): StructuredChunk[] {
  const lines = doc.cleanedBody.split('\n');
  const blocks: Array<{ title: string; lines: string[] }> = [];
  let current: { title: string; lines: string[] } | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^={5,}$/.test(trimmed)) {
      continue;
    }
    if (
      /^RULE\s+\d+\s*:/i.test(trimmed) ||
      /^PENDING INFORMATION$/i.test(trimmed)
    ) {
      if (current) {
        blocks.push(current);
      }
      current = { title: trimmed, lines: [] };
      continue;
    }
    if (current) {
      current.lines.push(line);
    }
  }
  if (current) {
    blocks.push(current);
  }

  const chunks: StructuredChunk[] = [];
  for (const block of blocks) {
    const body = block.lines.join('\n').trim();
    if (!body) {
      continue;
    }
    const ruleIdMatch = body.match(/^Rule ID:\s*([A-Z0-9-]+)/im);
    const ruleId = ruleIdMatch?.[1];
    const citationLabel = ruleId
      ? `[${doc.source.documentId}, ${ruleId}]`
      : `[${doc.source.documentId}, ${block.title}]`;
    const keywords = ruleId
      ? [ruleId.toLowerCase(), block.title.toLowerCase()]
      : ['pending confirmation', 'examination'];

    chunks.push(
      makeChunk(doc, chunks.length, block.title, `${block.title}\n${body}`, {
        ruleId,
        citationLabel,
        keywords,
      }),
    );
  }

  return chunks;
}

const WEEKDAY_PATTERN =
  /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday):$/i;

function chunkTimetable(doc: CleanedDocument): StructuredChunk[] {
  const lines = doc.cleanedBody.split('\n').map((line) => line.trim());
  const timeRow = lines.find((line) => /^Time:/i.test(line));
  const timeSlots = timeRow
    ? timeRow
        .replace(/^Time:\s*/i, '')
        .split('|')
        .map((slot) => slot.trim())
    : [];

  const chunks: StructuredChunk[] = [];
  let inLabNotes = false;
  const labNoteLines: string[] = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line) {
      continue;
    }
    if (/^LAB BATCH NOTES$/i.test(line)) {
      inLabNotes = true;
      continue;
    }
    if (inLabNotes) {
      labNoteLines.push(line);
      continue;
    }
    const dayMatch = line.match(WEEKDAY_PATTERN);
    if (dayMatch) {
      const dayName = dayMatch[1];
      const scheduleRow = lines[i + 1] ?? '';
      if (!scheduleRow) {
        continue;
      }
      const subjects = scheduleRow.split('|').map((item) => item.trim());
      const pairedLines = subjects.map((subject, idx) => {
        const time = timeSlots[idx] ?? `Slot ${idx + 1}`;
        return `- ${time}: ${subject}`;
      });
      const sectionTitle = `BCA Timetable — ${dayName}`;
      const content = [`${doc.source.title} — ${dayName}`, ...pairedLines].join(
        '\n',
      );

      chunks.push(
        makeChunk(doc, chunks.length, sectionTitle, content, {
          dayOfWeek: dayName.toLowerCase(),
          keywords: ['bca', 'timetable', 'schedule', dayName.toLowerCase()],
        }),
      );
      i += 1;
    }
  }

  if (labNoteLines.length > 0) {
    const sectionTitle = 'BCA Timetable — Lab Batch Notes';
    chunks.push(
      makeChunk(
        doc,
        chunks.length,
        sectionTitle,
        `${sectionTitle}\n${labNoteLines.join('\n')}`,
        {
          keywords: ['bca', 'timetable', 'lab batch', 'batch a', 'batch b'],
        },
      ),
    );
  }

  return chunks;
}

function chunkSyllabusDirectory(doc: CleanedDocument): StructuredChunk[] {
  const lines = doc.cleanedBody.split('\n');
  const subjectBlocks: string[][] = [];
  let current: string[] | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (/^SUBJECT\s+\d+$/i.test(trimmed)) {
      if (current && current.length > 0) {
        subjectBlocks.push(current);
      }
      current = [];
      continue;
    }
    if (/^={5,}$/.test(trimmed) || /^-{5,}$/.test(trimmed)) {
      continue;
    }
    if (current) {
      current.push(line);
    }
  }
  if (current && current.length > 0) {
    subjectBlocks.push(current);
  }

  const chunks: StructuredChunk[] = [];
  for (const blockLines of subjectBlocks) {
    const headerLines: string[] = [];
    const sections: Array<{ heading: string; lines: string[] }> = [];
    let currentSection: { heading: string; lines: string[] } | null = null;

    for (const line of blockLines) {
      const trimmed = line.trim();
      if (!trimmed) {
        continue;
      }
      if (
        /^UNIT\s+\d+\s*:/i.test(trimmed) ||
        /^RECOMMENDED TEXTBOOKS:?$/i.test(trimmed)
      ) {
        if (currentSection) {
          sections.push(currentSection);
        }
        currentSection = { heading: trimmed.replace(/:$/, ''), lines: [] };
        continue;
      }
      if (currentSection) {
        currentSection.lines.push(trimmed);
      } else {
        headerLines.push(trimmed);
      }
    }
    if (currentSection) {
      sections.push(currentSection);
    }

    const headerText = headerLines.join('\n');
    const codeMatch = headerText.match(/^Subject Code:\s*(.+)$/im);
    const nameMatch = headerText.match(/^Subject Name:\s*(.+)$/im);
    const semMatch = headerText.match(/^Semester:\s*(.+)$/im);
    const creditsMatch = headerText.match(/^Credits:\s*(.+)$/im);

    const subjectCode = codeMatch?.[1]?.trim() ?? 'UNKNOWN';
    const subjectName = nameMatch?.[1]?.trim() ?? 'Subject';
    const semester = semMatch?.[1]?.trim() ?? doc.headerMetadata['semester'];
    const credits = creditsMatch?.[1]?.trim();

    const contextHeader = [
      `Subject Code: ${subjectCode}`,
      `Subject Name: ${subjectName}`,
      `Department: ${doc.source.department}`,
      ...(semester ? [`Semester: ${semester}`] : []),
      ...(credits ? [`Credits: ${credits}`] : []),
    ].join(' | ');

    // Overview chunk preserves course metadata and unit listing.
    if (sections.length === 0) {
      chunks.push(
        makeChunk(
          doc,
          chunks.length,
          `${subjectCode} — ${subjectName}`,
          `${contextHeader}\n${headerText}`,
          {
            semester,
            keywords: [
              doc.source.department.toLowerCase(),
              subjectCode.toLowerCase(),
              subjectName.toLowerCase(),
            ],
          },
        ),
      );
      continue;
    }

    for (const sec of sections) {
      const sectionTitle = `${subjectCode} ${subjectName} — ${sec.heading}`;
      const content = [contextHeader, sec.heading, ...sec.lines].join('\n');
      chunks.push(
        makeChunk(doc, chunks.length, sectionTitle, content, {
          semester,
          citationLabel: `[${doc.source.documentId}, ${subjectCode} ${sec.heading}]`,
          keywords: [
            doc.source.department.toLowerCase(),
            subjectCode.toLowerCase(),
            subjectName.toLowerCase(),
            ...(semester ? [`semester ${semester}`] : []),
          ],
        }),
      );
    }
  }

  return chunks;
}

/**
 * Splits a cleaned knowledge-base document into structure-aware chunks
 * according to the strategy assigned in CG-DOC-003 §4.4.
 */
export function chunkDocument(doc: CleanedDocument): StructuredChunk[] {
  if (!doc.source.indexForRetrieval) {
    return [];
  }

  switch (doc.source.chunkingStrategy) {
    case 'handbook':
      return splitBySectionHeaders(doc);
    case 'syllabus_sections':
      return splitBySectionHeaders(doc, { isSyllabus: true });
    case 'events':
      return splitBySectionHeaders(doc, { isEvent: true });
    case 'academic_calendar':
      return splitBySectionHeaders(doc, { isCalendar: true });
    case 'exam_rules':
      return chunkExamRules(doc);
    case 'timetable':
      return chunkTimetable(doc);
    case 'syllabus_directory':
      return chunkSyllabusDirectory(doc);
    case 'evaluation_queries':
      return [];
  }
}
