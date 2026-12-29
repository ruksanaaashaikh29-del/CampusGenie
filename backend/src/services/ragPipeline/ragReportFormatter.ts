import type { RagPipelineResult } from './ragPipelineTypes.js';

function pad(value: string, width: number): string {
  return value.length >= width
    ? value.slice(0, width)
    : `${value}${' '.repeat(width - value.length)}`;
}

/**
 * Formats pipeline output matching the SKILL_RAG (rag-pipeline v0.1.0)
 * standard report template.
 */
export function formatRagPipelineReport(
  result: Omit<RagPipelineResult, 'formattedReport'>,
): string {
  const {
    action,
    corpus,
    corpusStats,
    strategyUsed,
    chunkSizeUsed,
    overlapTokensUsed,
    designRecommendation,
    chunkAnalysis,
    evaluation,
    nextSteps,
  } = result;

  const storageInfo = chunkAnalysis
    ? chunkAnalysis.costAndStorage
    : designRecommendation.costAndStorage;

  const lines: string[] = [
    `RAG Pipeline | ${action} | ${corpus}`,
    '────────────────────────────────',
    `Corpus: ${corpusStats.documentCount} documents | ${corpusStats.totalTokens.toLocaleString()} tokens`,
    `Chunk strategy: ${strategyUsed} | Size: ${chunkSizeUsed} | Overlap: ${overlapTokensUsed}`,
    '',
    'Design Recommendations:',
    `- Chunking: ${designRecommendation.recommendedStrategy} with ${designRecommendation.chunkingRationale}`,
    `- Embedding: ${designRecommendation.embeddingModel} (${designRecommendation.embeddingDimensions}d, $${designRecommendation.embeddingPricingPerMillionUsd.toFixed(2)}/1M tokens est. · ~$${storageInfo.estimatedEmbeddingCostUsd.toFixed(6)} total)`,
    `- Retrieval: top-${designRecommendation.recommendedTopK} with ${designRecommendation.rerankerRecommendation}`,
    `- Storage: ~${storageInfo.formattedTotalStorage} for ${storageInfo.chunkCountUsed} chunks (float32 vectors + metadata)`,
  ];

  if (chunkAnalysis) {
    const bq = chunkAnalysis.boundaryQuality;
    const mp = chunkAnalysis.metadataPreservation;
    lines.push(
      '',
      'Chunking & Quality Audit:',
      `- Chunks: ${chunkAnalysis.totalChunks} total | avg ${chunkAnalysis.avgChunkTokens} tokens (min ${chunkAnalysis.minChunkTokens}, max ${chunkAnalysis.maxChunkTokens})`,
      `- Boundary quality: ${bq.qualityScore}% natural (${bq.naturalBoundaryCount} natural, ${bq.midParagraphBoundaryCount} mid-paragraph, ${bq.midSentenceBoundaryCount} mid-sentence) [${bq.qualityLabel}]`,
      `- Metadata preservation: source ${Math.round(mp.sourceDocumentRate * 100)}% | heading ${Math.round(mp.sectionHeadingRate * 100)}% | page ${mp.pageNumberApplicable ? `${Math.round(mp.pageNumberRate * 100)}%` : 'n/a'} | timestamp ${Math.round(mp.timestampRate * 100)}%`,
    );
  }

  if (evaluation) {
    const k = evaluation.topK;
    lines.push(
      '',
      'Evaluation:',
      `| ${pad('Query', 48)} | Precision@${k} | Recall@${k} | Relevance |`,
      `|${'-'.repeat(50)}|-------------|----------|-----------|`,
    );

    for (const c of evaluation.cases) {
      const shortQ =
        c.query.length > 48 ? `${c.query.slice(0, 45)}...` : c.query;
      lines.push(
        `| ${pad(shortQ, 48)} | ${pad(c.precisionAtK.toFixed(2), 11)} | ${pad(c.recallAtK.toFixed(2), 8)} | ${pad(c.relevance, 9)} |`,
      );
    }

    lines.push(
      `- Summary: Hit@${k} ${Math.round(evaluation.hitRateAtK * 100)}% | Mean P@${k} ${evaluation.meanPrecisionAtK.toFixed(2)} | Mean R@${k} ${evaluation.meanRecallAtK.toFixed(2)} | MRR ${evaluation.meanReciprocalRank.toFixed(2)} | Forbidden violations: ${evaluation.forbiddenViolations}`,
    );

    if (evaluation.baselineComparison) {
      const bc = evaluation.baselineComparison;
      const fmtDelta = (n: number) => `${n >= 0 ? '+' : ''}${n.toFixed(2)}`;
      lines.push(
        `- Baseline (${bc.baselineLabel}): ΔP ${fmtDelta(bc.deltaPrecisionAtK)} | ΔR ${fmtDelta(bc.deltaRecallAtK)} | ΔMRR ${fmtDelta(bc.deltaMrr)} [${bc.verdict}]`,
      );
    }
  }

  lines.push(
    '',
    `Action: ${nextSteps.length > 0 ? nextSteps.join(' ') : 'No further action needed'}`,
  );

  return lines.join('\n');
}
