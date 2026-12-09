import {
  computeTotals,
  detectCycle,
  validatePlan,
  type EmitEvent,
  type Plan,
  type PlanPipeline,
  type StoryInput,
  type Totals,
  type Violation,
} from '@s2p/shared';
import { decomposerAgent, discoveryAgent, estimatorAgent, specWriterAgent, teamAgent } from './agents';
import type { LLMProvider } from './providers/types';
import { runAgent } from './run-agent';

export class PlanInvalidError extends Error {
  readonly violations: Violation[];

  constructor(violations: Violation[]) {
    super(`Plan violates invariants: ${violations.map((v) => `${v.code} ${v.message}`).join('; ')}`);
    this.name = 'PlanInvalidError';
    this.violations = violations;
  }
}

export interface PipelineOptions {
  provider: LLMProvider;
  now?: () => Date;
}

const EMPTY_TOTALS: Totals = { expectedHours: 0, optimisticHours: 0, pessimisticHours: 0, byRole: {}, criticalPathHours: 0 };

/** Tier 0 discovery -> tier 1 decomposer -> tier 2 (estimator | specWriter | team) -> assembler. */
export function createPipeline({ provider, now = () => new Date() }: PipelineOptions): PlanPipeline {
  return {
    async run(input: StoryInput, emit: EmitEvent): Promise<Plan> {
      const deps = { provider, emit, now };
      const discovery = await runAgent(discoveryAgent, { input }, deps);
      const { tasks } = await runAgent(decomposerAgent, { input, discovery }, deps);
      const ctx = { input, discovery, tasks };
      const [{ estimates }, { devSpecs }, { team }] = await Promise.all([
        runAgent(estimatorAgent, ctx, deps),
        runAgent(specWriterAgent, ctx, deps),
        runAgent(teamAgent, ctx, deps),
      ]);

      // A cyclic graph cannot be totalled; validatePlan reports it as I2.
      const totals = detectCycle(tasks) ? EMPTY_TOTALS : computeTotals(tasks, estimates);
      const plan: Plan = {
        discovery,
        tasks,
        estimates,
        devSpecs,
        team,
        totals,
        meta: { provider: provider.name, model: provider.model, generatedAt: now().toISOString() },
      };
      const result = validatePlan(plan, { ambiguous: discovery.uncertaintyLevel !== 'low' });
      if (!result.ok) throw new PlanInvalidError(result.violations);
      return plan;
    },
  };
}
