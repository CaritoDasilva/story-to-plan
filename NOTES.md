# NOTES

## What will I build?

A harness that turns an ambiguous user story into a plan engineering can start on. A web
interface lets a non-technical Product person paste the story; an orchestrator dispatches
specialist subagents (discovery, task decomposition, estimation, per-developer specs, team
composition) and returns the whole discovery, the tasks, the time estimates, and the handoff
for the engineering team.

Stack: Node.js 22 + TypeScript on the backend (Fastify), React + Vite on the frontend, a shared
TypeScript package with the contracts and the domain maths.

## What must work at the end?

Given a user story, it must give me the development time estimates, the possible tasks,
clarifying questions, the defined specs for each developer, and the team members we will need to
involve. Product can export that as a handoff for the engineering team.

## How will I check it?

By giving it a user story with uncertainty about building a product and confirming it generates
the expected output. This is automated in `apps/api/test/acceptance.test.ts`, which feeds
`fixtures/ambiguous-story.txt` ("As a user I want to share reports with my team so that we are more
collaborative.") through HTTP, queue, pipeline and export, and asserts:

- the run completes and all five agents are `completed`;
- the plan satisfies the invariants I1-I7 (see `SPEC.md` section 9 and `packages/shared/src/validate.ts`),
  including at least 3 open questions with at least 1 blocking for an ambiguous story;
- the JSON export parses as a `Plan` and the Markdown export has the five sections;
- a model that returns invalid JSON ends the run as `failed` with code `AGENT_FAILED` naming the agent.

## Results of the checks

Run at the end of the session (`npm run typecheck && npm test && npm run build`):

| Workspace | Tests | Coverage (statements / branches / functions / lines) |
|-----------|-------|------------------------------------------------------|
| `packages/shared` | 54 | 100 / 100 / 100 / 100 |
| `apps/api` | 85 (includes the acceptance test) | 100 / 100 / 100 / 100 |
| `apps/web` | 44 | 100 / 100 / 100 / 100 |

Every workspace enforces the 100% threshold in `vitest.config.ts`, so `npm test` fails if coverage drops.
Excluded from coverage: only the two bootstrap files `apps/api/src/main.ts` and `apps/web/src/main.tsx`
(and type-only files, which have no executable code).

I also ran the real server (`LLM_PROVIDER=mock`), posted the fixture story with `curl`, polled the run to
`completed` and downloaded the Markdown export.

Functional tests in a real browser (`npm run e2e`, 5 passing): empty state, validation error for a short story,
full plan from the sample story (summary, pipeline steps, all done), content of each of the four tabs, and
the Markdown export. They write the screenshots in `docs/screenshots/` used by the README. The UI was
rewritten in plain language because its user is a non-technical Product person.

## Honest limits

- **The mock provider is not real analysis.** It is deterministic and generic (the open questions it
  produces are not tailored to the story). It proves the plumbing, the contracts and the invariants.
  The Anthropic provider is unit-tested with a fake client only: I had no API key in this session, so it
  has **not** been run against the live API, and I have not judged the quality of real model output.
- The browser functional tests (`e2e/functional.ts`) run against the mock provider only, so they prove the
  UI shows a full plan and exports it, not that real model output reads well.
- SSE event history is kept in memory (it is lost on restart; run state persists with `DATA_DIR`).
- Open questions are shown but cannot yet be answered in the UI to trigger a re-plan.
- No authentication, multi-tenancy, or push to Jira/Linear/GitHub.

## Key decisions

- **The orchestrator is plain code, not an LLM.** Agents run in tiers (discovery, decomposer, then
  estimator + spec writer + team in parallel), each with a fresh context that only contains its input slice.
- **The model never does arithmetic.** Totals, per-role hours and the critical path are computed in
  `packages/shared`; `validatePlan` rejects inconsistent plans instead of returning them.
- **Ports and adapters** (`LLMProvider`, `RunRepository`, `JobQueue`) with the adapters chosen only in
  `apps/api/src/compose.ts`, so scaling out means writing an adapter, not rewriting the domain.
- **Bounded retries.** Invalid agent output gets one repair attempt, then the run fails naming the agent.
- **Strict TypeScript** (`strict`, `noUncheckedIndexedAccess`) and zod validation at every boundary.

## How AI was used

The work was done with Claude (Claude Code harness) using the `la_patrona` orchestration protocol from
this author's own plugin repo: spec first (`SPEC.md`), then an epic and five stories with territories and
verification commands in `.la-patrona/specs/`. After the spec was approved by the owner, shared contracts were
built first, then three subagents with limited context built the engine, the HTTP API and the UI in parallel,
each in its own territory with its own tests. I reviewed each result by re-running its tests and coverage
myself, wired the pieces together, and ran the acceptance test and a live smoke test.

Commits are small and atomic (one cohesive unit plus its tests each), pushed progressively, with a
Co-Authored-By trailer for the AI. Process deviations from the protocol, decided because of the 30-minute
limit: one commit per unit directly on `main` instead of a branch and PR per story.

The conversations with the AI are in `conversations/`.

## Next steps

1. Run the pipeline against the real Anthropic API and review prompt quality on several real stories.
2. Let Product answer open questions in the UI and re-plan.
3. Replace the in-process queue and file repository with BullMQ/SQS and a database for multi-instance deployments.
4. Add integrations (Jira, Linear, GitHub issues) on top of the JSON export.
