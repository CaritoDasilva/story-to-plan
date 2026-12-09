import { z, type ZodTypeAny } from 'zod';
import {
  DevSpecSchema,
  DiscoverySchema,
  EstimateSchema,
  TaskSchema,
  TeamMemberSchema,
  type AgentName,
  type Discovery,
  type StoryInput,
  type Task,
} from '@s2p/shared';
import { PROMPTS } from './prompts';

/** Data produced so far by earlier tiers. */
export interface AgentContext {
  input: StoryInput;
  discovery?: Discovery;
  tasks?: Task[];
}

export interface AgentDef<S extends ZodTypeAny = ZodTypeAny> {
  name: AgentName;
  system: string;
  schema: S;
  /** Fresh-context slice: only what this agent needs. */
  slice(ctx: AgentContext): unknown;
}

const def = <S extends ZodTypeAny>(name: AgentName, schema: S, slice: AgentDef<S>['slice']): AgentDef<S> => ({
  name,
  system: PROMPTS[name],
  schema,
  slice,
});

// Tier ordering guarantees discovery/tasks exist when later agents run.
export const discoveryAgent = def('discovery', DiscoverySchema, ({ input }) => ({
  story: input.story,
  context: input.context,
}));

export const decomposerAgent = def('decomposer', z.object({ tasks: z.array(TaskSchema).min(1) }), ({ input, discovery }) => ({
  story: input.story,
  discovery,
}));

export const estimatorAgent = def('estimator', z.object({ estimates: z.array(EstimateSchema) }), ({ tasks, discovery }) => ({
  tasks,
  risks: discovery?.risks,
}));

export const specWriterAgent = def('specWriter', z.object({ devSpecs: z.array(DevSpecSchema) }), ({ input, tasks }) => ({
  story: input.story,
  tasks,
}));

export const teamAgent = def('team', z.object({ team: z.array(TeamMemberSchema) }), ({ tasks, discovery }) => ({
  tasks,
  discovery,
}));

export const AGENTS = { discoveryAgent, decomposerAgent, estimatorAgent, specWriterAgent, teamAgent };
