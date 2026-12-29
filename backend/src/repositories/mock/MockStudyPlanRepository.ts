import type {
  StudyPlanRecord,
  UpsertStudyPlanInput,
} from '../../types/repositories.js';
import { ForbiddenError, ValidationError } from '../../utils/errors.js';
import type { StudyPlanRepository } from '../interfaces/StudyPlanRepository.js';
import { MOCK_STUDY_PLANS } from './fixtures/mockData.js';

export class MockStudyPlanRepository implements StudyPlanRepository {
  private readonly store = new Map<string, StudyPlanRecord>();
  private readonly seedRecords: ReadonlyArray<StudyPlanRecord>;

  constructor(seedRecords: ReadonlyArray<StudyPlanRecord> = MOCK_STUDY_PLANS) {
    this.seedRecords = seedRecords;
    this.reset();
  }

  public reset(): void {
    this.store.clear();
    for (const plan of this.seedRecords) {
      this.store.set(plan.planId, structuredClone(plan));
    }
  }

  public async upsertPlan(
    input: UpsertStudyPlanInput,
  ): Promise<StudyPlanRecord> {
    const planId = input.planId.trim();
    const sessionRef = input.sessionRef.trim();
    if (!planId || !sessionRef || !input.title.trim()) {
      throw new ValidationError('planId, sessionRef, and title are required');
    }

    const existing = this.store.get(planId);
    if (existing && existing.sessionRef !== sessionRef) {
      throw new ForbiddenError(
        'Cannot modify a study plan owned by another session',
      );
    }

    const now = new Date().toISOString();
    const record: StudyPlanRecord = {
      ...structuredClone(input),
      planId,
      sessionRef,
      status: input.status ?? existing?.status ?? 'draft',
      isMockDemoData: input.isMockDemoData ?? true,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.store.set(planId, record);
    return structuredClone(record);
  }

  public async getPlanById(
    planId: string,
    sessionRef: string,
  ): Promise<StudyPlanRecord | null> {
    const record = this.store.get(planId.trim());
    if (!record || record.sessionRef !== sessionRef.trim()) {
      return null;
    }
    return structuredClone(record);
  }

  public async listPlansBySession(
    sessionRef: string,
  ): Promise<StudyPlanRecord[]> {
    const results: StudyPlanRecord[] = [];
    for (const record of this.store.values()) {
      if (record.sessionRef === sessionRef.trim()) {
        results.push(structuredClone(record));
      }
    }
    return results.sort((a, b) => a.planId.localeCompare(b.planId));
  }

  public async deletePlanById(
    planId: string,
    sessionRef: string,
  ): Promise<boolean> {
    const id = planId.trim();
    const record = this.store.get(id);
    if (!record || record.sessionRef !== sessionRef.trim()) {
      return false;
    }
    return this.store.delete(id);
  }

  public async deletePlansBySession(sessionRef: string): Promise<number> {
    let deleted = 0;
    for (const [id, record] of this.store.entries()) {
      if (record.sessionRef === sessionRef.trim()) {
        this.store.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }
}
