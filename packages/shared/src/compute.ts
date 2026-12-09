import type { Estimate, Task, Totals } from './schemas';

const round2 = (n: number): number => Math.round(n * 100) / 100;

/** PERT three-point estimate. */
export const pertExpected = (e: Pick<Estimate, 'optimisticH' | 'likelyH' | 'pessimisticH'>): number =>
  (e.optimisticH + 4 * e.likelyH + e.pessimisticH) / 6;

/** Returns the first dependency cycle found (as a closed id path) or null. */
export function detectCycle(tasks: readonly Pick<Task, 'id' | 'dependsOn'>[]): string[] | null {
  const deps = new Map(tasks.map((t) => [t.id, t.dependsOn]));
  const state = new Map<string, 'visiting' | 'done'>();
  const stack: string[] = [];

  const visit = (id: string): string[] | null => {
    const s = state.get(id);
    if (s === 'done') return null;
    if (s === 'visiting') return [...stack.slice(stack.indexOf(id)), id];
    state.set(id, 'visiting');
    stack.push(id);
    for (const dep of deps.get(id) ?? []) {
      const cycle = visit(dep);
      if (cycle) return cycle;
    }
    stack.pop();
    state.set(id, 'done');
    return null;
  };

  for (const task of tasks) {
    const cycle = visit(task.id);
    if (cycle) return cycle;
  }
  return null;
}

/** Longest dependency chain measured in PERT expected hours. Throws on cycles. */
export function criticalPathHours(
  tasks: readonly Pick<Task, 'id' | 'dependsOn'>[],
  estimates: readonly Estimate[],
): number {
  const cycle = detectCycle(tasks);
  if (cycle) throw new Error(`Dependency cycle: ${cycle.join(' -> ')}`);

  const hours = new Map(estimates.map((e) => [e.taskId, pertExpected(e)]));
  const deps = new Map(tasks.map((t) => [t.id, t.dependsOn]));
  const memo = new Map<string, number>();

  const longest = (id: string): number => {
    const cached = memo.get(id);
    if (cached !== undefined) return cached;
    const total = (hours.get(id) ?? 0) + Math.max(0, ...(deps.get(id) ?? []).map(longest));
    memo.set(id, total);
    return total;
  };

  return round2(Math.max(0, ...tasks.map((t) => longest(t.id))));
}

/** Deterministic totals. The LLM never computes these. Throws on dependency cycles. */
export function computeTotals(tasks: readonly Task[], estimates: readonly Estimate[]): Totals {
  const roleOf = new Map(tasks.map((t) => [t.id, t.role]));
  const byRole: Record<string, number> = {};
  let expected = 0;
  let optimistic = 0;
  let pessimistic = 0;

  for (const e of estimates) {
    const h = pertExpected(e);
    expected += h;
    optimistic += e.optimisticH;
    pessimistic += e.pessimisticH;
    const role = roleOf.get(e.taskId);
    if (role) byRole[role] = round2((byRole[role] ?? 0) + h);
  }

  return {
    expectedHours: round2(expected),
    optimisticHours: round2(optimistic),
    pessimisticHours: round2(pessimistic),
    byRole,
    criticalPathHours: criticalPathHours(tasks, estimates),
  };
}
