import { useState } from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';
import type { VerifiedCitation } from '../../types/api';

interface CitationPanelProps {
  citations: VerifiedCitation[];
  removedCount: number;
}

export function CitationPanel({ citations, removedCount }: CitationPanelProps) {
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  if (citations.length === 0 && removedCount === 0) {
    return null;
  }

  return (
    <div className="mt-4 border-t border-[var(--color-hairline)] pt-3">
      {citations.length > 0 && (
        <div>
          <p className="text-xs font-medium text-[var(--color-ink-subtle)]">
            Sources referenced ({citations.length})
          </p>
          <ul className="mt-2 space-y-1.5">
            {citations.map((citation, index) => {
              const ref = citation.sourceReference;
              const key = `${ref.documentId}-${ref.chunkId ?? index}`;
              const isOpen = expandedKey === key;

              return (
                <li
                  key={key}
                  className="rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)]"
                >
                  <button
                    type="button"
                    onClick={() => setExpandedKey(isOpen ? null : key)}
                    aria-expanded={isOpen}
                    className="flex min-h-[40px] w-full items-center justify-between gap-3 px-3 py-2 text-left transition-colors hover:bg-[var(--color-hover)]"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <FileText
                        className="h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]"
                        aria-hidden="true"
                      />
                      <span className="truncate text-xs font-medium text-[var(--color-ink)]">
                        {ref.documentTitle}
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] text-[var(--color-ink-subtle)]">
                      <span>{ref.documentId}</span>
                      {isOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <ChevronDown
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <dl className="grid grid-cols-1 gap-x-4 gap-y-2 border-t border-[var(--color-hairline)] px-3 py-2.5 text-xs sm:grid-cols-2">
                      <div>
                        <dt className="text-[var(--color-ink-subtle)]">
                          Document ID
                        </dt>
                        <dd className="mt-0.5 font-mono text-[var(--color-ink)]">
                          {ref.documentId}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-[var(--color-ink-subtle)]">
                          Version
                        </dt>
                        <dd className="mt-0.5 font-mono tabular-nums text-[var(--color-ink)]">
                          {ref.documentVersion}
                        </dd>
                      </div>
                      {ref.sectionTitle && (
                        <div className="sm:col-span-2">
                          <dt className="text-[var(--color-ink-subtle)]">
                            Section
                          </dt>
                          <dd className="mt-0.5 text-[var(--color-ink)]">
                            {ref.sectionTitle}
                          </dd>
                        </div>
                      )}
                      {typeof ref.pageNumber === 'number' && (
                        <div>
                          <dt className="text-[var(--color-ink-subtle)]">
                            Page
                          </dt>
                          <dd className="mt-0.5 tabular-nums text-[var(--color-ink)]">
                            {ref.pageNumber}
                          </dd>
                        </div>
                      )}
                      <div className="sm:col-span-2">
                        <p className="text-[11px] text-[var(--color-ink-subtle)]">
                          Full institutional source documents stay server-side
                          in this demo environment.
                        </p>
                      </div>
                    </dl>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {removedCount > 0 && (
        <p className="mt-2 text-xs text-[var(--color-ink-subtle)]">
          {removedCount} unverified{' '}
          {removedCount === 1 ? 'citation was' : 'citations were'} automatically
          removed because they did not match approved records.
        </p>
      )}
    </div>
  );
}
