import { describe, expect, it } from 'vitest';
import { computeTotals } from '../src/compute';
import type { Plan } from '../src/schemas';
import { validatePlan, type ViolationCode } from '../src/validate';
import { makePlan, task } from './fixtures';

const codes = (plan: Plan, opts?: { ambiguous?: boolean }): ViolationCode[] =>
  validatePlan(plan, opts).violations.map((v) => v.code);

const messages = (plan: Plan): string[] => validatePlan(plan).violations.map((v) => v.message);

describe('validatePlan', () => {
  it('accepts a consistent plan', () => {
    expect(validatePlan(makePlan())).toEqual({ ok: true, violations: [] });
  });

  it('I1: flags duplicate task ids', () => {
    const plan = makePlan();
    plan.tasks.push(task({ id: 'T-001' }));
    expect(codes(plan)).toContain('I1');
  });

  it('I1: flags dependencies on unknown tasks', () => {
    const plan = makePlan();
    plan.tasks[1]!.dependsOn = ['T-404'];
    expect(messages(plan)).toContain('T-002 depends on unknown task T-404');
  });

  it('I2: flags dependency cycles and skips the totals check', () => {
    const plan = makePlan();
    plan.tasks[0]!.dependsOn = ['T-002'];
    const found = codes(plan);
    expect(found).toContain('I2');
    expect(found).not.toContain('I6');
  });

  it('I3: flags tasks without an estimate', () => {
    const plan = makePlan();
    plan.estimates.pop();
    expect(messages(plan)).toContain('T-002 has 0 estimates (expected 1)');
  });

  it('I3: flags tasks with several estimates', () => {
    const plan = makePlan();
    plan.estimates.push({ ...plan.estimates[0]! });
    expect(messages(plan)).toContain('T-001 has 2 estimates (expected 1)');
  });

  it('I3: flags estimates for unknown tasks', () => {
    const plan = makePlan();
    plan.estimates.push({ taskId: 'T-777', optimisticH: 1, likelyH: 1, pessimisticH: 1, confidence: 'low' });
    expect(messages(plan)).toContain('Estimate for unknown task T-777');
  });

  it('I3: flags optimistic greater than likely', () => {
    const plan = makePlan();
    plan.estimates[0]!.optimisticH = 9;
    expect(codes(plan)).toContain('I3');
  });

  it('I3: flags likely greater than pessimistic', () => {
    const plan = makePlan();
    plan.estimates[0]!.likelyH = 50;
    expect(codes(plan)).toContain('I3');
  });

  it('I4: flags a role without a developer spec', () => {
    const plan = makePlan();
    plan.devSpecs = plan.devSpecs.filter((s) => s.role !== 'frontend');
    expect(messages(plan)).toContain('Role frontend has 0 developer specs (expected 1)');
  });

  it('I4: flags a role with duplicate developer specs', () => {
    const plan = makePlan();
    plan.devSpecs.push({ ...plan.devSpecs[0]! });
    expect(messages(plan)).toContain('Role backend has 2 developer specs (expected 1)');
  });

  it('I4: flags a role without a team member', () => {
    const plan = makePlan();
    plan.team = plan.team.filter((m) => m.role !== 'backend');
    expect(messages(plan)).toContain('Role backend has no team member');
  });

  it('I5: flags a task that is in no developer spec', () => {
    const plan = makePlan();
    plan.devSpecs[1]!.taskIds = [];
    expect(messages(plan)).toContain('T-002 appears in 0 developer specs (expected 1)');
  });

  it('I5: flags a task in several developer specs', () => {
    const plan = makePlan();
    plan.devSpecs[1]!.taskIds = ['T-002', 'T-001'];
    expect(messages(plan)).toContain('T-001 appears in 2 developer specs (expected 1)');
  });

  it('I5: flags developer specs that reference unknown tasks', () => {
    const plan = makePlan();
    plan.devSpecs[0]!.taskIds.push('T-555');
    expect(messages(plan)).toContain('DevSpec backend references unknown task T-555');
  });

  it('I6: flags totals that do not match the estimates', () => {
    const plan = makePlan();
    plan.totals.expectedHours = 99;
    expect(messages(plan)).toContain('totals.expectedHours is 99, expected 11');
  });

  it('I6: flags per-role totals that are missing or invented', () => {
    const plan = makePlan();
    delete plan.totals.byRole.backend;
    plan.totals.byRole.qa = 3;
    const found = messages(plan);
    expect(found).toContain('totals.byRole.backend is 0, expected 5');
    expect(found).toContain('totals.byRole.qa is 3, expected 0');
  });

  it('I6: tolerates rounding noise', () => {
    const plan = makePlan();
    plan.totals = { ...computeTotals(plan.tasks, plan.estimates), expectedHours: 11.004 };
    expect(validatePlan(plan).ok).toBe(true);
  });

  it('I7: is not enforced unless the story is ambiguous', () => {
    const plan = makePlan();
    plan.discovery.openQuestions = [];
    expect(validatePlan(plan).ok).toBe(true);
  });

  it('I7: requires at least three open questions for ambiguous stories', () => {
    const plan = makePlan();
    plan.discovery.openQuestions = plan.discovery.openQuestions.slice(0, 2);
    expect(codes(plan, { ambiguous: true })).toEqual(['I7']);
  });

  it('I7: requires at least one blocking question for ambiguous stories', () => {
    const plan = makePlan();
    plan.discovery.openQuestions.forEach((q) => (q.blocking = false));
    expect(messages(plan)).toEqual([]);
    expect(validatePlan(plan, { ambiguous: true }).violations).toEqual([
      { code: 'I7', message: 'No blocking open question' },
    ]);
  });

  it('I7: passes for an ambiguous story with enough questions', () => {
    expect(validatePlan(makePlan(), { ambiguous: true }).ok).toBe(true);
  });
});
