import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp } from 'lucide-react';

interface LandingPageProps {
  draftMessage: string;
  onChangeDraft: (value: string) => void;
  onSubmitFirstMessage: (message: string) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  apiErrorMessage?: string | null;
  onRetryHealth?: () => void;
}

const STARTER_PROMPTS = [
  'What is the minimum attendance rule?',
  'Show the BCA Semester 1 timetable',
  'Which holidays are listed for 2026–2027?',
  'What subjects are in the CS syllabus?',
];

export function LandingPage({
  draftMessage,
  onChangeDraft,
  onSubmitFirstMessage,
  onOpenAuth,
  apiErrorMessage,
  onRetryHealth,
}: LandingPageProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [draftMessage]);

  const trimmed = draftMessage.trim();

  const triggerSend = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    onSubmitFirstMessage(clean);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    triggerSend(draftMessage);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      triggerSend(draftMessage);
    }
  };

  return (
    <div className="cg-ambient-canvas flex min-h-full w-full flex-col">
      {/* Subtle drifting light-mode mist layers */}
      <div aria-hidden="true" className="cg-ambient-orb cg-ambient-orb-1" />
      <div aria-hidden="true" className="cg-ambient-orb cg-ambient-orb-2" />
      <div aria-hidden="true" className="cg-ambient-orb cg-ambient-orb-3" />

      <header className="relative z-10 flex h-16 shrink-0 items-center justify-between gap-6 px-5 sm:px-8">
        <span className="font-display text-lg font-bold tracking-tight whitespace-nowrap text-[var(--color-ink)]">
          CampusGenie
        </span>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenAuth('login')}
            className="min-h-[40px] whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
          >
            Log in
          </button>
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="min-h-[40px] whitespace-nowrap rounded-lg bg-[var(--color-ink)] px-4 py-2 text-sm font-medium text-white transition-opacity hover:opacity-90 dark:bg-[var(--color-accent)] dark:text-slate-950"
          >
            Sign up
          </button>
        </div>
      </header>

      <main
        id="main-content"
        className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-5 pb-12 pt-6 sm:px-6"
      >
        <div className="w-full text-center">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
            What can I help you find?
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-[15px] leading-relaxed text-[var(--color-ink-muted)]">
            Ask CampusGenie about attendance rules, exam guidelines, syllabi,
            timetables, events, and holidays at Northstar Institute of
            Technology.
          </p>
        </div>

        {apiErrorMessage && (
          <div
            role="alert"
            className="mt-6 flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-2.5 text-sm text-[var(--color-danger-text)]"
          >
            <span>{apiErrorMessage}</span>
            {onRetryHealth && (
              <button
                type="button"
                onClick={onRetryHealth}
                className="shrink-0 whitespace-nowrap rounded-md border border-[var(--color-danger-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-medium text-[var(--color-danger-text)] hover:opacity-90"
              >
                Retry
              </button>
            )}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="mt-8 w-full rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)]/95 p-3 shadow-[0_8px_30px_rgba(15,23,42,0.05)] backdrop-blur-sm transition-colors focus-within:border-[var(--color-accent)] dark:shadow-[0_8px_30px_rgba(0,0,0,0.28)]"
        >
          <label htmlFor="landing-prompt-input" className="sr-only">
            Ask CampusGenie a question
          </label>
          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              id="landing-prompt-input"
              rows={1}
              value={draftMessage}
              onChange={(e) => onChangeDraft(e.target.value)}
              onKeyDown={handleKeyDown}
              maxLength={4000}
              placeholder="Ask about attendance, exams, BCA timetable, or holidays..."
              className="block max-h-[160px] min-h-[48px] w-full resize-none bg-transparent px-2.5 py-2.5 text-[15px] leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!trimmed}
              aria-label="Send message"
              className="mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent)] text-white transition-all hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
            >
              <ArrowUp className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </form>

        <div className="mt-5 flex w-full flex-wrap justify-center gap-2">
          {STARTER_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => triggerSend(prompt)}
              className="min-h-[38px] whitespace-nowrap rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)]/80 px-3.5 py-1.5 text-xs font-medium text-[var(--color-ink-muted)] transition-colors hover:border-[var(--color-accent)] hover:text-[var(--color-ink)]"
            >
              {prompt}
            </button>
          ))}
        </div>
      </main>

      <footer className="relative z-10 shrink-0 px-5 pb-5 text-center text-xs text-[var(--color-ink-subtle)]">
        Northstar Institute of Technology (Demo)
        <span aria-hidden="true"> · </span>
        Answers come from approved fictional campus records
      </footer>
    </div>
  );
}
