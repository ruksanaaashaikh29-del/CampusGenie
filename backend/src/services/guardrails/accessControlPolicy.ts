import { z } from 'zod';
import type { ConfidentialityLevel } from '../../types/repositories.js';
import type { DemoRole } from '../../types/session.js';
import { ForbiddenError } from '../../utils/errors.js';

/**
 * Least-privilege document-access ceilings mapped to demo roles (CG-DOC-007 §4).
 * Confidential and restricted_personal_data are NEVER exposed to demo roles.
 * Final institutional RBAC permissions remain pending post-demo approval.
 */
const DEMO_ROLE_ACCESS_LEVELS: Record<
  DemoRole,
  ReadonlyArray<ConfidentialityLevel>
> = {
  guest: ['public'],
  student: ['public', 'internal'],
};

export function getAllowedAccessLevelsForRole(
  role: DemoRole = 'guest',
): ConfidentialityLevel[] {
  return [...(DEMO_ROLE_ACCESS_LEVELS[role] ?? ['public'])];
}

export function canRoleAccessLevel(
  role: DemoRole,
  level: ConfidentialityLevel,
): boolean {
  return (DEMO_ROLE_ACCESS_LEVELS[role] ?? ['public']).includes(level);
}

/**
 * Explicit allowlist of read-only backend operations future Stage 05/07 Gemini
 * function calling may request. Raw SQL, admin writes, or arbitrary queries
 * are strictly forbidden (CG-DOC-012 §10).
 */
export const APPROVED_TOOL_SCHEMAS = {
  list_upcoming_events: z
    .object({
      category: z.string().trim().max(60).optional(),
      department: z.enum(['BCA', 'BBA', 'CS', 'General']).optional(),
      limit: z.number().int().min(1).max(20).optional(),
    })
    .strict(),
  get_event_details: z
    .object({
      eventId: z
        .string()
        .trim()
        .regex(/^[A-Za-z0-9_-]{3,40}$/),
    })
    .strict(),
} as const;

export type ApprovedToolName = keyof typeof APPROVED_TOOL_SCHEMAS;

export function validateApprovedToolCall(
  toolName: string,
  rawArgs: unknown,
): { toolName: ApprovedToolName; args: Record<string, unknown> } {
  if (!(toolName in APPROVED_TOOL_SCHEMAS)) {
    throw new ForbiddenError(`Tool "${toolName}" is not permitted`);
  }

  const typedName = toolName as ApprovedToolName;
  const schema = APPROVED_TOOL_SCHEMAS[typedName];
  const parsed = schema.safeParse(rawArgs ?? {});
  if (!parsed.success) {
    throw new ForbiddenError(`Invalid arguments for tool "${toolName}"`);
  }

  return {
    toolName: typedName,
    args: parsed.data as Record<string, unknown>,
  };
}
