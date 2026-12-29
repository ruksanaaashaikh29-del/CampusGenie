import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Layers,
  Play,
  SlidersHorizontal,
} from 'lucide-react';
import {
  ApiClientError,
  runRagChunkAnalysis,
  runRagDesign,
  runRagPipelineEvaluation,
} from '../../services/apiClient';
import type {
  RagChunkStrategy,
  RagCorpusTarget,
  RagPipelineAction,
  RagPipelineResult,
} from '../../types/api';

interface RagPipelinePanelProps {
  sessionToken: string;
  onAuthExpired: () => void;
}

const STRATEGIES: ReadonlyArray<{ value: RagChunkStrategy; label: string }> = [
  { value: 'document_aware', label: 'Document-aware' },
  { value: 'recursive', label: 'Recursive' },
  { value: 'semantic', label: 'Semantic (topic-shift)' },
  { value: 'fixed', label: 'Fixed window' },
];

const ACTIONS: ReadonlyArray<{ value: RagPipelineAction; label: string }> = [
  { value: 'design', label: 'Design' },
  { value: 'chunk', label: 'Chunk audit' },
  { value: 'evaluate', label: 'Evaluate' },
];

function formatPct(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

function formatDelta(val: number): string {
  const sign = val >= 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}`;
}

function relevanceTextClass(tier: 'HIGH' | 'MEDIUM' | 'LOW'): string {
  if (tier === 'HIGH') return 'text-[var(--color-accent)] font-semibold';
  if (tier === 'MEDIUM') return 'text-[var(--color-warn-text)] font-semibold';
  return 'text-[var(--color-danger-text)] font-semibold';
}

export function RagPipelinePanel({
  sessionToken,
  onAuthExpired,
}: RagPipelinePanelProps) {
  const [corpus, setCorpus] = useState<RagCorpusTarget>('campus');
  const [action, setAction] = useState<RagPipelineAction>('design');
  const [strategy, setStrategy] = useState<RagChunkStrategy>('document_aware');
  const [chunkSize, setChunkSize] = useState<number>(512);
  const [topK, setTopK] = useState<number>(5);
  const [compareBaseline, setCompareBaseline] = useState<boolean>(true);
  const [embeddingModel, setEmbeddingModel] = useState<
    'gemini-embedding-2' | 'text-embedding-3-small'
  >('gemini-embedding-2');

  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<RagPipelineResult | null>(null);
  const [copied, setCopied] = useState(false);

  const handleRun = async () => {
    setError(null);
    setIsRunning(true);
    setCopied(false);

    try {
      const response =
        action === 'design'
          ? await runRagDesign(sessionToken, {
              corpus,
              strategy,
              chunkSize,
              embeddingModel,
              embeddingDimensions:
                embeddingModel === 'gemini-embedding-2' ? 768 : 1536,
            })
          : action === 'chunk'
            ? await runRagChunkAnalysis(sessionToken, {
                corpus,
                strategy,
                chunkSize,
                embeddingModel,
                embeddingDimensions:
                  embeddingModel === 'gemini-embedding-2' ? 768 : 1536,
              })
            : await runRagPipelineEvaluation(sessionToken, {
                corpus,
                topK,
                compareWithBaseline: compareBaseline,
                baselineTopK: 3,
              });

      setResult(response.pipeline);
    } catch (err: unknown) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        onAuthExpired();
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to run RAG pipeline analysis.',
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleCopyReport = async () => {
    if (!result?.formattedReport) return;
    try {
      await navigator.clipboard.writeText(result.formattedReport);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError(
        'Clipboard access was unavailable. Select the report text manually.',
      );
    }
  };

  return (
    <div className="mt-6 space-y-6">
      {/* Controls */}
      <section className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <SlidersHorizontal
              className="h-4 w-4 text-[var(--color-accent)]"
              aria-hidden="true"
            />
            <h2 className="font-display text-base font-semibold text-[var(--color-ink)]">
              RAG Pipeline Studio
            </h2>
          </div>

          <div
            className="flex flex-wrap items-center gap-1 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-1"
            role="group"
            aria-label="Pipeline action"
          >
            {ACTIONS.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setAction(item.value)}
                aria-pressed={action === item.value}
                className={`min-h-[32px] whitespace-nowrap rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                  action === item.value
                    ? 'bg-[var(--color-accent)] text-white'
                    : 'text-[var(--color-ink-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label
              htmlFor="rag-corpus-select"
              className="block text-xs font-medium text-[var(--color-ink)]"
            >
              Corpus
            </label>
            <select
              id="rag-corpus-select"
              value={corpus}
              onChange={(e) => setCorpus(e.target.value as RagCorpusTarget)}
              className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
            >
              <option value="campus">Campus demo KB (8 docs)</option>
              <option value="private">Private session KB</option>
            </select>
          </div>

          {action !== 'evaluate' ? (
            <>
              <div>
                <label
                  htmlFor="rag-strategy-select"
                  className="block text-xs font-medium text-[var(--color-ink)]"
                >
                  Chunking strategy
                </label>
                <select
                  id="rag-strategy-select"
                  value={strategy}
                  onChange={(e) =>
                    setStrategy(e.target.value as RagChunkStrategy)
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                >
                  {STRATEGIES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="rag-chunk-size-input"
                  className="block text-xs font-medium text-[var(--color-ink)]"
                >
                  Chunk size (tokens)
                </label>
                <input
                  id="rag-chunk-size-input"
                  type="number"
                  min={128}
                  max={2048}
                  step={32}
                  value={chunkSize}
                  onChange={(e) =>
                    setChunkSize(
                      Math.min(
                        2048,
                        Math.max(128, Number(e.target.value) || 512),
                      ),
                    )
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm tabular-nums text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="rag-model-select"
                  className="block text-xs font-medium text-[var(--color-ink)]"
                >
                  Embedding profile
                </label>
                <select
                  id="rag-model-select"
                  value={embeddingModel}
                  onChange={(e) =>
                    setEmbeddingModel(
                      e.target.value as
                        'gemini-embedding-2' | 'text-embedding-3-small',
                    )
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                >
                  <option value="gemini-embedding-2">
                    gemini-embedding-2 (768d)
                  </option>
                  <option value="text-embedding-3-small">
                    text-embedding-3-small (1536d)
                  </option>
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label
                  htmlFor="rag-topk-input"
                  className="block text-xs font-medium text-[var(--color-ink)]"
                >
                  Top-K results
                </label>
                <input
                  id="rag-topk-input"
                  type="number"
                  min={1}
                  max={10}
                  value={topK}
                  onChange={(e) =>
                    setTopK(
                      Math.min(10, Math.max(1, Number(e.target.value) || 5)),
                    )
                  }
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm tabular-nums text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-end pb-2 sm:col-span-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--color-ink-muted)]">
                  <input
                    type="checkbox"
                    checked={compareBaseline}
                    onChange={(e) => setCompareBaseline(e.target.checked)}
                    className="h-4 w-4 rounded border-[var(--color-hairline)] accent-[var(--color-accent)]"
                  />
                  <span>Compare against prior baseline (top-3)</span>
                </label>
              </div>
            </>
          )}
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            disabled={isRunning}
            onClick={() => void handleRun()}
            className="flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-xl bg-[var(--color-accent)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {isRunning
                ? 'Running analysis...'
                : action === 'design'
                  ? 'Run design analysis'
                  : action === 'chunk'
                    ? 'Run chunk audit'
                    : 'Run evaluation'}
            </span>
          </button>
        </div>
      </section>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{error}</span>
        </div>
      )}

      {!result && !isRunning && !error && (
        <div className="rounded-xl border border-dashed border-[var(--color-hairline)] bg-[var(--color-surface)]/60 p-8 text-center">
          <Layers
            className="mx-auto h-6 w-6 text-[var(--color-ink-subtle)]"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-medium text-[var(--color-ink)]">
            Ready to inspect your RAG pipeline
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
            Run Design to estimate storage and embedding cost, Chunk audit to
            check boundaries and metadata, or Evaluate to measure precision@k,
            recall@k, and answer relevance.
          </p>
        </div>
      )}

      {result && (
        <div className="space-y-5">
          {/* Summary KPIs */}
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4">
              <dt className="text-xs text-[var(--color-ink-subtle)]">
                Corpus size
              </dt>
              <dd className="mt-1 font-display text-lg font-bold tabular-nums text-[var(--color-ink)]">
                {result.corpusStats.documentCount} docs
              </dd>
              <p className="mt-0.5 text-xs tabular-nums text-[var(--color-ink-muted)]">
                {result.corpusStats.totalTokens.toLocaleString()} tokens
              </p>
            </div>
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4">
              <dt className="text-xs text-[var(--color-ink-subtle)]">
                Est. storage
              </dt>
              <dd className="mt-1 font-display text-lg font-bold tabular-nums text-[var(--color-ink)]">
                {
                  (
                    result.chunkAnalysis?.costAndStorage ??
                    result.designRecommendation.costAndStorage
                  ).formattedTotalStorage
                }
              </dd>
              <p className="mt-0.5 text-xs tabular-nums text-[var(--color-ink-muted)]">
                {
                  (
                    result.chunkAnalysis?.costAndStorage ??
                    result.designRecommendation.costAndStorage
                  ).chunkCountUsed
                }{' '}
                chunks
              </p>
            </div>
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4">
              <dt className="text-xs text-[var(--color-ink-subtle)]">
                Est. embedding cost
              </dt>
              <dd className="mt-1 font-display text-lg font-bold tabular-nums text-[var(--color-ink)]">
                $
                {(
                  result.chunkAnalysis?.costAndStorage ??
                  result.designRecommendation.costAndStorage
                ).estimatedEmbeddingCostUsd.toFixed(6)}
              </dd>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                {result.designRecommendation.embeddingModel}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4">
              <dt className="text-xs text-[var(--color-ink-subtle)]">
                {result.evaluation
                  ? `Hit@${result.evaluation.topK}`
                  : 'Boundary score'}
              </dt>
              <dd className="mt-1 font-display text-lg font-bold tabular-nums text-[var(--color-ink)]">
                {result.evaluation
                  ? formatPct(result.evaluation.hitRateAtK)
                  : result.chunkAnalysis
                    ? `${result.chunkAnalysis.boundaryQuality.qualityScore}%`
                    : '—'}
              </dd>
              <p className="mt-0.5 text-xs text-[var(--color-ink-muted)]">
                {result.evaluation
                  ? `MRR ${result.evaluation.meanReciprocalRank.toFixed(2)}`
                  : (result.chunkAnalysis?.boundaryQuality.qualityLabel ??
                    'Natural cuts')}
              </p>
            </div>
          </dl>

          {/* Chunk Boundary & Metadata Audit */}
          {result.chunkAnalysis && (
            <section className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5">
              <h3 className="font-display text-sm font-semibold text-[var(--color-ink)]">
                Boundary quality &amp; metadata preservation
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                <div className="space-y-1.5 text-[var(--color-ink-muted)]">
                  <p>
                    Strategy:{' '}
                    <span className="font-semibold text-[var(--color-ink)]">
                      {result.chunkAnalysis.strategy}
                    </span>{' '}
                    · avg{' '}
                    <span className="tabular-nums font-semibold text-[var(--color-ink)]">
                      {result.chunkAnalysis.avgChunkTokens}
                    </span>{' '}
                    tokens (min {result.chunkAnalysis.minChunkTokens}, max{' '}
                    {result.chunkAnalysis.maxChunkTokens})
                  </p>
                  <p className="tabular-nums">
                    Boundaries:{' '}
                    {result.chunkAnalysis.boundaryQuality.naturalBoundaryCount}{' '}
                    natural ·{' '}
                    {
                      result.chunkAnalysis.boundaryQuality
                        .midParagraphBoundaryCount
                    }{' '}
                    mid-paragraph ·{' '}
                    {
                      result.chunkAnalysis.boundaryQuality
                        .midSentenceBoundaryCount
                    }{' '}
                    mid-sentence
                  </p>
                  <p>{result.chunkAnalysis.boundaryQuality.notes}</p>
                </div>

                <div className="space-y-1.5 tabular-nums text-[var(--color-ink-muted)]">
                  <p>
                    Source document:{' '}
                    <span className="font-semibold text-[var(--color-ink)]">
                      {formatPct(
                        result.chunkAnalysis.metadataPreservation
                          .sourceDocumentRate,
                      )}
                    </span>
                  </p>
                  <p>
                    Section heading:{' '}
                    <span className="font-semibold text-[var(--color-ink)]">
                      {formatPct(
                        result.chunkAnalysis.metadataPreservation
                          .sectionHeadingRate,
                      )}
                    </span>
                  </p>
                  <p>
                    Page numbers:{' '}
                    <span className="font-semibold text-[var(--color-ink)]">
                      {result.chunkAnalysis.metadataPreservation
                        .pageNumberApplicable
                        ? formatPct(
                            result.chunkAnalysis.metadataPreservation
                              .pageNumberRate,
                          )
                        : 'N/A (non-paginated)'}
                    </span>
                  </p>
                </div>
              </div>

              {result.chunkAnalysis.sampleChunks.length > 0 && (
                <div className="mt-4 border-t border-[var(--color-hairline)] pt-4">
                  <p className="mb-2 text-xs font-medium text-[var(--color-ink)]">
                    Sample chunks (reviewing first{' '}
                    {result.chunkAnalysis.sampleChunks.length})
                  </p>
                  <ul className="space-y-2">
                    {result.chunkAnalysis.sampleChunks.map((sample) => (
                      <li
                        key={sample.chunkId}
                        className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[var(--color-ink-subtle)]">
                          <span className="font-medium text-[var(--color-ink)]">
                            {sample.documentName} · {sample.sectionTitle}
                          </span>
                          <span className="tabular-nums">
                            {sample.estimatedTokens} tok ·{' '}
                            {sample.boundaryEndType.replace('_', '-')}
                          </span>
                        </div>
                        <p className="mt-1.5 line-clamp-2 text-[var(--color-ink-muted)]">
                          {sample.preview}
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          )}

          {/* Evaluation Table */}
          {result.evaluation && (
            <section className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-sm font-semibold text-[var(--color-ink)]">
                  Evaluation results (top-{result.evaluation.topK})
                </h3>
                {result.evaluation.baselineComparison && (
                  <p className="text-xs tabular-nums text-[var(--color-ink-muted)]">
                    vs {result.evaluation.baselineComparison.baselineLabel}: ΔP{' '}
                    {formatDelta(
                      result.evaluation.baselineComparison.deltaPrecisionAtK,
                    )}{' '}
                    · ΔR{' '}
                    {formatDelta(
                      result.evaluation.baselineComparison.deltaRecallAtK,
                    )}{' '}
                    · ΔMRR{' '}
                    {formatDelta(result.evaluation.baselineComparison.deltaMrr)}{' '}
                    ({result.evaluation.baselineComparison.verdict})
                  </p>
                )}
              </div>

              {result.evaluation.cases.length === 0 ? (
                <p className="mt-3 text-xs text-[var(--color-ink-muted)]">
                  No evaluation queries available for this corpus yet. Upload a
                  document in the Documents tab first.
                </p>
              ) : (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[var(--color-hairline)] text-[var(--color-ink-subtle)]">
                        <th className="py-2 pr-3 font-medium">Query</th>
                        <th className="px-3 py-2 font-medium tabular-nums">
                          Precision@{result.evaluation.topK}
                        </th>
                        <th className="px-3 py-2 font-medium tabular-nums">
                          Recall@{result.evaluation.topK}
                        </th>
                        <th className="py-2 pl-3 font-medium">Relevance</th>
                      </tr>
                    </thead>
                    <tbody>
                      {result.evaluation.cases.map((c) => (
                        <tr
                          key={c.caseId}
                          className="border-b border-[var(--color-hairline)]/60 last:border-0"
                        >
                          <td className="py-2.5 pr-3 text-[var(--color-ink)]">
                            {c.query}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-[var(--color-ink-muted)]">
                            {c.precisionAtK.toFixed(2)}
                          </td>
                          <td className="px-3 py-2.5 tabular-nums text-[var(--color-ink-muted)]">
                            {c.recallAtK.toFixed(2)}
                          </td>
                          <td
                            className={`py-2.5 pl-3 ${relevanceTextClass(c.relevance)}`}
                          >
                            {c.relevance}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* Formatted SKILL_RAG Report */}
          <section className="rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[var(--color-ink)]">
                Formatted report
              </h3>
              <button
                type="button"
                onClick={() => void handleCopyReport()}
                className="flex min-h-[32px] items-center gap-1.5 rounded-lg border border-[var(--color-hairline)] px-2.5 py-1 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{copied ? 'Copied' : 'Copy report'}</span>
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-4 font-mono text-xs leading-relaxed text-[var(--color-ink)]">
              {result.formattedReport}
            </pre>
            <p className="mt-2 text-xs text-[var(--color-ink-subtle)]">
              {result.designRecommendation.costAndStorage.pricingNote}
            </p>
          </section>
        </div>
      )}
    </div>
  );
}
