import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type { SessionFeedbackVote, UiChatMessage } from '../../types/api';
import { CitationPanel } from './CitationPanel';
import { SafeFormattedText } from './SafeFormattedText';

interface ChatMessageListProps {
  messages: UiChatMessage[];
  isLoading: boolean;
  feedbackVotes: Record<string, SessionFeedbackVote | undefined>;
  onVoteFeedback: (messageId: string, vote: SessionFeedbackVote) => void;
}

function getStatusNote(
  status: UiChatMessage['status'],
): { label: string; detail: string } | null {
  switch (status) {
    case 'refused_guardrail':
      return {
        label: 'Outside campus scope',
        detail:
          'Ask CampusGenie answers questions strictly about Northstar campus policies, academics, and student services.',
      };
    case 'insufficient_evidence':
      return {
        label: 'Not found in demo records',
        detail:
          'Please confirm this detail directly with the relevant college department.',
      };
    case 'urgent_safety':
      return {
        label: 'Safety notice',
        detail:
          'For urgent safety or medical emergencies, contact campus security or local emergency services directly.',
      };
    case 'clarification_needed':
      return {
        label: 'Clarification needed',
        detail:
          'Try including a department, semester, or rule code for a more specific lookup.',
      };
    default:
      return null;
  }
}

export function ChatMessageList({
  messages,
  isLoading,
  feedbackVotes,
  onVoteFeedback,
}: ChatMessageListProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, isLoading]);

  const handleCopy = async (messageId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === messageId ? null : prev));
      }, 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  };

  return (
    <div
      role="log"
      aria-live="polite"
      aria-label="Conversation messages"
      className="mx-auto w-full max-w-3xl flex-1 space-y-6 px-4 py-6 sm:px-6 sm:py-8"
    >
      {messages.map((message) => {
        if (message.role === 'user') {
          return (
            <div key={message.id} className="flex justify-end">
              <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-[var(--color-accent-soft)] px-4 py-3 text-[15px] leading-relaxed text-[var(--color-ink)] sm:max-w-[75%]">
                <p className="whitespace-pre-wrap break-words">
                  {message.content}
                </p>
              </div>
            </div>
          );
        }

        const statusNote = getStatusNote(message.status);
        const currentVote = feedbackVotes[message.id];

        return (
          <article key={message.id} className="space-y-2">
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5 sm:p-6">
              {statusNote && (
                <div className="mb-3 flex items-start gap-2 rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 py-2 text-xs text-[var(--color-ink-muted)]">
                  <Info
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--color-accent)]"
                    aria-hidden="true"
                  />
                  <span>
                    <strong className="font-semibold text-[var(--color-ink)]">
                      {statusNote.label}
                    </strong>
                    {' — '}
                    {statusNote.detail}
                  </span>
                </div>
              )}

              <SafeFormattedText text={message.content} />

              {message.hasPendingConfirmation && (
                <div
                  role="note"
                  className="mt-4 flex items-start gap-2.5 rounded-lg border border-[var(--color-warn-border)] bg-[var(--color-warn-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-warn-text)]"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">Pending confirmation</p>
                    <p className="mt-0.5">
                      One or more details referenced above are marked pending
                      official confirmation in Northstar demo records.
                    </p>
                    {message.pendingItems.length > 0 && (
                      <ul className="mt-1.5 list-disc space-y-0.5 pl-4">
                        {message.pendingItems.slice(0, 4).map((item, idx) => (
                          <li key={`${message.id}-pending-${idx}`}>{item}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              <CitationPanel
                citations={message.citations}
                removedCount={message.removedFabricatedCitations.length}
              />

              {message.hasConflictingSources && (
                <p className="mt-3 text-xs leading-relaxed text-[var(--color-warn-text)]">
                  Note: Retrieved sources contain differing figures or details.
                  Both perspectives are cited above for transparency.
                </p>
              )}

              {message.confidence && (
                <div className="mt-3 border-t border-[var(--color-hairline)] pt-2.5 text-xs text-[var(--color-ink-muted)]">
                  <span className="font-semibold capitalize text-[var(--color-ink)]">
                    Confidence: {message.confidence.level}
                  </span>
                  <span aria-hidden="true"> — </span>
                  <span>{message.confidence.explanation}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[var(--color-ink-subtle)]">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleCopy(message.id, message.content)}
                  aria-label="Copy response"
                  className="flex min-h-[32px] items-center gap-1.5 whitespace-nowrap rounded-md px-2 py-1 transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
                >
                  {copiedId === message.id ? (
                    <>
                      <Check
                        className="h-3.5 w-3.5 text-[var(--color-accent)]"
                        aria-hidden="true"
                      />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => onVoteFeedback(message.id, 'up')}
                  aria-label="Mark answer helpful"
                  aria-pressed={currentVote === 'up'}
                  className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                    currentVote === 'up'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                      : 'hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => onVoteFeedback(message.id, 'down')}
                  aria-label="Mark answer not helpful"
                  aria-pressed={currentVote === 'down'}
                  className={`flex h-8 w-8 items-center justify-center rounded-md transition-colors ${
                    currentVote === 'down'
                      ? 'bg-[var(--color-danger-bg)] text-[var(--color-danger-text)]'
                      : 'hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                </button>

                {currentVote && (
                  <span className="ml-1 text-[11px] text-[var(--color-ink-subtle)]">
                    Noted for this view
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2 text-[11px] text-[var(--color-ink-subtle)]">
                {message.rolledOver && (
                  <span>
                    Context condensed
                    {message.summaryVersion
                      ? ` (v${message.summaryVersion})`
                      : ''}
                  </span>
                )}
                {message.isMockRetrieval && <span>Demo knowledge base</span>}
              </div>
            </div>
          </article>
        );
      })}

      {isLoading && (
        <div
          aria-live="polite"
          className="flex items-center gap-3 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] px-5 py-4 text-sm text-[var(--color-ink-muted)]"
        >
          <span
            aria-hidden="true"
            className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-[var(--color-hairline)] border-t-[var(--color-accent)]"
          />
          <span>Searching campus records and drafting response...</span>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
