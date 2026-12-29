import type {
  IndexedChunk,
  ScoredChunkCandidate,
} from '../../types/retrieval.js';
import type { StructuredSearchProvider } from './interfaces.js';
import { extractExactIdentifiers } from './tokenizer.js';

const WEEKDAYS = [
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
] as const;

/**
 * Exact metadata-driven retrieval simulating structured PostgreSQL queries
 * for Rule IDs, subject codes, weekdays, and named campus events.
 */
export class MockStructuredSearchProvider implements StructuredSearchProvider {
  public readonly name = 'mock-local-structured-metadata';

  public async search(
    query: string,
    candidates: ReadonlyArray<IndexedChunk>,
    topK: number,
  ): Promise<ScoredChunkCandidate[]> {
    if (candidates.length === 0 || topK <= 0) {
      return [];
    }

    const lowerQuery = query.toLowerCase();
    const queryIds = extractExactIdentifiers(query).map((id) =>
      id.replace(/-/g, ''),
    );
    const mentionedDays = WEEKDAYS.filter((day) =>
      new RegExp(`\\b${day}\\b`, 'i').test(lowerQuery),
    );
    const asksPending = /\b(pending|unconfirmed|tbd)\b/i.test(lowerQuery);
    const asksBatch = /\bbatch\s+[ab]\b/i.test(lowerQuery);

    const scored: Array<{
      chunk: IndexedChunk;
      score: number;
      matchedTerms: string[];
    }> = [];

    for (const chunk of candidates) {
      let score = 0;
      const matchedTerms: string[] = [];
      const meta = chunk.metadata;

      if (meta.ruleId) {
        const normalizedRule = meta.ruleId.toLowerCase().replace(/-/g, '');
        if (queryIds.includes(normalizedRule)) {
          score += 5.0;
          matchedTerms.push(meta.ruleId.toLowerCase());
        }
      }

      for (const code of meta.subjectCodes) {
        const normalizedCode = code.toLowerCase().replace(/-/g, '');
        if (queryIds.includes(normalizedCode)) {
          score += 4.5;
          matchedTerms.push(code.toLowerCase());
        }
      }

      if (
        meta.dayOfWeek &&
        mentionedDays.includes(meta.dayOfWeek as (typeof WEEKDAYS)[number])
      ) {
        score += 3.5;
        matchedTerms.push(meta.dayOfWeek);
      }

      if (
        asksBatch &&
        meta.strategy === 'timetable' &&
        meta.sectionTitle.toLowerCase().includes('lab batch')
      ) {
        score += 3.0;
        matchedTerms.push('lab batch');
      }

      if (meta.eventName && lowerQuery.includes(meta.eventName.toLowerCase())) {
        score += 4.0;
        matchedTerms.push(meta.eventName.toLowerCase());
      }

      if (asksPending && meta.hasPendingConfirmation) {
        score += 2.5;
        matchedTerms.push('pending confirmation');
      }

      if (score > 0) {
        scored.push({
          chunk,
          score,
          matchedTerms: Array.from(new Set(matchedTerms)),
        });
      }
    }

    scored.sort((a, b) => {
      if (b.score !== a.score) {
        return b.score - a.score;
      }
      return a.chunk.chunkId.localeCompare(b.chunk.chunkId);
    });

    return scored.slice(0, topK).map((entry, idx) => ({
      chunk: entry.chunk,
      score: entry.score,
      rank: idx + 1,
      strategy: 'structured',
      matchedTerms: entry.matchedTerms,
    }));
  }
}
