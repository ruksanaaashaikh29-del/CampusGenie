import { useEffect, useState, type FormEvent } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import {
  DEMO_ACCOUNT_HINT,
  MockAuthError,
  mockAuthService,
  type MockAuthSession,
} from '../../services/mockAuth';
import type { DemoDepartment, DemoRole } from '../../types/api';

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'login' | 'signup';
  pendingMessage?: string | null;
  isBusyBackend?: boolean;
  externalError?: string | null;
  onClose: () => void;
  onAuthenticated: (session: MockAuthSession) => Promise<void>;
}

const DEPARTMENTS: DemoDepartment[] = ['BCA', 'BBA', 'CS', 'General'];

export function AuthModal({
  isOpen,
  initialMode,
  pendingMessage,
  isBusyBackend = false,
  externalError,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [department, setDepartment] = useState<DemoDepartment>('BCA');
  const [role, setRole] = useState<DemoRole>('student');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isSubmitting && !isBusyBackend) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isSubmitting, isBusyBackend, onClose]);

  if (!isOpen) return null;

  const busy = isSubmitting || isBusyBackend;

  const handleSwitchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setError(null);
  };

  const handleFillDemoAccount = () => {
    setMode('login');
    setEmail(DEMO_ACCOUNT_HINT.email);
    setPassword('demo1234');
    setError(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const mockSession =
        mode === 'signup'
          ? mockAuthService.signUp({
              fullName,
              email,
              password,
              department,
              role,
            })
          : mockAuthService.login({ email, password });

      await onAuthenticated(mockSession);
      setPassword('');
      setConfirmPassword('');
    } catch (err: unknown) {
      if (err instanceof MockAuthError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError('Unable to complete sign-in. Please try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayedError = error ?? externalError;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px]"
        onClick={() => {
          if (!busy) onClose();
        }}
      />

      <div className="relative z-10 max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-6 shadow-xl sm:p-7">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="auth-modal-title"
              className="font-display text-xl font-bold tracking-tight text-[var(--color-ink)]"
            >
              {mode === 'signup'
                ? 'Create your demo account'
                : 'Log in to CampusGenie'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--color-ink-subtle)]">
              Local mock authentication for development and testing. Do not use
              a real password.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close authentication dialog"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--color-ink-subtle)] transition-colors hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)] disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {pendingMessage && (
          <div className="mt-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 py-2.5 text-xs text-[var(--color-ink-muted)]">
            <span className="font-medium text-[var(--color-ink)]">
              Saved message:
            </span>{' '}
            <span className="line-clamp-2">{pendingMessage}</span>
          </div>
        )}

        <div
          role="tablist"
          aria-label="Authentication mode"
          className="mt-5 grid grid-cols-2 gap-1 rounded-xl bg-[var(--color-hover)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            onClick={() => handleSwitchMode('signup')}
            className={`min-h-[38px] whitespace-nowrap rounded-lg text-sm font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            Sign up
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            onClick={() => handleSwitchMode('login')}
            className={`min-h-[38px] whitespace-nowrap rounded-lg text-sm font-medium transition-colors ${
              mode === 'login'
                ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
            }`}
          >
            Log in
          </button>
        </div>

        {displayedError && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--color-danger-text)]"
          >
            {displayedError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-full-name"
                className="block text-xs font-medium text-[var(--color-ink)]"
              >
                Full name
              </label>
              <input
                id="auth-full-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Ananya Rao"
                className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-accent)] focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-[var(--color-ink)]"
            >
              Email address
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@northstar.edu"
              className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-[var(--color-ink)]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  mode === 'signup' ? 'new-password' : 'current-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="min-h-[42px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] pl-3.5 pr-11 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-ink-subtle)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {mode === 'signup' && (
            <>
              <div>
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-xs font-medium text-[var(--color-ink)]"
                >
                  Confirm password
                </label>
                <div className="relative mt-1.5">
                  <input
                    id="auth-confirm-password"
                    type={showConfirm ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter password"
                    className="min-h-[42px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] pl-3.5 pr-11 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-accent)] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirm((prev) => !prev)}
                    aria-label={
                      showConfirm
                        ? 'Hide confirm password'
                        : 'Show confirm password'
                    }
                    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-[var(--color-ink-subtle)] hover:bg-[var(--color-hover)] hover:text-[var(--color-ink)]"
                  >
                    {showConfirm ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="auth-department"
                    className="block text-xs font-medium text-[var(--color-ink)]"
                  >
                    Department
                  </label>
                  <select
                    id="auth-department"
                    value={department}
                    onChange={(e) =>
                      setDepartment(e.target.value as DemoDepartment)
                    }
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  >
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="auth-role"
                    className="block text-xs font-medium text-[var(--color-ink)]"
                  >
                    Role
                  </label>
                  <select
                    id="auth-role"
                    value={role}
                    onChange={(e) => setRole(e.target.value as DemoRole)}
                    className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[var(--color-hairline)] bg-[var(--color-canvas)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)] focus:outline-none"
                  >
                    <option value="student">Student</option>
                    <option value="guest">Guest</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={busy}
            className="mt-2 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[var(--color-accent)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy
              ? mode === 'signup'
                ? 'Creating account...'
                : 'Logging in...'
              : mode === 'signup'
                ? pendingMessage
                  ? 'Create account & send message'
                  : 'Create account'
                : pendingMessage
                  ? 'Log in & send message'
                  : 'Log in'}
          </button>
        </form>

        <div className="mt-4 border-t border-[var(--color-hairline)] pt-3 text-center">
          <button
            type="button"
            onClick={handleFillDemoAccount}
            disabled={busy}
            className="text-xs font-medium text-[var(--color-accent)] hover:underline disabled:opacity-50"
          >
            Use sample demo account ({DEMO_ACCOUNT_HINT.email})
          </button>
          <p className="mt-1 text-[11px] text-[var(--color-ink-subtle)]">
            {DEMO_ACCOUNT_HINT.note}
          </p>
        </div>
      </div>
    </div>
  );
}
