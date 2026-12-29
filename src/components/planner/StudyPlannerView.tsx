import { useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import {
  ApiClientError,
  createStudyPlan,
  deleteStudyPlan,
  listStudyPlans,
} from '../../services/apiClient';
import type {
  DemoDepartment,
  StudyPlanConflict,
  StudyPlanRecord,
  WeekdayName,
} from '../../types/api';

interface StudyPlannerViewProps {
  sessionToken: string;
  defaultDepartment: DemoDepartment;
  onAuthExpired: (message: string) => void;
}

const WEEKDAYS: Array<{ key: WeekdayName; short: string; label: string }> = [
  { key: 'monday', short: 'Mon', label: 'Monday' },
  { key: 'tuesday', short: 'Tue', label: 'Tuesday' },
  { key: 'wednesday', short: 'Wed', label: 'Wednesday' },
  { key: 'thursday', short: 'Thu', label: 'Thursday' },
  { key: 'friday', short: 'Fri', label: 'Friday' },
  { key: 'saturday', short: 'Sat', label: 'Saturday' },
  { key: 'sunday', short: 'Sun', label: 'Sunday' },
];

export function StudyPlannerView({
  sessionToken,
  defaultDepartment,
  onAuthExpired,
}: StudyPlannerViewProps) {
  const [plans, setPlans] = useState<StudyPlanRecord[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [latestConflicts, setLatestConflicts] = useState<StudyPlanConflict[]>(
    [],
  );

  const [title, setTitle] = useState('Weekly Exam Revision');
  const [department, setDepartment] =
    useState<DemoDepartment>(defaultDepartment);
  const [subjectsText, setSubjectsText] = useState(
    'Data Structures, DBMS, Operating Systems',
  );
  const [hoursPerDay, setHoursPerDay] = useState(3);
  const [preferredWindow, setPreferredWindow] = useState<
    'morning' | 'afternoon' | 'evening' | 'mixed'
  >('evening');
  const [studyDays, setStudyDays] = useState<WeekdayName[]>([
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
  ]);
  const [examDateSubject, setExamDateSubject] = useState('');
  const [examDateValue, setExamDateValue] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listStudyPlans(sessionToken, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setPlans(res.plans);
        if (res.plans.length > 0) {
          setSelectedPlanId((prev) => prev ?? res.plans[0]!.planId);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        if (error instanceof ApiClientError && error.statusCode === 401) {
          onAuthExpired('Your temporary demo session has expired.');
        }
      });
    return () => controller.abort();
  }, [sessionToken, onAuthExpired]);

  const toggleDay = (day: WeekdayName) => {
    setStudyDays((prev) =>
      prev.includes(day) ? prev.filter((item) => item !== day) : [...prev, day],
    );
  };

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const subjects = subjectsText
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length >= 2);
    if (subjects.length === 0) {
      setErrorMessage('Enter at least one subject separated by commas.');
      return;
    }
    if (studyDays.length === 0) {
      setErrorMessage('Select at least one study day.');
      return;
    }
    setIsGenerating(true);
    setErrorMessage(null);
    try {
      const res = await createStudyPlan(sessionToken, {
        title: title.trim() || 'Weekly Study Plan',
        department,
        subjects: subjects.slice(0, 8),
        availableHoursPerDay: Number(hoursPerDay),
        studyDays,
        preferredWindow,
        planningPeriod: 'Current Week',
        ...(examDateSubject.trim() && examDateValue
          ? {
              examDates: [
                {
                  subject: examDateSubject.trim(),
                  date: examDateValue,
                },
              ],
            }
          : {}),
      });
      setPlans((prev) => [res.plan, ...prev]);
      setSelectedPlanId(res.plan.planId);
      setLatestConflicts(res.conflicts);
    } catch (error: unknown) {
      if (error instanceof ApiClientError && error.statusCode === 401) {
        onAuthExpired('Your temporary demo session has expired.');
        return;
      }
      setErrorMessage(
        error instanceof Error
          ? error.message
          : 'Unable to generate study plan.',
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDelete = async (planId: string) => {
    try {
      await deleteStudyPlan(sessionToken, planId);
      setPlans((prev) => {
        const remaining = prev.filter((p) => p.planId !== planId);
        if (selectedPlanId === planId) {
          setSelectedPlanId(remaining[0]?.planId ?? null);
          setLatestConflicts([]);
        }
        return remaining;
      });
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error ? error.message : 'Unable to delete study plan.',
      );
    }
  };

  const activePlan =
    plans.find((item) => item.planId === selectedPlanId) ?? plans[0] ?? null;
  const activeConflicts =
    latestConflicts.length > 0
      ? latestConflicts
      : (activePlan?.preferences.conflicts ?? []);

  const slotsByDay = WEEKDAYS.map((dayInfo) => ({
    ...dayInfo,
    slots: (activePlan?.slots ?? [])
      .filter((slot) => slot.day === dayInfo.key)
      .sort((a, b) => a.startTime.localeCompare(b.startTime)),
  })).filter((group) => group.slots.length > 0);

  return (
    <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)] sm:text-3xl">
          AI Study Planner
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[var(--color-ink-muted)]">
          Generate a structured weekly study timetable grounded in your subjects
          and Northstar demo syllabi, with automatic conflict checking. Plans
          stay temporary for this session.
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[340px_1fr]">
        <form
          onSubmit={handleGenerate}
          className="space-y-4 rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5"
        >
          <div>
            <label
              htmlFor="planner-title"
              className="block text-sm font-medium text-[var(--color-ink)]"
            >
              Plan title
            </label>
            <input
              id="planner-title"
              type="text"
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="planner-dept"
                className="block text-sm font-medium text-[var(--color-ink)]"
              >
                Department
              </label>
              <select
                id="planner-dept"
                value={department}
                onChange={(e) =>
                  setDepartment(e.target.value as DemoDepartment)
                }
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)]"
              >
                <option value="BCA">BCA</option>
                <option value="BBA">BBA</option>
                <option value="CS">CS</option>
                <option value="General">General</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="planner-hours"
                className="block text-sm font-medium text-[var(--color-ink)]"
              >
                Hours / day
              </label>
              <input
                id="planner-hours"
                type="number"
                min={1}
                max={12}
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(Number(e.target.value))}
                className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 font-mono text-sm tabular-nums text-[var(--color-ink)] focus:border-[var(--color-accent)]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="planner-subjects"
              className="block text-sm font-medium text-[var(--color-ink)]"
            >
              Subjects (comma-separated)
            </label>
            <textarea
              id="planner-subjects"
              rows={2}
              value={subjectsText}
              onChange={(e) => setSubjectsText(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)]"
            />
          </div>

          <div>
            <p className="text-sm font-medium text-[var(--color-ink)]">
              Study days
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {WEEKDAYS.map((day) => {
                const selected = studyDays.includes(day.key);
                return (
                  <button
                    key={day.key}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleDay(day.key)}
                    className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      selected
                        ? 'bg-[var(--color-accent)] text-white'
                        : 'border border-[var(--color-hairline)] bg-white text-[var(--color-ink-muted)] hover:bg-slate-50'
                    }`}
                  >
                    {day.short}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="planner-window"
              className="block text-sm font-medium text-[var(--color-ink)]"
            >
              Preferred time window
            </label>
            <select
              id="planner-window"
              value={preferredWindow}
              onChange={(e) =>
                setPreferredWindow(
                  e.target.value as
                    'morning' | 'afternoon' | 'evening' | 'mixed',
                )
              }
              className="mt-1.5 min-h-[40px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-3 text-sm text-[var(--color-ink)] focus:border-[var(--color-accent)]"
            >
              <option value="morning">Morning</option>
              <option value="afternoon">Afternoon</option>
              <option value="evening">Evening</option>
              <option value="mixed">Mixed</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="planner-exam-subject"
                className="block text-xs font-medium text-[var(--color-ink-subtle)]"
              >
                Nearest exam (optional)
              </label>
              <input
                id="planner-exam-subject"
                type="text"
                placeholder="Subject"
                value={examDateSubject}
                onChange={(e) => setExamDateSubject(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-2.5 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)]"
              />
            </div>
            <div>
              <label
                htmlFor="planner-exam-date"
                className="block text-xs font-medium text-[var(--color-ink-subtle)]"
              >
                Exam date
              </label>
              <input
                id="planner-exam-date"
                type="date"
                value={examDateValue}
                onChange={(e) => setExamDateValue(e.target.value)}
                className="mt-1 min-h-[38px] w-full rounded-lg border border-[var(--color-hairline)] bg-white px-2 text-xs text-[var(--color-ink)] focus:border-[var(--color-accent)]"
              />
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-[var(--color-danger-border)] bg-[var(--color-danger-bg)] px-3 py-2 text-xs text-[var(--color-danger-text)]"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="submit"
            disabled={isGenerating}
            className="flex min-h-[42px] w-full items-center justify-center whitespace-nowrap rounded-lg bg-[var(--color-accent)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--color-accent-hover)] disabled:opacity-60"
          >
            {isGenerating ? 'Building weekly plan...' : 'Generate study plan'}
          </button>
        </form>

        <div className="space-y-4">
          {plans.length > 1 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {plans.map((p) => {
                const active = p.planId === activePlan?.planId;
                return (
                  <button
                    key={p.planId}
                    type="button"
                    onClick={() => {
                      setSelectedPlanId(p.planId);
                      setLatestConflicts(p.preferences.conflicts ?? []);
                    }}
                    className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent)]'
                        : 'border border-[var(--color-hairline)] bg-white text-[var(--color-ink-muted)] hover:bg-slate-50'
                    }`}
                  >
                    {p.title}
                  </button>
                );
              })}
            </div>
          )}

          {!activePlan ? (
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-10 text-center">
              <p className="text-sm font-medium text-[var(--color-ink)]">
                No study plan generated yet
              </p>
              <p className="mt-1.5 text-xs text-[var(--color-ink-subtle)]">
                Enter your subjects and available hours to create a structured
                weekly timetable.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-[var(--color-hairline)] bg-[var(--color-surface)] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--color-hairline)] pb-4">
                <div>
                  <h2 className="text-lg font-semibold text-[var(--color-ink)]">
                    {activePlan.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-[var(--color-ink-subtle)]">
                    {activePlan.planningPeriod}
                    <span aria-hidden="true"> · </span>
                    {activePlan.slots.length} scheduled blocks
                    {activePlan.preferences.groundedSourceIds?.length ? (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span>
                          Sources:{' '}
                          {activePlan.preferences.groundedSourceIds.join(', ')}
                        </span>
                      </>
                    ) : null}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(activePlan.planId)}
                  className="flex min-h-[34px] items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-rose-50 hover:text-[var(--color-danger-text)]"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              </div>

              {activeConflicts.length > 0 && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2 rounded-lg border border-[var(--color-warn-border)] bg-[var(--color-warn-bg)] px-3.5 py-2.5 text-xs text-[var(--color-warn-text)]"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-semibold">
                      Scheduling conflict detected ({activeConflicts.length})
                    </p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {activeConflicts.map((c, idx) => (
                        <li key={`conf-${idx}`}>
                          <span className="capitalize">{c.day}</span>:{' '}
                          {c.reason} ({c.slotA}
                          {c.slotB ? ` / ${c.slotB}` : ''})
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
                {slotsByDay.map((group) => (
                  <section
                    key={group.key}
                    className="rounded-lg border border-[var(--color-hairline)] bg-[var(--color-canvas)] p-3.5"
                  >
                    <h3 className="text-xs font-semibold text-[var(--color-ink)]">
                      {group.label}
                    </h3>
                    <ul className="mt-2.5 space-y-2">
                      {group.slots.map((slot, idx) => (
                        <li
                          key={`${group.key}-${idx}`}
                          className="flex items-start justify-between gap-2 border-t border-[var(--color-hairline)] pt-2 first:border-t-0 first:pt-0"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-xs font-medium text-[var(--color-ink)]">
                              {slot.subjectCode}
                            </p>
                            <p className="text-xs text-[var(--color-ink-muted)]">
                              {slot.topic}
                            </p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-mono text-[11px] tabular-nums text-[var(--color-ink)]">
                              {slot.startTime}–{slot.endTime}
                            </p>
                            <p className="text-[11px] capitalize text-[var(--color-ink-subtle)]">
                              {slot.activityType}
                            </p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
