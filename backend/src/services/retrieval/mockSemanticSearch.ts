import type {
  IndexedChunk,
  ScoredChunkCandidate,
} from '../../types/retrieval.js';
import type { SemanticSearchProvider } from './interfaces.js';
import { buildCharNGrams, tokenize } from './tokenizer.js';

/**
 * Small curated campus-domain synonym map used strictly to approximate
 * paraphrased English queries during Stage 03 local mock retrieval.
 * This is NOT a vector embedding model and NOT a substitute for Gemini
 * embeddings + Supabase pgvector in Stages 05/08.
 */
const CAMPUS_SYNONYM_GROUPS: ReadonlyArray<ReadonlyArray<string>> = [
  ['attendance', 'present', 'absent', 'detained', 'condonation', 'percentage'],
  ['borrow', 'loan', 'checkout', 'books', 'library', 'reading'],
  ['hours', 'timing', 'timings', 'open', 'close', 'schedule'],
  ['timetable', 'classes', 'lecture', 'period', 'lab', 'batch', 'slot'],
  ['holiday', 'vacation', 'closed', 'festival', 'break'],
  ['exam', 'examination', 'test', 'assessment', 'ia', 'hall', 'ticket'],
  ['retest', 'missed', 'makeup', 'absent'],
  ['revaluation', 'photocopy', 'recheck', 'script', 'result'],
  ['syllabus', 'topics', 'units', 'subjects', 'courses', 'credits', 'textbook'],
  ['event', 'fest', 'showcase', 'competition', 'registration', 'venue'],
  ['commencement', 'start', 'begin', 'semester', 'term', 'calendar'],
  ['contact', 'help', 'desk', 'office', 'support', 'welfare'],
  ['dbms', 'database', 'sql', 'normalization', 'acid', 'er'],
  ['dsa', 'structures', 'algorithms', 'linked', 'stack', 'queue', 'trees'],
];

function expandTokensWithSynonyms(tokens: ReadonlyArray<string>): Set<string> {
  const expanded = new Set<string>(tokens);
  for (const token of tokens) {
    for (const group of CAMPUS_SYNONYM_GROUPS) {
      if (group.includes(token)) {
        for (const synonym of group) {
          expanded.add(synonym);
        }
      }
    }
  }
  return expanded;
}

/**
 * Local mock semantic-similarity provider using Jaccard overlap over
 * synonym-expanded tokens + character trigram cosine/Dice similarity.
 *
 * Clearly marked isMockSemanticSearch = true so it is never misrepresented
 * as real embedding-based vector retrieval.
 */
export class MockSemanticSearchProvider implements SemanticSearchProvider {
  public readonly name = 'mock-local-semantic-ngram-synonym';
  public readonly isMockSemanticSearch = true;

  public async search(
    query: string,
    candidates: ReadonlyArray<IndexedChunk>,
    topK: number,
  ): Promise<ScoredChunkCandidate[]> {
    if (candidates.length === 0 || topK <= 0) {
      return [];
    }

    const baseQueryTokens = tokenize(query, true);
    if (baseQueryTokens.length === 0) {
      return [];
    }

    const expandedQueryTerms = expandTokensWithSynonyms(baseQueryTokens);
    const queryGrams = buildCharNGrams(baseQueryTokens.join(' '), 3);

    const scored: Array<{
      chunk: IndexedChunk;
      score: number;
      matchedTerms: string[];
    }> = [];

    for (const chunk of candidates) {
      const text = [
        chunk.sectionTitle,
        chunk.content,
        chunk.metadata.keywords.join(' '),
      ].join(' ');
      const docTokens = tokenize(text, true);
      if (docTokens.length === 0) {
        continue;
      }

      const docTokenSet = new Set(docTokens);
      const matchedTerms: string[] = [];
      let directMatches = 0;
      let synonymMatches = 0;

      for (const term of expandedQueryTerms) {
        if (docTokenSet.has(term)) {
          matchedTerms.push(term);
          if (baseQueryTokens.includes(term)) {
            directMatches += 1;
          } else {
            synonymMatches += 1;
          }
        }
      }

      const docGrams = buildCharNGrams(
        `${chunk.sectionTitle} ${chunk.content}`.slice(0, 600),
        3,
      );
      let gramOverlap = 0;
      for (const gram of queryGrams) {
        if (docGrams.has(gram)) {
          gramOverlap += 1;
        }
      }
      const gramDice =
        queryGrams.size + docGrams.size > 0
          ? (2 * gramOverlap) / (queryGrams.size + docGrams.size)
          : 0;

      const tokenCoverage =
        (directMatches + 0.55 * synonymMatches) /
        Math.max(1, baseQueryTokens.length);
      const score = tokenCoverage * 0.72 + gramDice * 0.28;

      if (score >= 0.08 && (matchedTerms.length > 0 || gramDice >= 0.14)) {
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
      strategy: 'mock_semantic',
      matchedTerms: entry.matchedTerms,
    }));
  }
}
