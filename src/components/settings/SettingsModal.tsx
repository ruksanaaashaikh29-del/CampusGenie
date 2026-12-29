import { useEffect, useState } from 'react';
import { HelpCircle, Moon, Sun, Trash2, X } from 'lucide-react';
import type { UserPreferences } from '../../services/mockAuth';
import type {
  DepartmentFilterOption,
  SupportedLanguage,
} from '../../types/api';

interface SettingsModalProps {
  isOpen: boolean;
  preferences: UserPreferences;
  conversationCount: number;
  onClose: () => void;
  onUpdatePreferences: (next: UserPreferences) => void;
  onClearHistory: () => void;
  onOpenHelp: () => void;
}

const DEPT_OPTIONS: DepartmentFilterOption[] = [
  'All',
  'BCA',
  'BBA',
  'CS',
  'General',
];

export function SettingsModal({
  isOpen,
  preferences,
  conversationCount,
  onClose,
  onUpdatePreferences,
  onClearHistory,
  onOpenHelp,
}: SettingsModalProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setConfirmClear(false);
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={() => {
          setConfirmClear(false);
          onClose();
        }}
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="settings-modal-title"
            className="font-display text-lg font-bold text-[var(--color-ink)]"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              onClose();
            }}
            aria-label="Close settings"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-ink-subtle)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <p className="text-xs font-medium text-[var(--color-ink)]">
              Appearance
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={preferences.theme === 'light'}
                onClick={() =>
                  onUpdatePreferences({ ...preferences, theme: 'light' })
                }
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors ${
                  preferences.theme === 'light'
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <Sun className="h-4 w-4" aria-hidden="true" />
                <span>Light</span>
              </button>
              <button
                type="button"
                aria-pressed={preferences.theme === 'dark'}
                onClick={() =>
                  onUpdatePreferences({ ...preferences, theme: 'dark' })
                }
                className={`flex min-h-[42px] items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors ${
                  preferences.theme === 'dark'
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                    : 'border-[var(--color-hairline)] bg-[var(--color-canvas)] text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <Moon className="h-4 w-4" aria-hidden="true" />
                <span>Dark</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-language"
                className="block text-xs font-medium text-[var(--color-ink)]"
              >
                Default language
              </label>
              <select
                id="settings-language"
                value={preferences.defaultLanguage}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    defaultLanguage: e.target.value as SupportedLanguage,
                  })
                }
                className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="en">English</option>
                <option value="kn">ಕನ್ನಡ</option>
                <option value="hi">हिन्दी</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="settings-department"
                className="block text-xs font-medium text-[var(--color-ink)]"
              >
                Department filter
              </label>
              <select
                id="settings-department"
                value={preferences.defaultDepartmentFilter}
                onChange={(e) =>
                  onUpdatePreferences({
                    ...preferences,
                    defaultDepartmentFilter: e.target
                      .value as DepartmentFilterOption,
                  })
                }
                className="mt-1.5 min-h-[40px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
              >
                {DEPT_OPTIONS.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept === 'All' ? 'All departments' : dept}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-4 py-3">
            <div>
              <span className="block text-sm font-medium text-[var(--color-ink)]">
                Send with Enter
              </span>
              <span className="block text-xs text-[var(--color-ink-subtle)]">
                Use Shift + Enter for a new line
              </span>
            </div>
            <input
              type="checkbox"
              checked={preferences.enterToSend}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  enterToSend: e.target.checked,
                })
              }
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
          </label>

          <div className="space-y-2 border-t border-[var(--color-hairline)] pt-4">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenHelp();
              }}
              className="flex min-h-[40px] w-full items-center justify-between rounded-xl px-3 text-sm font-medium text-[var(--color-ink-muted)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
            >
              <span className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4" aria-hidden="true" />
                <span>Help &amp; privacy notes</span>
              </span>
            </button>

            {!confirmClear ? (
              <button
                type="button"
                disabled={conversationCount === 0}
                onClick={() => setConfirmClear(true)}
                className="flex min-h-[40px] w-full items-center gap-2 rounded-xl px-3 text-sm font-medium text-[var(--color-danger-text)] transition-colors hover:bg-[var(--color-danger-bg)] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Clear saved chats ({conversationCount})</span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3 py-2 text-xs text-[var(--color-danger-text)]">
                <span>Delete all saved chats?</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="rounded-md px-2.5 py-1 font-medium text-[var(--color-ink)] hover:bg-[var(--color-surface)]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                    }}
                    className="rounded-md bg-[var(--color-danger-text)] px-2.5 py-1 font-medium text-white hover:opacity-90"
                  >
                    Delete
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
