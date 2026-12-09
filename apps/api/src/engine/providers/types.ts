import type { ZodTypeAny } from 'zod';
import type { AgentName } from '@s2p/shared';

export interface GenerateRequest {
  agent: AgentName;
  system: string;
  prompt: string;
  /** Structured data slice for this agent (used by the deterministic mock). */
  input: unknown;
  schema: ZodTypeAny;
}

/** Port: returns raw JSON; callers validate it with the zod schema. */
export interface LLMProvider {
  readonly name: string;
  readonly model: string;
  generate(req: GenerateRequest): Promise<unknown>;
}
