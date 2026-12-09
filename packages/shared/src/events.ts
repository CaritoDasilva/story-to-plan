import type { AgentName, Plan, StoryInput } from './schemas';

export type RunEvent =
  | { type: 'agent.started'; agent: AgentName; at: string }
  | { type: 'agent.retrying'; agent: AgentName; attempt: number; reason: string; at: string }
  | { type: 'agent.completed'; agent: AgentName; at: string; durationMs: number }
  | { type: 'agent.failed'; agent: AgentName; at: string; error: string }
  | { type: 'run.completed'; at: string }
  | { type: 'run.failed'; at: string; error: { code: string; message: string } };

export type EmitEvent = (event: RunEvent) => void;

/** Port implemented by the engine (S2) and consumed by the HTTP layer (S3). */
export interface PlanPipeline {
  run(input: StoryInput, emit: EmitEvent): Promise<Plan>;
}

export class AgentFailedError extends Error {
  readonly agent: AgentName;

  constructor(agent: AgentName, message: string) {
    super(`Agent "${agent}" failed: ${message}`);
    this.name = 'AgentFailedError';
    this.agent = agent;
  }
}
