import { computeTotals, detectCycle } from './compute';
import type { Plan } from './schemas';

export type ViolationCode = 'I1' | 'I2' | 'I3' | 'I4' | 'I5' | 'I6' | 'I7';
export interface Violation {
  code: ViolationCode;
  message: string;
}
export interface ValidationResult {
  ok: boolean;
  violations: Violation[];
}
export interface ValidateOptions {
  /** When true, also enforce I7 (an ambiguous story must surface open questions). */
  ambiguous?: boolean;
}

const TOLERANCE = 0.01;

/** Pure invariant check I1-I7 from SPEC.md section 9. */
export function validatePlan(plan: Plan, opts: ValidateOptions = {}): ValidationResult {
  const violations: Violation[] = [];
  const add = (code: ViolationCode, message: string): void => {
    violations.push({ code, message });
  };

  // I1: unique task ids, dependencies exist.
  const ids = new Set<string>();
  for (const task of plan.tasks) {
    if (ids.has(task.id)) add('I1', `Duplicate task id ${task.id}`);
    ids.add(task.id);
  }
  for (const task of plan.tasks) {
    for (const dep of task.dependsOn) {
      if (!ids.has(dep)) add('I1', `${task.id} depends on unknown task ${dep}`);
    }
  }

  // I2: acyclic.
  const cycle = detectCycle(plan.tasks);
  if (cycle) add('I2', `Dependency cycle: ${cycle.join(' -> ')}`);

  // I3: exactly one ordered estimate per task.
  const estimateCount = new Map<string, number>();
  for (const e of plan.estimates) {
    estimateCount.set(e.taskId, (estimateCount.get(e.taskId) ?? 0) + 1);
    if (!ids.has(e.taskId)) add('I3', `Estimate for unknown task ${e.taskId}`);
    if (!(e.optimisticH <= e.likelyH && e.likelyH <= e.pessimisticH)) {
      add('I3', `${e.taskId} must satisfy optimistic <= likely <= pessimistic`);
    }
  }
  for (const task of plan.tasks) {
    const n = estimateCount.get(task.id) ?? 0;
    if (n !== 1) add('I3', `${task.id} has ${n} estimates (expected 1)`);
  }

  // I4: every role used has exactly one DevSpec and at least one team member.
  for (const role of new Set(plan.tasks.map((t) => t.role))) {
    const specs = plan.devSpecs.filter((s) => s.role === role).length;
    if (specs !== 1) add('I4', `Role ${role} has ${specs} developer specs (expected 1)`);
    if (!plan.team.some((m) => m.role === role)) add('I4', `Role ${role} has no team member`);
  }

  // I5: each task belongs to exactly one DevSpec.
  const owners = new Map<string, number>();
  for (const spec of plan.devSpecs) {
    for (const id of spec.taskIds) {
      owners.set(id, (owners.get(id) ?? 0) + 1);
      if (!ids.has(id)) add('I5', `DevSpec ${spec.role} references unknown task ${id}`);
    }
  }
  for (const task of plan.tasks) {
    const n = owners.get(task.id) ?? 0;
    if (n !== 1) add('I5', `${task.id} appears in ${n} developer specs (expected 1)`);
  }

  // I6: totals match a recomputation (skipped when the graph is cyclic: already I2).
  if (!cycle) {
    const want = computeTotals(plan.tasks, plan.estimates);
    const got = plan.totals;
    const pairs: [string, number, number][] = [
      ['expectedHours', got.expectedHours, want.expectedHours],
      ['optimisticHours', got.optimisticHours, want.optimisticHours],
      ['pessimisticHours', got.pessimisticHours, want.pessimisticHours],
      ['criticalPathHours', got.criticalPathHours, want.criticalPathHours],
    ];
    for (const key of new Set([...Object.keys(want.byRole), ...Object.keys(got.byRole)])) {
      pairs.push([`byRole.${key}`, got.byRole[key] ?? 0, want.byRole[key] ?? 0]);
    }
    for (const [name, have, expected] of pairs) {
      if (Math.abs(have - expected) > TOLERANCE) add('I6', `totals.${name} is ${have}, expected ${expected}`);
    }
  }

  // I7: ambiguous stories must surface open questions.
  if (opts.ambiguous) {
    const questions = plan.discovery.openQuestions;
    if (questions.length < 3) add('I7', `Only ${questions.length} open questions (expected at least 3)`);
    if (!questions.some((q) => q.blocking)) add('I7', 'No blocking open question');
  }

  return { ok: violations.length === 0, violations };
}
