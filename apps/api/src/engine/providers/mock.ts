import type { Discovery, Estimate, Role, Task } from '@s2p/shared';
import type { GenerateRequest, LLMProvider } from './types';

const tid = (n: number): string => `T-${String(n).padStart(3, '0')}`;
const qid = (n: number): string => `Q-${String(n).padStart(3, '0')}`;
const VAGUE = /\b(etc|something|maybe|somehow|tbd|stuff|simple|easy)\b/i;
const SECURE = /\b(login|auth|password|payment|security|token)\b/i;

interface Slice {
  story: string;
  tasks: Task[];
  risks: Discovery['risks'];
}

function discovery(story: string): Discovery {
  const level = story.length < 200 || VAGUE.test(story) ? 'high' : story.length < 600 ? 'medium' : 'low';
  const blocking = level !== 'low';
  const topic = story.split(/\s+/).slice(0, 6).join(' ');
  return {
    assumptions: [`The story "${topic}..." targets a single web product`, 'Standard authentication and hosting are available'],
    risks: [
      { description: 'Scope may be larger than the story suggests', impact: level },
      { description: 'Integration with existing systems is not described', impact: 'medium' },
    ],
    openQuestions: [
      { id: qid(1), question: 'What is the exact acceptance scope for the first release?', why: 'Drives task sizing', blocking, suggestedOwner: 'product' },
      { id: qid(2), question: 'Which existing systems must this integrate with?', why: 'Affects backend effort', blocking: false, suggestedOwner: 'backend' },
      { id: qid(3), question: 'Are there design mockups or brand constraints?', why: 'Affects frontend effort', blocking: false, suggestedOwner: 'design' },
    ],
    uncertaintyLevel: level,
  };
}

function decompose(story: string): { tasks: Task[] } {
  const topic = story.split(/\s+/).slice(0, 6).join(' ');
  const secure = SECURE.test(story);
  const mk = (n: number, title: string, role: Role, dependsOn: number[], ac: string): Task => ({
    id: tid(n),
    title,
    description: `${title} for: ${topic}`,
    role,
    dependsOn: dependsOn.map(tid),
    acceptanceCriteria: [ac],
  });
  const tasks = [
    mk(1, 'Design API contract and data model', 'backend', [], 'Contract documented and reviewed'),
    mk(2, 'Implement backend endpoints', 'backend', [1], 'Endpoints return the documented responses'),
    mk(3, 'Build user interface', 'frontend', [], 'Screens match the agreed flow'),
    mk(4, 'Integrate frontend with API', 'frontend', [2, 3], 'Main flow works end to end'),
  ];
  if (secure) tasks.push(mk(5, 'Harden authentication and input validation', 'backend', [2], 'No known auth bypass'));
  tasks.push(mk(tasks.length + 1, 'Write automated and exploratory tests', 'qa', [4, ...(secure ? [5] : [])], 'Critical paths covered'));
  return { tasks };
}

const BASE: Record<string, number> = { frontend: 8, backend: 10, qa: 6 };

function estimate(tasks: Task[], risks: Discovery['risks']): { estimates: Estimate[] } {
  const confidence = risks.some((r) => r.impact === 'high') ? 'low' : 'medium';
  return {
    estimates: tasks.map((t) => {
      const likely = BASE[t.role] ?? 8;
      return { taskId: t.id, optimisticH: likely / 2, likelyH: likely, pessimisticH: likely * 2, confidence };
    }),
  };
}

const rolesOf = (tasks: Task[]): Role[] => [...new Set(tasks.map((t) => t.role))];

function specs(tasks: Task[]): { devSpecs: unknown[] } {
  return {
    devSpecs: rolesOf(tasks).map((role) => {
      const mine = tasks.filter((t) => t.role === role);
      return {
        role,
        summary: `${role} scope: ${mine.map((t) => t.title).join('; ')}`,
        taskIds: mine.map((t) => t.id),
        technicalNotes: [`Keep ${role} changes small and independently testable`],
        definitionOfDone: mine.flatMap((t) => t.acceptanceCriteria),
      };
    }),
  };
}

function team(tasks: Task[]): { team: unknown[] } {
  return {
    team: rolesOf(tasks).map((role) => {
      const n = tasks.filter((t) => t.role === role).length;
      return {
        role,
        seniority: n >= 2 ? 'senior' : 'mid',
        allocation: Math.min(1, 0.25 * n + 0.25),
        reason: `${n} task(s) require ${role} skills`,
      };
    }),
  };
}

/** Deterministic, offline provider. Heuristic and keyword-based; always schema-valid. */
export class MockProvider implements LLMProvider {
  readonly name = 'mock';
  readonly model = 'mock-1';

  async generate(req: GenerateRequest): Promise<unknown> {
    const s = req.input as Slice;
    switch (req.agent) {
      case 'discovery':
        return discovery(s.story);
      case 'decomposer':
        return decompose(s.story);
      case 'estimator':
        return estimate(s.tasks, s.risks);
      case 'specWriter':
        return specs(s.tasks);
      case 'team':
        return team(s.tasks);
    }
  }
}
