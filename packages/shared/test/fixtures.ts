import type { Plan, Task } from '../src/schemas';

export const task = (over: Partial<Task> & Pick<Task, 'id'>): Task => ({
  title: `Task ${over.id}`,
  description: 'Do the thing',
  role: 'backend',
  dependsOn: [],
  acceptanceCriteria: ['It works'],
  ...over,
});

/** Valid plan: T-001 backend (5h) -> T-002 frontend (6h). Total 11h, critical path 11h. */
export function makePlan(): Plan {
  const tasks: Task[] = [
    task({ id: 'T-001', title: 'Build API', role: 'backend' }),
    task({ id: 'T-002', title: 'Build UI', role: 'frontend', dependsOn: ['T-001'] }),
  ];
  const estimates = [
    { taskId: 'T-001', optimisticH: 2, likelyH: 4, pessimisticH: 12, confidence: 'medium' as const },
    { taskId: 'T-002', optimisticH: 3, likelyH: 6, pessimisticH: 9, confidence: 'high' as const },
  ];
  return {
    discovery: {
      assumptions: ['Users are already authenticated'],
      risks: [{ description: 'Unclear sharing model', impact: 'high' }],
      openQuestions: [
        { id: 'Q-001', question: 'Who can share?', why: 'Drives permissions', blocking: true, suggestedOwner: 'product' },
        { id: 'Q-002', question: 'Which formats?', why: 'Drives export work', blocking: false, suggestedOwner: 'backend' },
        { id: 'Q-003', question: 'Audit needed?', why: 'Compliance', blocking: false, suggestedOwner: 'security' },
      ],
      uncertaintyLevel: 'high',
    },
    tasks,
    estimates,
    devSpecs: [
      { role: 'backend', summary: 'API work', taskIds: ['T-001'], technicalNotes: ['REST'], definitionOfDone: ['Tests green'] },
      { role: 'frontend', summary: 'UI work', taskIds: ['T-002'], technicalNotes: [], definitionOfDone: ['Accessible'] },
    ],
    team: [
      { role: 'backend', seniority: 'senior', allocation: 0.5, reason: 'Owns the API' },
      { role: 'frontend', seniority: 'mid', allocation: 1, reason: 'Owns the UI' },
    ],
    totals: {
      expectedHours: 11,
      optimisticHours: 5,
      pessimisticHours: 21,
      byRole: { backend: 5, frontend: 6 },
      criticalPathHours: 11,
    },
    meta: { provider: 'mock', model: 'mock-1', generatedAt: '2026-12-09T16:00:00.000Z' },
  };
}
