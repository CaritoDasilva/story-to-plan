import type { AgentState, Plan, Run } from '@s2p/shared';
import type { Api } from '../src/api';
import type { EventSourceLike } from '../src/useRun';

export class FakeEventSource implements EventSourceLike {
  static instances: FakeEventSource[] = [];
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  closed = false;
  constructor(readonly url: string) {
    FakeEventSource.instances.push(this);
  }
  close(): void {
    this.closed = true;
  }
  emit(event: unknown): void {
    this.onmessage?.({ data: JSON.stringify(event) } as MessageEvent);
  }
  fail(): void {
    this.onerror?.(new Event('error'));
  }
  static last(): FakeEventSource {
    return FakeEventSource.instances[FakeEventSource.instances.length - 1]!;
  }
}

export const at = '2026-01-01T00:00:00Z';

export const plan: Plan = {
  discovery: {
    assumptions: ['Reports already exist'],
    risks: [{ description: 'Permissions leak', impact: 'high' }],
    openQuestions: [
      { id: 'Q-001', question: 'Who can share?', why: 'Scope', blocking: true, suggestedOwner: 'product' },
      { id: 'Q-002', question: 'Which formats?', why: 'Effort', blocking: false, suggestedOwner: 'backend' },
    ],
    uncertaintyLevel: 'high',
  },
  tasks: [
    { id: 'T-001', title: 'Share API', description: 'd', role: 'backend', dependsOn: [], acceptanceCriteria: ['ok'] },
    { id: 'T-002', title: 'Share dialog', description: 'd', role: 'frontend', dependsOn: ['T-001'], acceptanceCriteria: ['ok'] },
  ],
  estimates: [
    { taskId: 'T-001', optimisticH: 2, likelyH: 4, pessimisticH: 12, confidence: 'medium' },
    { taskId: 'T-002', optimisticH: 3, likelyH: 6, pessimisticH: 9, confidence: 'high' },
  ],
  devSpecs: [
    { role: 'backend', summary: 'Backend spec', taskIds: ['T-001'], technicalNotes: ['Use ACLs'], definitionOfDone: ['Tests pass'] },
    { role: 'frontend', summary: 'Frontend spec', taskIds: ['T-002'], technicalNotes: [], definitionOfDone: ['Reviewed'] },
  ],
  team: [
    { role: 'backend', seniority: 'senior', allocation: 0.5, reason: 'Owns ACLs' },
    { role: 'frontend', seniority: 'mid', allocation: 1, reason: 'Builds dialog' },
  ],
  totals: { expectedHours: 11, optimisticHours: 5, pessimisticHours: 21, byRole: { backend: 5, frontend: 6 }, criticalPathHours: 11 },
  meta: { provider: 'fake', model: 'fake', generatedAt: at },
};

export const agentsWith = (status: AgentState['status']): AgentState[] =>
  (['discovery', 'decomposer', 'estimator', 'specWriter', 'team'] as const).map((name) => ({ name, status, attempts: 1 }));

export const makeRun = (over: Partial<Run> = {}): Run => ({
  id: 'r1',
  status: 'running',
  input: { story: 'x'.repeat(20) },
  agents: agentsWith('running'),
  createdAt: at,
  updatedAt: at,
  ...over,
});

export const makeApi = (over: Partial<Api> = {}): Api => ({
  startRun: async () => 'r1',
  getRun: async () => makeRun(),
  fetchMarkdown: async () => '# handoff',
  ...over,
});
