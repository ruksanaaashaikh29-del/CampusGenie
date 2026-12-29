import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, ImageUp, Mic } from 'lucide-react';
import type {
  DepartmentFilterOption,
  SupportedLanguage,
} from '../../types/api';

interface ChatComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (message: string) => void;
  isLoading: boolean;
  departmentFilter: DepartmentFilterOption;
  language: SupportedLanguage;
  onChangeLanguage: (lang: SupportedLanguage) => void;
  onOpenVoice: () => void;
  onOpenNotice: () => void;
  enterToSend?: boolean;
  maxLength?: number;
}

const DEFAULT_MAX_LENGTH = 4000;

export function ChatComposer({
  value,
  onChange,
  onSubmit,
  isLoading,
  departmentFilter,
  language,
  onChangeLanguage,
  onOpenVoice,
  onOpenNotice,
  enterToSend = true,
  maxLength = DEFAULT_MAX_LENGTH,
}: ChatComposerProps) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [value]);

  const trimmed = value.trim();
  const canSend =
    trimmed.length > 0 && trimmed.length <= maxLength && !isLoading;

  const triggerSend = () => {
    if (!canSend) return;
    onSubmit(trimmed);
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    triggerSend();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (enterToSend && event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      triggerSend();
    }
  };

  return (
    <div className="shrink-0 border-t border-[var(--color-hairline)] bg-[var(--color-canvas)] px-4 pb-4 pt-3 sm:px-6">
      <form
        onSubmit={handleFormSubmit}
        className="mx-auto w-full max-w-3xl rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-2 transition-colors focus-within:border-[var(--color-accent)]"
      >
        <label htmlFor="chat-composer-input" className="sr-only">
          Ask a campus question
        </label>
        <textarea
          ref={textareaRef}
          id="chat-composer-input"
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          maxLength={maxLength}
          placeholder="Ask about attendance, exams, syllabi, timetables, or holidays..."
          className="block max-h-[180px] min-h-[44px] w-full resize-none bg-transparent px-2.5 py-2.5 text-[15px] leading-relaxed text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:outline-none"
        />

        <div className="mt-1 flex flex-wrap items-center justify-between gap-2 px-1 pb-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenVoice}
              disabled={isLoading}
              aria-label="Open voice input"
              title="Voice input (microphone)"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-accent)] disabled:opacity-50"
            >
              <Mic className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onOpenNotice}
              disabled={isLoading}
              aria-label="Open notice reader"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-accent)] disabled:opacity-50"
            >
              <ImageUp className="h-4 w-4" aria-hidden="true" />
            </button>

            <label htmlFor="chat-language-select" className="sr-only">
              Response language
            </label>
            <select
              id="chat-language-select"
              value={language}
              onChange={(e) =>
                onChangeLanguage(e.target.value as SupportedLanguage)
              }
              className="min-h-[34px] rounded-md border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-2 py-1 text-xs font-medium text-[var(--color-ink-muted)] focus:border-[var(--color-accent)]"
            >
              <option value="en">English</option>
              <option value="kn">ಕನ್ನಡ</option>
              <option value="hi">हिन्दी</option>
            </select>

            <span className="hidden text-xs text-[var(--color-ink-subtle)] sm:inline">
              {departmentFilter === 'All'
                ? 'All departments'
                : departmentFilter}
            </span>

            {value.length > maxLength - 400 && (
              <span className="font-mono text-xs tabular-nums text-[var(--color-ink-subtle)]">
                {value.length}/{maxLength}
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={!canSend}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--color-accent)] text-white transition-all hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 dark:disabled:bg-slate-800 dark:disabled:text-slate-500"
          >
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </form>

      <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-[var(--color-ink-subtle)]">
        Answers use fictional Northstar demo records. Verify official dates and
        policies with your college department.
      </p>
    </div>
  );
}
