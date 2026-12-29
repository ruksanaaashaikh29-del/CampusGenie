import { useEffect, useState, type FormEvent } from 'react';
import { LogOut, X } from 'lucide-react';
import type { MockUserProfile } from '../../services/mockAuth';
import type { DemoDepartment } from '../../types/api';

interface AccountModalProps {
  isOpen: boolean;
  user: MockUserProfile;
  onClose: () => void;
  onSaveProfile: (updates: {
    fullName: string;
    department: DemoDepartment;
  }) => void;
  onLogout: () => void;
}

const DEPARTMENTS: DemoDepartment[] = ['BCA', 'BBA', 'CS', 'General'];

export function AccountModal({
  isOpen,
  user,
  onClose,
  onSaveProfile,
  onLogout,
}: AccountModalProps) {
  const [fullName, setFullName] = useState(user.fullName);
  const [department, setDepartment] = useState<DemoDepartment>(user.department);
  const [savedNote, setSavedNote] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const initials = user.fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (fullName.trim().length < 2) return;
    onSaveProfile({ fullName: fullName.trim(), department });
    setSavedNote(true);
    window.setTimeout(() => setSavedNote(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={onClose}
      />

      <div className="relative z-10 w-full max-w-md rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-6 shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="account-modal-title"
            className="font-display text-lg font-bold text-[var(--color-ink)]"
          >
            Account
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account details"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-ink-subtle)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--color-accent-soft)] font-display text-base font-bold text-[var(--color-accent)]">
            {initials || 'CG'}
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-[var(--color-ink)]">
              {user.fullName}
            </p>
            <p className="truncate text-xs text-[var(--color-ink-subtle)]">
              {user.email}
            </p>
            <p className="mt-0.5 text-[11px] text-[var(--color-ink-subtle)]">
              {user.role === 'student' ? 'Student' : 'Guest'}
              <span aria-hidden="true"> · </span>
              Demo mock account
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="account-full-name"
              className="block text-xs font-medium text-[var(--color-ink)]"
            >
              Display name
            </label>
            <input
              id="account-full-name"
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="account-department"
              className="block text-xs font-medium text-[var(--color-ink)]"
            >
              Department
            </label>
            <select
              id="account-department"
              value={department}
              onChange={(e) => setDepartment(e.target.value as DemoDepartment)}
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
            >
              {DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-[var(--color-accent)]">
              {savedNote ? 'Changes saved locally.' : ''}
            </span>
            <button
              type="submit"
              className="min-h-[38px] whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)]"
            >
              Save changes
            </button>
          </div>
        </form>

        <div className="mt-6 border-t border-[var(--color-hairline)] pt-4">
          <p className="text-[11px] leading-relaxed text-[var(--color-ink-subtle)]">
            Profile and saved chat history are stored locally in your browser
            for demonstration only and do not represent production account
            security.
          </p>
          <button
            type="button"
            onClick={onLogout}
            className="mt-3 flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-2 text-sm font-medium text-[var(--color-danger-text)] transition-opacity hover:opacity-90"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Log out</span>
          </button>
        </div>
      </div>
    </div>
  );
}
