import type {
  IndexedChunk,
  ScoredChunkCandidate,
} from '../../types/retrieval.js';
import type { KeywordSearchProvider } from './interfaces.js';
import { extractExactIdentifiers, tokenize } from './tokenizer.js';

const BM25_K1 = 1.2;
const BM25_B = 0.75;

/**
 * Local BM25-inspired keyword search provider simulating PostgreSQL Full-Text
 * Search until Stage 08 database integration.
 */
export class MockKeywordSearchProvider implements KeywordSearchProvider {
  public readonly name = 'mock-local-bm25-keyword';

  public async search(
    query: string,
    candidates: ReadonlyArray<IndexedChunk>,
    topK: number,
  ): Promise<ScoredChunkCandidate[]> {
    if (candidates.length === 0 || topK <= 0) {
      return [];
    }

    const queryTokens = tokenize(query, true);
    const queryIdentifiers = extractExactIdentifiers(query);
    if (queryTokens.length === 0 && queryIdentifiers.length === 0) {
      return [];
    }

    const docs = candidates.map((chunk) => {
      const combined = [
        chunk.sectionTitle,
        chunk.content,
        chunk.metadata.keywords.join(' '),
        chunk.metadata.documentTitle,
        chunk.metadata.subjectCodes.join(' '),
        chunk.metadata.ruleId ?? '',
      ].join(' ');
      const tokens = tokenize(combined, true);
      const tf = new Map<string, number>();
      for (const token of tokens) {
        tf.set(token, (tf.get(token) ?? 0) + 1);
      }
      const identifiers = new Set(extractExactIdentifiers(combined));
      return { chunk, tokens, length: tokens.length || 1, tf, identifiers };
    });

    const avgDocLength =
      docs.reduce((sum, doc) => sum + doc.length, 0) / docs.length;
    const totalDocs = docs.length;
    const uniqueQueryTerms = Array.from(new Set(queryTokens));

    const df = new Map<string, number>();
    for (const term of uniqueQueryTerms) {
      let count = 0;
      for (const doc of docs) {
        if (doc.tf.has(term)) {
          count += 1;
        }
      }
      df.set(term, count);
    }

    const scored: Array<{
      chunk: IndexedChunk;
      score: number;
      matchedTerms: string[];
    }> = [];

    for (const doc of docs) {
      let score = 0;
      const matchedTerms: string[] = [];

      for (const term of uniqueQueryTerms) {
        const freq = doc.tf.get(term) ?? 0;
        if (freq === 0) {
          continue;
        }
        const docFreq = df.get(term) ?? 0;
        const idf = Math.log(1 + (totalDocs - docFreq + 0.5) / (docFreq + 0.5));
        const numerator = freq * (BM25_K1 + 1);
        const denominator =
          freq + BM25_K1 * (1 - BM25_B + BM25_B * (doc.length / avgDocLength));
        score += idf * (numerator / denominator);
        matchedTerms.push(term);

        // Mild boost when a query term appears directly in the section heading.
        if (doc.chunk.sectionTitle.toLowerCase().includes(term)) {
          score += 0.6;
        }
      }

      for (const id of queryIdentifiers) {
        if (doc.identifiers.has(id)) {
          score += 4.0;
          matchedTerms.push(id);
        }
      }

      if (score > 0) {
        scored.push({
          chunk: doc.chunk,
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
      strategy: 'keyword',
      matchedTerms: entry.matchedTerms,
    }));
  }
}
