import { z } from 'zod';

export const ROLES = ['frontend', 'backend', 'qa', 'devops', 'design', 'data', 'security', 'mobile'] as const;
export const RoleSchema = z.enum(ROLES);
export type Role = z.infer<typeof RoleSchema>;

const LevelSchema = z.enum(['low', 'medium', 'high']);
export type Level = z.infer<typeof LevelSchema>;

export const StoryInputSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  story: z.string().trim().min(20).max(8000),
  context: z.string().trim().max(4000).optional(),
});
export type StoryInput = z.infer<typeof StoryInputSchema>;

export const OpenQuestionSchema = z.object({
  id: z.string().regex(/^Q-\d{3}$/),
  question: z.string().min(1),
  why: z.string().min(1),
  blocking: z.boolean(),
  suggestedOwner: z.union([z.literal('product'), RoleSchema]),
});
export type OpenQuestion = z.infer<typeof OpenQuestionSchema>;

export const DiscoverySchema = z.object({
  assumptions: z.array(z.string().min(1)),
  risks: z.array(z.object({ description: z.string().min(1), impact: LevelSchema })),
  openQuestions: z.array(OpenQuestionSchema),
  uncertaintyLevel: LevelSchema,
});
export type Discovery = z.infer<typeof DiscoverySchema>;

export const TaskSchema = z.object({
  id: z.string().regex(/^T-\d{3}$/),
  title: z.string().min(1),
  description: z.string().min(1),
  role: RoleSchema,
  dependsOn: z.array(z.string()),
  acceptanceCriteria: z.array(z.string().min(1)).min(1),
});
export type Task = z.infer<typeof TaskSchema>;

export const EstimateSchema = z.object({
  taskId: z.string().regex(/^T-\d{3}$/),
  optimisticH: z.number().positive(),
  likelyH: z.number().positive(),
  pessimisticH: z.number().positive(),
  confidence: LevelSchema,
});
export type Estimate = z.infer<typeof EstimateSchema>;

export const DevSpecSchema = z.object({
  role: RoleSchema,
  summary: z.string().min(1),
  taskIds: z.array(z.string()),
  technicalNotes: z.array(z.string()),
  definitionOfDone: z.array(z.string().min(1)).min(1),
});
export type DevSpec = z.infer<typeof DevSpecSchema>;

export const TeamMemberSchema = z.object({
  role: RoleSchema,
  seniority: z.enum(['junior', 'mid', 'senior']),
  allocation: z.number().gt(0).max(1),
  reason: z.string().min(1),
});
export type TeamMember = z.infer<typeof TeamMemberSchema>;

export const TotalsSchema = z.object({
  expectedHours: z.number(),
  optimisticHours: z.number(),
  pessimisticHours: z.number(),
  byRole: z.record(z.string(), z.number()),
  criticalPathHours: z.number(),
});
export type Totals = z.infer<typeof TotalsSchema>;

export const PlanSchema = z.object({
  discovery: DiscoverySchema,
  tasks: z.array(TaskSchema),
  estimates: z.array(EstimateSchema),
  devSpecs: z.array(DevSpecSchema),
  team: z.array(TeamMemberSchema),
  totals: TotalsSchema,
  meta: z.object({ provider: z.string(), model: z.string(), generatedAt: z.string() }),
});
export type Plan = z.infer<typeof PlanSchema>;

export const AGENT_NAMES = ['discovery', 'decomposer', 'estimator', 'specWriter', 'team'] as const;
export const AgentNameSchema = z.enum(AGENT_NAMES);
export type AgentName = z.infer<typeof AgentNameSchema>;

export const AgentStateSchema = z.object({
  name: AgentNameSchema,
  status: z.enum(['queued', 'running', 'retrying', 'completed', 'failed']),
  attempts: z.number().int().nonnegative(),
  startedAt: z.string().optional(),
  endedAt: z.string().optional(),
  error: z.string().optional(),
});
export type AgentState = z.infer<typeof AgentStateSchema>;

export const RunSchema = z.object({
  id: z.string(),
  status: z.enum(['queued', 'running', 'completed', 'failed']),
  input: StoryInputSchema,
  agents: z.array(AgentStateSchema),
  plan: PlanSchema.optional(),
  error: z.object({ code: z.string(), message: z.string() }).optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Run = z.infer<typeof RunSchema>;
