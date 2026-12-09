import { describe, expect, it } from 'vitest';
import {
  AgentStateSchema,
  DevSpecSchema,
  EstimateSchema,
  PlanSchema,
  RunSchema,
  StoryInputSchema,
  TaskSchema,
  TeamMemberSchema,
} from '../src/schemas';
import { makePlan, task } from './fixtures';

describe('StoryInputSchema', () => {
  it('accepts a valid story and trims whitespace', () => {
    const parsed = StoryInputSchema.parse({ story: '   Users can share reports with their team   ' });
    expect(parsed.story).toBe('Users can share reports with their team');
  });

  it('rejects stories shorter than 20 characters', () => {
    expect(StoryInputSchema.safeParse({ story: 'too short' }).success).toBe(false);
  });

  it('rejects stories longer than 8000 characters', () => {
    expect(StoryInputSchema.safeParse({ story: 'x'.repeat(8001) }).success).toBe(false);
  });
});

describe('entity schemas', () => {
  it('rejects unknown roles and malformed ids', () => {
    expect(TaskSchema.safeParse({ ...task({ id: 'T-001' }), role: 'wizard' }).success).toBe(false);
    expect(TaskSchema.safeParse(task({ id: 'task-1' })).success).toBe(false);
  });

  it('requires at least one acceptance criterion', () => {
    expect(TaskSchema.safeParse(task({ id: 'T-001', acceptanceCriteria: [] })).success).toBe(false);
  });

  it('requires positive estimates', () => {
    const base = { taskId: 'T-001', optimisticH: 1, likelyH: 2, pessimisticH: 3, confidence: 'low' };
    expect(EstimateSchema.safeParse(base).success).toBe(true);
    expect(EstimateSchema.safeParse({ ...base, likelyH: 0 }).success).toBe(false);
  });

  it('bounds team allocation to (0, 1]', () => {
    const base = { role: 'qa', seniority: 'mid', reason: 'Quality' };
    expect(TeamMemberSchema.safeParse({ ...base, allocation: 1 }).success).toBe(true);
    expect(TeamMemberSchema.safeParse({ ...base, allocation: 0 }).success).toBe(false);
    expect(TeamMemberSchema.safeParse({ ...base, allocation: 1.5 }).success).toBe(false);
  });

  it('requires a definition of done in dev specs', () => {
    const spec = { role: 'qa', summary: 's', taskIds: [], technicalNotes: [], definitionOfDone: [] };
    expect(DevSpecSchema.safeParse(spec).success).toBe(false);
  });

  it('parses a complete plan', () => {
    expect(PlanSchema.safeParse(makePlan()).success).toBe(true);
  });

  it('parses agent state and a run', () => {
    expect(AgentStateSchema.safeParse({ name: 'discovery', status: 'queued', attempts: 0 }).success).toBe(true);
    const run = {
      id: 'run-1',
      status: 'completed',
      input: { story: 'Users can share reports with their team' },
      agents: [{ name: 'team', status: 'completed', attempts: 1 }],
      plan: makePlan(),
      createdAt: '2026-12-09T16:00:00.000Z',
      updatedAt: '2026-12-09T16:00:05.000Z',
    };
    expect(RunSchema.safeParse(run).success).toBe(true);
    expect(RunSchema.safeParse({ ...run, status: 'exploded' }).success).toBe(false);
  });
});
