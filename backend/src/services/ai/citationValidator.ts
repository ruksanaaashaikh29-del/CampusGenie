import type { CitationValidationResult } from '../../types/ai.js';
import type { RetrievalResultItem } from '../../types/retrieval.js';

const BRACKET_CITATION_PATTERN =
  /\[((?:NIT|CG)-[A-Z0-9-]+)(?:,\s*([^\]]+))?\]/g;
const SOURCE_SECTION_CITATION_PATTERN =
  /\[Source:\s*([^,\]]+)(?:,\s*Section:\s*([^\]]+))?\]/gi;

/**
 * Validates model-generated citations strictly against the retrieved, approved
 * evidence chunks accepted for this turn.
 *
 * Supports both:
 * - Campus document labels: `[NIT-EXAM-RULES-2026-01, EXAM-ATT-001]`
 * - Skill_KB private document labels: `[Source: document_name, Section: heading]`
 *
 * Guarantees:
 * - Fabricated citations referencing unretrieved documents are stripped.
 * - Returned SourceReference metadata always originates from backend retrieval
 *   results, never from untrusted model strings.
 */
export function validateAndGroundCitations(
  rawAnswer: string,
  acceptedEvidence: ReadonlyArray<RetrievalResultItem>,
): CitationValidationResult {
  const byDocId = new Map<string, RetrievalResultItem[]>();
  const byDocName = new Map<string, RetrievalResultItem[]>();

  for (const item of acceptedEvidence) {
    const existingById = byDocId.get(item.documentId) ?? [];
    existingById.push(item);
    byDocId.set(item.documentId, existingById);

    const normalizedName = item.sourceReference.documentTitle
      .trim()
      .toLowerCase();
    if (normalizedName) {
      const existingByName = byDocName.get(normalizedName) ?? [];
      existingByName.push(item);
      byDocName.set(normalizedName, existingByName);
    }

    const altTitle = item.documentTitle.trim().toLowerCase();
    if (altTitle && altTitle !== normalizedName) {
      const existingAlt = byDocName.get(altTitle) ?? [];
      existingAlt.push(item);
      byDocName.set(altTitle, existingAlt);
    }
  }

  const removedFabricatedCitations: string[] = [];
  const matchedByChunkId = new Map<
    string,
    {
      citationLabel: string;
      sourceReference: RetrievalResultItem['sourceReference'];
    }
  >();

  let sanitizedAnswer = rawAnswer.replace(
    BRACKET_CITATION_PATTERN,
    (fullMatch, docId: string) => {
      const normalizedDocId = docId.trim().toUpperCase();
      const candidates = byDocId.get(normalizedDocId);
      if (!candidates || candidates.length === 0) {
        removedFabricatedCitations.push(fullMatch);
        return '';
      }

      const lowerMatch = fullMatch.toLowerCase();
      const best =
        candidates.find((item) => {
          const citLower = item.citationLabel.toLowerCase();
          return (
            citLower === lowerMatch ||
            (item.sectionTitle &&
              lowerMatch.includes(item.sectionTitle.toLowerCase()))
          );
        }) ?? candidates[0];

      matchedByChunkId.set(best.chunkId, {
        citationLabel: best.citationLabel,
        sourceReference: best.sourceReference,
      });

      return fullMatch;
    },
  );

  sanitizedAnswer = sanitizedAnswer
    .replace(
      SOURCE_SECTION_CITATION_PATTERN,
      (fullMatch, rawName: string, rawSection?: string) => {
        const normalizedName = rawName.trim().toLowerCase();
        const candidates = byDocName.get(normalizedName);
        if (!candidates || candidates.length === 0) {
          removedFabricatedCitations.push(fullMatch);
          return '';
        }

        const sectionLower = (rawSection ?? '').trim().toLowerCase();
        const best =
          (sectionLower
            ? candidates.find((item) =>
                item.sectionTitle.toLowerCase().includes(sectionLower),
              )
            : undefined) ?? candidates[0];

        matchedByChunkId.set(best.chunkId, {
          citationLabel: best.citationLabel,
          sourceReference: best.sourceReference,
        });

        return fullMatch;
      },
    )
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\s+\./g, '.')
    .trim();

  const verifiedCitations = Array.from(matchedByChunkId.values());

  return {
    sanitizedAnswer,
    verifiedCitations,
    removedFabricatedCitations: Array.from(new Set(removedFabricatedCitations)),
    hasValidCitation: verifiedCitations.length > 0,
  };
}
