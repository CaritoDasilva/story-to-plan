# Story-to-Plan: Product and Technical Spec

Status: **DRAFT, awaiting Owner approval** (gate G1 of the la_patrona protocol).
Stack: Node.js 22 + TypeScript (API), React + Vite + TypeScript (web), npm workspaces.

## 1. Problem and goal

Product teams write user stories that are vague or contain unknowns. Turning one into a
plan engineering can start on (questions to resolve, tasks, estimates, who is needed,
what each developer builds) takes several meetings.

**Story-to-Plan** is a multi-agent harness with a graphical interface. Product pastes a
story; an orchestrator dispatches specialist subagents; Product gets, in one screen:

1. **Discovery**: assumptions, risks and open questions (what must be answered before building).
2. **Tasks**: decomposed work, each with a role, dependencies and acceptance criteria.
3. **Estimates**: optimistic / likely / pessimistic hours per task, plus totals and critical path.
4. **Per-developer specs**: one spec per role listing what that developer builds and when it is done.
5. **Team**: the roles and seniority needed, with allocation and reason.

Then Product exports a **handoff** (Markdown or JSON) and passes it to the engineering team.

## 2. Users and main flow

User: Product manager / owner. No terminal, no prompts.

1. Opens the web app, pastes a story (+ optional context), presses **Generate plan**.
2. Sees live progress per agent (queued, running, done, failed, retrying).
3. Reads the result in tabs (Discovery, Tasks and Estimates, Developer Specs, Team).
4. Presses **Export handoff** (download `.md` or `.json`, or copy).

## 3. Non-goals (for the 30-minute build)

- No auth, multi-tenant accounts or billing.
- No Jira/Linear/GitHub push (the export format is designed so this is an adapter later).
- No interactive answering of open questions with re-planning (listed as a next step).
- No database; in-memory + JSON-file repository behind an interface.

## 4. Architecture (ports and adapters)

```
story-to-plan/
  packages/shared   zod schemas, types, pure invariants + totals (no I/O)
  apps/api          Fastify HTTP + SSE; engine (agents, pipeline); adapters
  apps/web          React UI (Vite)
  .la-patrona/      la_patrona specs, stories, run state (process evidence)
  conversations/    AI conversation exports required by the assessment
  SPEC.md  NOTES.md  README.md
```

Rules that keep it robust and scalable:

- **Domain is pure.** `packages/shared` has the contracts and the deterministic maths
  (PERT, totals, critical path, cycle detection). The LLM never computes totals.
- **Ports:** `LLMProvider`, `RunRepository`, `JobQueue`, `Clock/IdGenerator`.
  **Adapters:** `AnthropicProvider` and `MockProvider`; `InMemoryRunRepository` and
  `JsonFileRunRepository`; `InProcessJobQueue` (bounded concurrency, swappable for BullMQ/SQS).
- **Stateless API process.** All run state goes through `RunRepository`, so API instances can scale horizontally once a shared repository/queue adapter exists.
- **Structured output everywhere.** Each agent returns JSON validated by zod. On a
  validation failure: one repair attempt with the error message, then the agent fails
  (Loop Guard: max 2 attempts). A failed agent fails the run with a clear error, never a partial silent plan.
- **Timeouts, body-size limit, rate limit, request validation, typed error envelope**
  `{ "error": { "code", "message" } }`, structured logs with `runId`.
- **No secrets in the repo.** `ANTHROPIC_API_KEY` from env; `.env.example` committed.

## 5. Agent pipeline (manager / specialists)

The orchestrator (PL) is plain code, not an LLM. Each specialist gets a **fresh context**:
only the slice of data it needs, never the whole chat history.

| Tier | Agent | Input | Output |
|------|-------|-------|--------|
| 0 | **DiscoveryAgent** | story, context | assumptions, risks, openQuestions, uncertaintyLevel |
| 1 | **DecomposerAgent** | story, discovery | tasks (id, title, role, dependsOn, acceptanceCriteria) |
| 2 (parallel) | **EstimatorAgent** | tasks, discovery risks | optimistic/likely/pessimistic hours + confidence per task |
| 2 (parallel) | **SpecWriterAgent** | story, tasks | one DevSpec per role present in tasks |
| 2 (parallel) | **TeamAgent** | tasks, discovery | team members (role, seniority, allocation, reason) |
| post | **Assembler** (code) | all outputs | Plan with deterministic totals + invariant check |

Events emitted per agent: `agent.started`, `agent.retrying`, `agent.completed`,
`agent.failed`, then `run.completed` or `run.failed`. These feed the SSE stream and the UI.

## 6. Data contracts (in `packages/shared`)

