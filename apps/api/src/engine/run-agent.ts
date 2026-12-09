import { z, type ZodTypeAny } from 'zod';
import { AgentFailedError, type EmitEvent } from '@s2p/shared';
import type { AgentContext, AgentDef } from './agents';
import type { LLMProvider } from './providers/types';

export interface RunAgentDeps {
  provider: LLMProvider;
  emit: EmitEvent;
  now: () => Date;
}

const reasonOf = (e: unknown): string => (e instanceof Error ? e.message : String(e));

/** Runs one agent with Loop Guard: 2 attempts max, the 2nd one gets the validation error. */
export async function runAgent<S extends ZodTypeAny>(
  agent: AgentDef<S>,
  ctx: AgentContext,
  { provider, emit, now }: RunAgentDeps,
): Promise<z.infer<S>> {
  const startedAt = now();
  emit({ type: 'agent.started', agent: agent.name, at: startedAt.toISOString() });
  const input = agent.slice(ctx);
  const basePrompt = JSON.stringify(input);

  const attempt = async (prompt: string): Promise<z.infer<S>> => {
    const raw = await provider.generate({ agent: agent.name, system: agent.system, prompt, input, schema: agent.schema });
    return agent.schema.parse(typeof raw === 'string' ? JSON.parse(raw) : raw);
  };

  let result: z.infer<S>;
  try {
    result = await attempt(basePrompt);
  } catch (first) {
    const reason = reasonOf(first);
    emit({ type: 'agent.retrying', agent: agent.name, attempt: 2, reason, at: now().toISOString() });
    try {
      result = await attempt(`${basePrompt}\n\nYour previous answer was invalid: ${reason}\nFix it and answer again.`);
    } catch (second) {
      const message = reasonOf(second);
      emit({ type: 'agent.failed', agent: agent.name, error: message, at: now().toISOString() });
      throw new AgentFailedError(agent.name, message);
    }
  }
  const end = now();
  emit({ type: 'agent.completed', agent: agent.name, at: end.toISOString(), durationMs: end.getTime() - startedAt.getTime() });
  return result;
}
