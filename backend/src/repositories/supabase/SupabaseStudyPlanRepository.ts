import type {
  StudyPlanRecord,
  StudyPlanSlot,
  StudyPlanStatus,
  UpsertStudyPlanInput,
} from '../../types/repositories.js';
import { ForbiddenError, ValidationError } from '../../utils/errors.js';
import type { StudyPlanRepository } from '../interfaces/StudyPlanRepository.js';
import type { SupabaseRestClient } from './supabaseRestClient.js';

interface StudyPlanRow {
  plan_id: string;
  session_ref: string;
  title: string;
  planning_period: string;
  preferences: Record<string, unknown>;
  slots: StudyPlanSlot[];
  status: StudyPlanStatus;
  is_mock_demo_data: boolean;
  created_at: string;
  updated_at: string;
}

function mapRowToRecord(row: StudyPlanRow): StudyPlanRecord {
  return {
    planId: row.plan_id,
    sessionRef: row.session_ref,
    title: row.title,
    planningPeriod: row.planning_period,
    preferences: row.preferences ?? {},
    slots: Array.isArray(row.slots) ? row.slots : [],
    status: row.status,
    isMockDemoData: row.is_mock_demo_data,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export class SupabaseStudyPlanRepository implements StudyPlanRepository {
  private readonly client: SupabaseRestClient;

  constructor(client: SupabaseRestClient) {
    this.client = client;
  }

  public async upsertPlan(
    input: UpsertStudyPlanInput,
  ): Promise<StudyPlanRecord> {
    const planId = input.planId.trim();
    const sessionRef = input.sessionRef.trim();
    if (!planId || !sessionRef || !input.title.trim()) {
      throw new ValidationError('planId, sessionRef, and title are required');
    }

    const existingRows = await this.client.select<StudyPlanRow>('study_plans', {
      plan_id: `eq.${planId}`,
      limit: 1,
    });
    const existing = existingRows[0];
    if (existing && existing.session_ref !== sessionRef) {
      throw new ForbiddenError(
        'Cannot modify a study plan owned by another session',
      );
    }

    const rows = await this.client.insert<StudyPlanRow>(
      'study_plans',
      {
        plan_id: planId,
        session_ref: sessionRef,
        title: input.title,
        planning_period: input.planningPeriod,
        preferences: input.preferences,
        slots: input.slots,
        status: input.status ?? existing?.status ?? 'draft',
        is_mock_demo_data: input.isMockDemoData ?? false,
      },
      { upsert: true, onConflict: 'plan_id' },
    );
    return mapRowToRecord(rows[0]);
  }

  public async getPlanById(
    planId: string,
    sessionRef: string,
  ): Promise<StudyPlanRecord | null> {
    const rows = await this.client.select<StudyPlanRow>('study_plans', {
      plan_id: `eq.${planId.trim()}`,
      session_ref: `eq.${sessionRef.trim()}`,
      limit: 1,
    });
    return rows[0] ? mapRowToRecord(rows[0]) : null;
  }

  public async listPlansBySession(
    sessionRef: string,
  ): Promise<StudyPlanRecord[]> {
    const rows = await this.client.select<StudyPlanRow>('study_plans', {
      session_ref: `eq.${sessionRef.trim()}`,
      order: 'plan_id.asc',
    });
    return rows.map(mapRowToRecord);
  }

  public async deletePlanById(
    planId: string,
    sessionRef: string,
  ): Promise<boolean> {
    const deleted = await this.client.delete<{ plan_id: string }>(
      'study_plans',
      {
        plan_id: `eq.${planId.trim()}`,
        session_ref: `eq.${sessionRef.trim()}`,
      },
    );
    return deleted.length > 0;
  }

  public async deletePlansBySession(sessionRef: string): Promise<number> {
    const deleted = await this.client.delete<{ plan_id: string }>(
      'study_plans',
      {
        session_ref: `eq.${sessionRef.trim()}`,
      },
    );
    return deleted.length;
  }
}
