import { useState, type FormEvent } from 'react';
import { ArrowRight, BookOpenCheck, ShieldCheck } from 'lucide-react';
import type {
  ClientHealthResponse,
  CreateSessionRequest,
  DemoDepartment,
  DemoRole,
} from '../../types/api';

interface SessionEntryScreenProps {
  health:
    | { status: 'loading' }
    | { status: 'ready'; data: ClientHealthResponse }
    | { status: 'error'; message: string };
  onRetryHealth: () => void;
  onCreateSession: (payload: CreateSessionRequest) => Promise<void>;
  isSubmitting: boolean;
  errorMessage: string | null;
}

const DEPARTMENTS: DemoDepartment[] = ['BCA', 'BBA', 'CS', 'General'];
const NAME_PATTERN = /^[a-zA-Z0-9 .'-]+$/;

function NorthstarArchitecturalPanel() {
  return (
    <div className="relative hidden flex-col justify-between overflow-hidden bg-[#103844] p-10 text-slate-50 lg:flex xl:p-14">
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.18]"
        viewBox="0 0 600 800"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
      >
        <path
          d="M0 640H600M0 520H600M0 400H600M0 280H600M0 160H600"
          stroke="#BFE3EA"
          strokeWidth="1"
        />
        <path
          d="M120 0V800M240 0V800M360 0V800M480 0V800"
          stroke="#BFE3EA"
          strokeWidth="1"
        />
        <path
          d="M120 520V280L300 160L480 280V520"
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
        <path
          d="M180 520V320L300 240L420 320V520"
          stroke="#BFE3EA"
          strokeWidth="1.2"
        />
        <rect
          x="255"
          y="390"
          width="90"
          height="130"
          stroke="#FFFFFF"
          strokeWidth="1.2"
        />
        <circle cx="300" cy="300" r="24" stroke="#FFFFFF" strokeWidth="1.2" />
      </svg>

      <div className="relative z-10">
        <p className="font-mono text-xs tracking-wide text-cyan-100/80">
          Northstar Institute of Technology
        </p>
        <h2 className="mt-4 max-w-sm text-3xl font-semibold leading-tight tracking-tight text-white">
          Grounded campus answers, cited from institutional records.
        </h2>
      </div>

      <div className="relative z-10 space-y-6">
        <div className="flex items-start gap-3">
          <BookOpenCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-cyan-200"
            aria-hidden="true"
          />
          <p className="text-sm leading-relaxed text-cyan-50/90">
            Ask about attendance rules, exam policies, syllabi, timetables, and
            declared holidays with section-level source references.
          </p>
        </div>
        <div className="flex items-start gap-3">
          <ShieldCheck
            className="mt-0.5 h-5 w-5 shrink-0 text-cyan-200"
            aria-hidden="true"
          />
          <p className="text-sm leading-relaxed text-cyan-50/90">
            Sessions stay temporary in memory only. Ending your session clears
            your active token and temporary conversations immediately.
          </p>
        </div>
        <p className="border-t border-white/15 pt-5 text-xs leading-relaxed text-cyan-100/75">
          Fictional demo institution. Institutional data in this workspace is
          for demonstration and testing only.
        </p>
      </div>
    </div>
  );
}

export function SessionEntryScreen({
  health,
  onRetryHealth,
  onCreateSession,
  isSubmitting,
  errorMessage,
}: SessionEntryScreenProps) {
  const [displayName, setDisplayName] = useState('');
  const [department, setDepartment] = useState<DemoDepartment>('BCA');
  const [role, setRole] = useState<DemoRole>('student');
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = displayName.trim();

    if (trimmed.length < 2 || trimmed.length > 60) {
      setValidationError('Enter a display name between 2 and 60 characters.');
      return;
    }
    if (!NAME_PATTERN.test(trimmed)) {
      setValidationError(
        'Use only letters, numbers, spaces, periods, apostrophes, and hyphens.',
      );
      return;
    }

    setValidationError(null);
    await onCreateSession({ displayName: trimmed, department, role });
  };

  const activeError = validationError ?? errorMessage;

  return (
    <main
      id="main-content"
      className="grid min-h-screen w-full grid-cols-1 bg-[var(--color-canvas)] lg:grid-cols-[minmax(360px,42%)_1fr]"
    >
      <NorthstarArchitecturalPanel />

      <div className="flex flex-col justify-center px-6 py-12 sm:px-10 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <p className="font-mono text-xs text-[var(--color-ink-subtle)] lg:hidden">
            Northstar Institute of Technology
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-[var(--color-ink)] sm:text-4xl lg:mt-0">
            Ask CampusGenie
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--color-ink-muted)] sm:text-base">
            Start a temporary demo session to ask questions about Northstar
            academic policies, syllabi, timetables, and campus holidays.
          </p>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-8 space-y-5 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-6 sm:p-7"
          >
            <div>
              <label
                htmlFor="demo-display-name"
                className="block text-sm font-medium text-[var(--color-ink)]"
              >
                Display name
              </label>
              <input
                id="demo-display-name"
                name="displayName"
                type="text"
                autoComplete="name"
                placeholder="e.g. Ananya Rao"
                value={displayName}
                onChange={(e) => {
                  setDisplayName(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                maxLength={60}
                required
                className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3.5 py-2 text-sm text-[var(--color-ink)] placeholder:text-slate-400 transition-colors focus:border-[var(--color-accent)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="demo-department"
                  className="block text-sm font-medium text-[var(--color-ink)]"
                >
                  Department
                </label>
                <select
                  id="demo-department"
                  name="department"
                  value={department}
                  onChange={(e) =>
                    setDepartment(e.target.value as DemoDepartment)
                  }
                  className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] transition-colors focus:border-[var(--color-accent)]"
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
                  htmlFor="demo-role"
                  className="block text-sm font-medium text-[var(--color-ink)]"
                >
                  Demo role
                </label>
                <select
                  id="demo-role"
                  name="role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as DemoRole)}
                  className="mt-1.5 block min-h-[42px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] transition-colors focus:border-[var(--color-accent)]"
                >
                  <option value="student">Student</option>
                  <option value="guest">Guest</option>
                </select>
              </div>
            </div>

            {activeError && (
              <div
                role="alert"
                className="rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3.5 py-2.5 text-sm text-[var(--color-danger-text)]"
              >
                {activeError}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || health.status === 'error'}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>
                {isSubmitting ? 'Starting session...' : 'Start demo session'}
              </span>
              {!isSubmitting && (
                <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          </form>

          <div
            aria-live="polite"
            className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--color-ink-subtle)]"
          >
            {health.status === 'loading' && (
              <span>Checking CampusGenie API availability...</span>
            )}
            {health.status === 'ready' && (
              <>
                <span>API available</span>
                <span aria-hidden="true">·</span>
                <span>
                  {health.data.integrations.gemini === 'configured'
                    ? 'Assistant ready'
                    : 'Assistant key not configured'}
                </span>
                <span aria-hidden="true">·</span>
                <span>Demo knowledge base</span>
              </>
            )}
            {health.status === 'error' && (
              <div
                role="alert"
                className="flex flex-wrap items-center gap-2 text-[var(--color-danger-text)]"
              >
                <span>{health.message}</span>
                <button
                  type="button"
                  onClick={onRetryHealth}
                  className="font-medium underline underline-offset-2 hover:opacity-80"
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
