import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { DiscoverySchema, DevSpecSchema, EstimateSchema, TaskSchema, TeamMemberSchema } from '@s2p/shared';
import type { AgentName, Task } from '@s2p/shared';
import { MockProvider } from '../../src/engine/providers/mock';

const mock = new MockProvider();
const call = (agent: AgentName, input: unknown): Promise<unknown> =>
  mock.generate({ agent, system: '', prompt: '', input, schema: z.any() });

const SHORT = 'Let users reset their password somehow';
const MEDIUM = 'As a customer I want to track my orders in a dashboard with filters by status and date so that I can find them. '.repeat(3);
const LONG = 'As an operator I want a detailed reporting module with exports, scheduled emails and audit trails. '.repeat(10);

describe('MockProvider', () => {
  it('identifies itself', () => {
    expect([mock.name, mock.model]).toEqual(['mock', 'mock-1']);
  });

  it('discovery: uncertainty follows story length and vagueness, always >=3 questions', async () => {
    const levels: string[] = [];
    for (const story of [SHORT, MEDIUM, LONG]) {
      const d = DiscoverySchema.parse(await call('discovery', { story }));
      levels.push(d.uncertaintyLevel);
      expect(d.openQuestions.length).toBeGreaterThanOrEqual(3);
      expect(d.openQuestions.some((q) => q.blocking)).toBe(d.uncertaintyLevel !== 'low');
    }
    expect(levels).toEqual(['high', 'medium', 'low']);
  });

  it('decomposer: 4-6 tasks, valid DAG, adds hardening for auth stories', async () => {
    const plain = z.object({ tasks: z.array(TaskSchema) }).parse(await call('decomposer', { story: MEDIUM }));
    const secure = z.object({ tasks: z.array(TaskSchema) }).parse(await call('decomposer', { story: 'Add login with password to the app' }));
    expect(plain.tasks).toHaveLength(5);
    expect(secure.tasks).toHaveLength(6);
    for (const { tasks } of [plain, secure]) {
      const ids = new Set(tasks.map((t) => t.id));
      expect(tasks.every((t) => t.dependsOn.every((d) => ids.has(d) && d < t.id))).toBe(true);
      expect(new Set(tasks.map((t) => t.role))).toEqual(new Set(['backend', 'frontend', 'qa']));
    }
  });

  it('estimator, specWriter and team cover every task/role from the input', async () => {
    const { tasks } = z.object({ tasks: z.array(TaskSchema) }).parse(await call('decomposer', { story: MEDIUM }));
    const odd: Task = { ...tasks[0]!, id: 'T-099', role: 'devops', dependsOn: [] };
    const all = [...tasks, odd];
    const risks = [{ description: 'x', impact: 'high' as const }];

    const est = z.object({ estimates: z.array(EstimateSchema) }).parse(await call('estimator', { tasks: all, risks }));
    expect(est.estimates.map((e) => e.taskId)).toEqual(all.map((t) => t.id));
    expect(est.estimates.every((e) => e.optimisticH <= e.likelyH && e.likelyH <= e.pessimisticH && e.confidence === 'low')).toBe(true);
    const calm = z.object({ estimates: z.array(EstimateSchema) }).parse(await call('estimator', { tasks, risks: [] }));
    expect(calm.estimates[0]!.confidence).toBe('medium');

    const sp = z.object({ devSpecs: z.array(DevSpecSchema) }).parse(await call('specWriter', { tasks: all }));
    expect(sp.devSpecs.flatMap((d) => d.taskIds).sort()).toEqual(all.map((t) => t.id).sort());

    const tm = z.object({ team: z.array(TeamMemberSchema) }).parse(await call('team', { tasks: all }));
    expect(tm.team.map((m) => m.role).sort()).toEqual(['backend', 'devops', 'frontend', 'qa']);
    expect(tm.team.find((m) => m.role === 'devops')?.seniority).toBe('mid');
    expect(tm.team.find((m) => m.role === 'backend')?.seniority).toBe('senior');
  });
});
