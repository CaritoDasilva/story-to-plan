import type { Plan, Run } from '@s2p/shared';

export const makeRun = (id = 'r1', over: Partial<Run> = {}): Run => ({
  id,
  status: 'queued',
  input: { story: 'As a user I want to reset my password by email.' },
  agents: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...over,
});

export const makePlan = (): Plan => ({
  discovery: { assumptions: ['a'], risks: [], openQuestions: [], uncertaintyLevel: 'low' },
  tasks: [{ id: 'T-001', title: 't', description: 'd', role: 'backend', dependsOn: [], acceptanceCriteria: ['ok'] }],
  estimates: [{ taskId: 'T-001', optimisticH: 1, likelyH: 2, pessimisticH: 3, confidence: 'high' }],
  devSpecs: [{ role: 'backend', summary: 's', taskIds: ['T-001'], technicalNotes: [], definitionOfDone: ['done'] }],
  team: [{ role: 'backend', seniority: 'mid', allocation: 1, reason: 'r' }],
  totals: { expectedHours: 2, optimisticHours: 1, pessimisticHours: 3, byRole: { backend: 2 }, criticalPathHours: 2 },
  meta: { provider: 'mock', model: 'm', generatedAt: '2026-01-01T00:00:00.000Z' },
});
