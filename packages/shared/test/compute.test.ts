import { describe, expect, it } from 'vitest';
import { computeTotals, criticalPathHours, detectCycle, pertExpected } from '../src/compute';
import type { Estimate } from '../src/schemas';
import { makePlan, task } from './fixtures';

const est = (taskId: string, o: number, l: number, p: number): Estimate => ({
  taskId,
  optimisticH: o,
  likelyH: l,
  pessimisticH: p,
  confidence: 'medium',
});

describe('pertExpected', () => {
  it('weights the likely case four times', () => {
    expect(pertExpected({ optimisticH: 2, likelyH: 4, pessimisticH: 12 })).toBe(5);
  });
});

describe('detectCycle', () => {
  it('returns null for an acyclic diamond (revisiting finished nodes)', () => {
    const tasks = [
      task({ id: 'T-001' }),
      task({ id: 'T-002', dependsOn: ['T-001'] }),
      task({ id: 'T-003', dependsOn: ['T-001'] }),
      task({ id: 'T-004', dependsOn: ['T-002', 'T-003'] }),
    ];
    expect(detectCycle(tasks)).toBeNull();
  });

  it('returns the closed cycle path', () => {
    const tasks = [task({ id: 'T-001', dependsOn: ['T-002'] }), task({ id: 'T-002', dependsOn: ['T-001'] })];
    expect(detectCycle(tasks)).toEqual(['T-001', 'T-002', 'T-001']);
  });

  it('finds a cycle that does not include the first task', () => {
    const tasks = [
      task({ id: 'T-001', dependsOn: ['T-002'] }),
      task({ id: 'T-002', dependsOn: ['T-003'] }),
      task({ id: 'T-003', dependsOn: ['T-002'] }),
    ];
    expect(detectCycle(tasks)).toEqual(['T-002', 'T-003', 'T-002']);
  });

  it('tolerates dependencies on unknown tasks', () => {
    expect(detectCycle([task({ id: 'T-001', dependsOn: ['T-999'] })])).toBeNull();
  });

  it('returns null for no tasks', () => {
    expect(detectCycle([])).toBeNull();
  });
});

describe('criticalPathHours', () => {
  it('follows the longest dependency chain', () => {
    const plan = makePlan();
    expect(criticalPathHours(plan.tasks, plan.estimates)).toBe(11);
  });

  it('picks the heavier branch of a diamond', () => {
    const tasks = [
      task({ id: 'T-001' }),
      task({ id: 'T-002', dependsOn: ['T-001'] }),
      task({ id: 'T-003', dependsOn: ['T-001'] }),
      task({ id: 'T-004', dependsOn: ['T-002', 'T-003'] }),
    ];
    const estimates = [est('T-001', 1, 1, 1), est('T-002', 2, 2, 2), est('T-003', 5, 5, 5), est('T-004', 1, 1, 1)];
    expect(criticalPathHours(tasks, estimates)).toBe(7);
  });

  it('treats missing estimates and unknown dependencies as zero hours', () => {
    const tasks = [task({ id: 'T-001', dependsOn: ['T-999'] })];
    expect(criticalPathHours(tasks, [])).toBe(0);
  });

  it('is zero for no tasks', () => {
    expect(criticalPathHours([], [])).toBe(0);
  });

  it('throws when the graph has a cycle', () => {
    const tasks = [task({ id: 'T-001', dependsOn: ['T-002'] }), task({ id: 'T-002', dependsOn: ['T-001'] })];
    expect(() => criticalPathHours(tasks, [])).toThrow(/Dependency cycle: T-001 -> T-002 -> T-001/);
  });
});

describe('computeTotals', () => {
  it('computes PERT totals, per-role hours and critical path', () => {
    const plan = makePlan();
    expect(computeTotals(plan.tasks, plan.estimates)).toEqual({
      expectedHours: 11,
      optimisticHours: 5,
      pessimisticHours: 21,
      byRole: { backend: 5, frontend: 6 },
      criticalPathHours: 11,
    });
  });

  it('accumulates hours for tasks sharing a role', () => {
    const tasks = [task({ id: 'T-001' }), task({ id: 'T-002' })];
    const totals = computeTotals(tasks, [est('T-001', 2, 2, 2), est('T-002', 3, 3, 3)]);
    expect(totals.byRole).toEqual({ backend: 5 });
  });

  it('counts estimates for unknown tasks in totals but not in any role', () => {
    const totals = computeTotals([task({ id: 'T-001' })], [est('T-009', 6, 6, 6)]);
    expect(totals.expectedHours).toBe(6);
    expect(totals.byRole).toEqual({});
  });
});
