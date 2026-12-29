const ENGLISH_STOPWORDS: ReadonlySet<string> = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'by',
  'can',
  'do',
  'does',
  'for',
  'from',
  'how',
  'i',
  'in',
  'is',
  'it',
  'many',
  'me',
  'my',
  'of',
  'on',
  'or',
  'should',
  'tell',
  'the',
  'there',
  'this',
  'to',
  'was',
  'what',
  'when',
  'where',
  'which',
  'who',
  'will',
  'with',
]);

const IDENTIFIER_PATTERN =
  /\b(?:(?:EXAM|NIT|CG)-[A-Z0-9-]+|(?:CSE|MAT|PHY|ENG|MEC|BCA|BBA)-?\d{3}|IA-[12])\b/gi;
const PERCENT_PATTERN = /\b\d{1,3}%/g;
const WORD_PATTERN = /[\p{L}\p{N}]+(?:[-'][\p{L}\p{N}]+)*/gu;

export function normalizeQueryText(input: string): string {
  return input.normalize('NFC').replace(/\s+/g, ' ').trim();
}

export function extractExactIdentifiers(text: string): string[] {
  const ids = text.match(IDENTIFIER_PATTERN) ?? [];
  const percents = text.match(PERCENT_PATTERN) ?? [];
  return Array.from(
    new Set([...ids, ...percents].map((token) => token.toLowerCase())),
  );
}

/**
 * Unicode-aware tokenizer preserving Latin, Kannada, and Devanagari words.
 */
export function tokenize(text: string, removeStopwords = true): string[] {
  const normalized = normalizeQueryText(text).toLowerCase();
  const rawTokens = normalized.match(WORD_PATTERN) ?? [];
  const tokens: string[] = [];

  for (const token of rawTokens) {
    if (removeStopwords && ENGLISH_STOPWORDS.has(token)) {
      continue;
    }
    if (token.length === 1 && !/\d/.test(token)) {
      continue;
    }
    tokens.push(token);
  }

  return tokens;
}

export function buildCharNGrams(text: string, n = 3): Set<string> {
  const cleaned = normalizeQueryText(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
  const grams = new Set<string>();
  if (cleaned.length < n) {
    if (cleaned) {
      grams.add(cleaned);
    }
    return grams;
  }
  for (let i = 0; i <= cleaned.length - n; i += 1) {
    grams.add(cleaned.slice(i, i + n));
  }
  return grams;
}