```ts
Role = 'frontend'|'backend'|'qa'|'devops'|'design'|'data'|'security'|'mobile'
StoryInput   { title?: string; story: string /*20..8000 chars*/; context?: string /*<=4000*/ }
OpenQuestion { id: 'Q-001'; question; why; blocking: boolean; suggestedOwner: 'product'|Role }
Discovery    { assumptions: string[]; risks: {description; impact:'low'|'medium'|'high'}[];
               openQuestions: OpenQuestion[]; uncertaintyLevel: 'low'|'medium'|'high' }
Task         { id: 'T-001'; title; description; role: Role; dependsOn: string[]; acceptanceCriteria: string[] }
Estimate     { taskId; optimisticH; likelyH; pessimisticH; confidence: 'low'|'medium'|'high' }
DevSpec      { role: Role; summary; taskIds: string[]; technicalNotes: string[]; definitionOfDone: string[] }
TeamMember   { role: Role; seniority: 'junior'|'mid'|'senior'; allocation: number /*0..1 FTE*/; reason }
Plan         { discovery; tasks; estimates; devSpecs; team;
               totals: { expectedHours; optimisticHours; pessimisticHours; byRole; criticalPathHours };
               meta: { provider; model; generatedAt } }
Run          { id; status: 'queued'|'running'|'completed'|'failed'; input; agents: AgentState[];
               plan?: Plan; error?: {code; message}; createdAt; updatedAt }
```

PERT expected hours per task: `(optimistic + 4*likely + pessimistic) / 6`, computed in code.

## 7. HTTP API (apps/api)

| Method | Path | Behaviour |
|--------|------|-----------|
| GET | `/api/health` | `{status:'ok'}` |
| POST | `/api/runs` | validate `StoryInput`; create run; enqueue; `202 {runId}` |
| GET | `/api/runs/:id` | current `Run` (404 if unknown) |
| GET | `/api/runs/:id/events` | SSE stream of agent events (replays past events first) |
| GET | `/api/runs/:id/export?format=md\|json` | handoff document (409 if not completed) |

## 8. Web UI (apps/web)

Single page, three zones: **Story form** (textarea, optional context, Generate button,
sample-story button), **Pipeline progress** (one row per agent with status, attempts,
duration, error), **Result tabs** (Discovery, Tasks and Estimates, Developer Specs, Team)
plus **Export handoff**. States handled: empty, validation error, loading, running,
agent failed, run failed, completed. Accessible (labels, focus, keyboard) and responsive.

## 9. Acceptance criteria

- **AC-1** Given an ambiguous story, the run completes and returns all five outputs.
- **AC-2** Every plan satisfies the invariants below (checked by code, not by eye).
- **AC-3** If an agent returns invalid JSON twice, the run ends `failed` with the agent name in the error.
- **AC-4** The UI shows live progress and renders the result; export downloads Markdown containing all five sections.
- **AC-5** `npm test` passes offline (MockProvider), with no API key.

**Plan invariants (pure function `validatePlan`):**

- I1: every task has a valid `role`, a unique `id`, and `dependsOn` ids that exist.
- I2: dependency graph is acyclic.
- I3: every task has exactly one estimate and `optimistic <= likely <= pessimistic`, all > 0.
- I4: every role used by a task has exactly one DevSpec and at least one TeamMember.
- I5: every task id appears in exactly one DevSpec.
- I6: `totals` equal values recomputed from estimates (within 0.01).
- I7: an ambiguous story yields at least 3 open questions, at least 1 blocking.

## 10. How we verify (maps to the assessment question)

1. **Automated acceptance test** (`apps/api/test/acceptance.test.ts`): feeds the fixture
   `fixtures/ambiguous-story.txt` ("Users should be able to share reports with their team so we are more collaborative") through the full pipeline with MockProvider and asserts AC-1, AC-2, AC-3, AC-5.
2. **Unit tests** for PERT/totals/critical path/cycle detection and the schemas.
3. **UI smoke test**: component test for the result tabs + a manual run in the browser.
4. **Optional live check**: same fixture with `LLM_PROVIDER=anthropic` and a real key, reviewed by a human.

## 11. Assumptions to confirm (Owner)

1. Repo: public `CaritoDasilva/story-to-plan`.
2. Default LLM provider is Anthropic (model `claude-sonnet-5-5`, overridable by `ANTHROPIC_MODEL`); MockProvider is for tests and offline demo and its output is canned/heuristic, not real analysis.
3. Fastify for the API; Vite for the web; Vitest for tests; zod for validation.
4. Process deviation from la_patrona because of the 30-minute limit: one commit per story on `main` (no branch/PR per story); subagents work in disjoint folders in one working tree.

## 12. Time plan (30 min total)

| Slot | Work |
|------|------|
| 0-8 | Spec, repo, la_patrona stories (this document) |
| 8-22 | Tier 1 in parallel: engine (S2), HTTP + persistence (S3), web UI (S4) after tier 0 contracts (S1) |
| 22-27 | Integration + acceptance test (S5) |
| 27-30 | NOTES.md, conversations export, final push |

Cut line if time runs short: drop JsonFileRepository and the optional live check; keep S1, S2, S3, S4 minimal and S5 acceptance test.
