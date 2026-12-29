import { useEffect } from 'react';
import { X } from 'lucide-react';

interface HelpPrivacyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HelpPrivacyModal({ isOpen, onClose }: HelpPrivacyModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-privacy-title"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-6 shadow-lg">
        <div className="flex items-start justify-between gap-4">
          <h2
            id="help-privacy-title"
            className="text-lg font-semibold text-[var(--color-ink)]"
          >
            Help and Privacy
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close help and privacy dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--color-ink-muted)] transition-colors hover:bg-slate-100 hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          <section>
            <h3 className="text-sm font-semibold text-[var(--color-ink)]">
              Demo institution notice
            </h3>
            <p className="mt-1">
              Northstar Institute of Technology is a fictional institution used
              solely to demonstrate Ask CampusGenie. Academic rules, syllabi,
              timetables, and holidays shown here come from mock demo documents.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-[var(--color-ink)]">
              Temporary session privacy
            </h3>
            <p className="mt-1">
              Your session token is kept strictly in memory in this browser tab
              and is never written to local storage or cookies. Ending your
              session immediately removes your active conversations from server
              memory. Avoid entering real personal or sensitive information.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-[var(--color-ink)]">
              Citations and pending items
            </h3>
            <p className="mt-1">
              Every policy answer is checked against retrieved campus records.
              Unverified citation labels are stripped automatically, and items
              marked pending confirmation are highlighted rather than guessed.
            </p>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-[var(--color-ink)]">
              Media, voice, and database scope
            </h3>
            <p className="mt-1">
              Uploaded notice images and voice recordings are processed
              temporarily in memory and are never saved to disk. Campus events,
              study plans, and chat retrieval currently run on mock stores until
              Supabase PostgreSQL and pgvector integration in Stage 08.
            </p>
          </section>
        </div>

        <div className="mt-6 flex justify-end border-t border-[var(--color-hairline)] pt-4">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
