import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Calendar, MapPin, Search } from 'lucide-react';
import { ApiClientError, listCampusEvents } from '../../services/apiClient';
import type {
  CampusEventItem,
  DepartmentFilterOption,
  EventLifecycleStatus,
} from '../../types/api';

interface EventsViewProps {
  sessionToken: string;
  onAskAboutEvent: (question: string) => void;
  onAuthExpired: (message: string) => void;
}

const DEPARTMENTS: DepartmentFilterOption[] = [
  'All',
  'BCA',
  'BBA',
  'CS',
  'General',
];

const STATUS_OPTIONS: Array<{
  value: 'all' | EventLifecycleStatus;
  label: string;
}> = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'ongoing', label: 'Ongoing' },
  { value: 'completed', label: 'Completed' },
];

function formatDateRange(startIso: string, endIso: string): string {
  const start = new Date(startIso);
  const end = new Date(endIso);
  if (Number.isNaN(start.getTime())) return 'Date pending';
  const dateFmt = new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const timeFmt = new Intl.DateTimeFormat(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  const startDay = dateFmt.format(start);
  const endDay = Number.isNaN(end.getTime()) ? startDay : dateFmt.format(end);
  if (startDay === endDay) {
    return `${startDay} · ${timeFmt.format(start)} – ${timeFmt.format(end)}`;
  }
  return `${startDay} to ${endDay}`;
}

export function EventsView({
  sessionToken,
  onAskAboutEvent,
  onAuthExpired,
}: EventsViewProps) {
  const [events, setEvents] = useState<CampusEventItem[]>([]);
  const [department, setDepartment] = useState<DepartmentFilterOption>('All');
  const [statusFilter, setStatusFilter] = useState<
    'all' | EventLifecycleStatus
  >('all');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fetchEvents = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await listCampusEvents(sessionToken, {
        department: department === 'All' ? undefined : department,
        status: statusFilter === 'all' ? undefined : statusFilter,
        search: search.trim() || undefined,
      });
      setEvents(res.events);
    } catch (error: unknown) {
      if (error instanceof ApiClientError && error.statusCode === 401) {
        onAuthExpired('Your temporary demo session has expired.');
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to load campus events.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [sessionToken, department, statusFilter, search, onAuthExpired]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchEvents();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [fetchEvents]);

  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)] sm:text-3xl">
          Campus Events
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Fictional Northstar Institute of Technology events for demonstration.
          Filter by department, lifecycle status, or search term.
        </p>
      </div>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--color-ink-subtle)]"
            aria-hidden="true"
          />
          <label htmlFor="events-search" className="sr-only">
            Search campus events
          </label>
          <input
            id="events-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search event, topic, or venue..."
            className="min-h-[40px] w-full rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface)] pl-9 pr-3 text-sm text-[var(--color-ink)] placeholder:text-slate-400 focus:border-[var(--color-accent)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="events-department" className="sr-only">
            Filter by department
          </label>
          <select
            id="events-department"
            value={department}
            onChange={(e) =>
              setDepartment(e.target.value as DepartmentFilterOption)
            }
            className="min-h-[40px] rounded-lg border border-[var(--color-hairline)] bg-[var(--color-surface)] px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)]"
          >
            {DEPARTMENTS.map((dept) => (
              <option key={dept} value={dept}>
                {dept === 'All' ? 'All departments' : dept}
              </option>
            ))}
          </select>

          <div
            role="group"
            aria-label="Filter events by status"
            className="flex items-center gap-1 rounded-lg bg-black/[0.04] p-1"
          >
            {STATUS_OPTIONS.map((opt) => {
              const active = statusFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(opt.value)}
                  className={`min-h-[32px] whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-white text-[var(--color-ink)] shadow-sm'
                      : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mt-5 rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-4 py-3 text-sm text-[var(--color-danger-text)]"
        >
          {errorMessage}
        </div>
      )}

      {isLoading ? (
        <p
          aria-live="polite"
          className="mt-8 text-sm text-[var(--color-ink-subtle)]"
        >
          Loading campus events...
        </p>
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-8 text-center">
          <p className="text-sm font-medium text-[var(--color-ink)]">
            No matching campus events found
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
            Try clearing your search query or switching department/status
            filters.
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          {events.map((event) => (
            <article
              key={event.eventId}
              className="flex flex-col justify-between rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5"
            >
              <div>
                <p className="text-xs font-medium text-[var(--color-ink-subtle)]">
                  <span>{event.category}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{event.department}</span>
                  <span aria-hidden="true"> · </span>
                  <span className="capitalize text-[var(--color-accent)]">
                    {event.status}
                  </span>
                </p>
                <h2 className="mt-1.5 text-lg font-semibold leading-snug text-[var(--color-ink)]">
                  {event.name}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[var(--color-ink-muted)]">
                  {event.description}
                </p>

                <dl className="mt-4 space-y-1.5 text-xs text-[var(--color-ink-muted)]">
                  <div className="flex items-center gap-2">
                    <Calendar
                      className="h-3.5 w-3.5 shrink-0 text-[var(--color-ink-subtle)]"
                      aria-hidden="true"
                    />
                    <dd className="tabular-nums">
                      {formatDateRange(event.startDateTime, event.endDateTime)}
                    </dd>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin
                      className="h-3.5 w-3.5 shrink-0 text-[var(--color-ink-subtle)]"
                      aria-hidden="true"
                    />
                    <dd>{event.venue}</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 border-t border-[var(--color-hairline)] pt-3">
                <span className="text-[11px] tabular-nums text-[var(--color-ink-subtle)]">
                  {event.registrationDeadline
                    ? `Register by ${new Date(event.registrationDeadline).toLocaleDateString()}`
                    : 'Demo event record'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onAskAboutEvent(
                      `What details are available about ${event.name}?`,
                    )
                  }
                  className="flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-[var(--color-accent)] transition-colors hover:bg-[var(--color-accent-soft)]"
                >
                  <span>Ask in chat</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
