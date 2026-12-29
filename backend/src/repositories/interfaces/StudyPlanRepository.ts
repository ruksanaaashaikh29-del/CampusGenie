import type {
  StudyPlanRecord,
  UpsertStudyPlanInput,
} from '../../types/repositories.js';

/**
 * Storage contract for future structured AI Study Planner schedules.
 */
export interface StudyPlanRepository {
  upsertPlan(input: UpsertStudyPlanInput): Promise<StudyPlanRecord>;
  getPlanById(
    planId: string,
    sessionRef: string,
  ): Promise<StudyPlanRecord | null>;
  listPlansBySession(sessionRef: string): Promise<StudyPlanRecord[]>;
  deletePlanById(planId: string, sessionRef: string): Promise<boolean>;
  deletePlansBySession(sessionRef: string): Promise<number>;
}
