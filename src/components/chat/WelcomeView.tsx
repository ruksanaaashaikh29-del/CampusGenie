import { ArrowUpRight } from 'lucide-react';

interface WelcomeViewProps {
  displayName: string;
  onSelectPrompt: (prompt: string) => void;
  disabled: boolean;
}

const SUGGESTED_QUESTIONS = [
  'What is the minimum attendance rule (EXAM-ATT-001)?',
  'When are the BCA Semester 1 classes scheduled?',
  'Which holidays are listed for 2026–2027?',
  'What subjects are in the Computer Science syllabus?',
];

export function WelcomeView({
  displayName,
  onSelectPrompt,
  disabled,
}: WelcomeViewProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
      <div className="text-center">
        <p className="text-xs font-medium text-[var(--color-ink-subtle)]">
          Northstar Institute of Technology
          <span aria-hidden="true"> · </span>
          Fictional demo records
        </p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl">
          How can I help, {displayName}?
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-[var(--color-ink-muted)] sm:text-base">
          Ask about attendance rules, exam guidelines, syllabi, timetables, and
          declared holidays. Every answer is grounded in approved campus
          documents.
        </p>
      </div>

      <div className="mt-9 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SUGGESTED_QUESTIONS.map((question) => (
          <button
            key={question}
            type="button"
            disabled={disabled}
            onClick={() => onSelectPrompt(question)}
            className="group flex min-h-[60px] items-start justify-between gap-3 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-4 text-left text-sm leading-snug text-[var(--color-ink)] transition-colors hover:border-[var(--color-accent)] hover:bg-[var(--color-accent-soft)]/50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{question}</span>
            <ArrowUpRight
              className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-ink-subtle)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[var(--color-accent)]"
              aria-hidden="true"
            />
          </button>
        ))}
      </div>
    </div>
  );
}
