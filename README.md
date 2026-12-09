# Story-to-Plan

A multi-agent harness with a web UI. **Product pastes an ambiguous user story and gets, in one
screen, everything engineering needs to start:** discovery questions, tasks, three-point
estimates with totals and critical path, one spec per developer role, and the team to staff.
The result exports as Markdown or JSON to hand to the engineering team.

| Output | What Product sees |
|--------|-------------------|
| Discovery | Assumptions, risks and open questions (blocking ones flagged) |
| Tasks | Decomposed work with role, dependencies and acceptance criteria |
| Estimates | Optimistic / likely / pessimistic hours per task, PERT total, critical path |
| Developer specs | One spec per role: what to build, technical notes, definition of done |
| Team | Roles, seniority, allocation (FTE) and the reason each is needed |

- Product and technical spec: [SPEC.md](./SPEC.md)
- Orchestration plan and stories (la_patrona protocol): [.la-patrona/specs/EPIC_SPEC.md](./.la-patrona/specs/EPIC_SPEC.md)
- What was built, how it was checked, honest limits: [NOTES.md](./NOTES.md)

## Quick start

Requires Node 22+.

```bash
npm install
cp .env.example .env      # LLM_PROVIDER=mock works offline, no API key needed
npm run dev:api           # API on http://localhost:3001
npm run dev:web           # UI on http://localhost:5173 (proxies /api to the API)
```

Open the UI, press **Use sample story**, then **Generate plan**.

To use the real model set `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` in `.env`.

### Configuration

| Variable | Default | Purpose |
|----------|---------|---------|
| `LLM_PROVIDER` | `mock` | `mock` (offline, deterministic, generic output) or `anthropic` |
| `ANTHROPIC_API_KEY` | none | Required when `LLM_PROVIDER=anthropic` |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` | Model used by the Anthropic provider |
| `PORT` | `3001` | API port |
| `DATA_DIR` | unset | If set, runs are stored as JSON files there; otherwise in memory |
| `RUN_CONCURRENCY` | `2` | How many plans are generated at the same time |
| `LOG_REQUESTS` | `false` | `true` enables structured request logs tagged with `runId` |

## Screenshots

Captured automatically by the functional tests (`npm run e2e`) from the real app in Chrome.

| Step | Screenshot |
|------|------------|
| Empty form | ![Empty form](docs/screenshots/01-empty.png) |
| Story too short | ![Validation error](docs/screenshots/02-validation-error.png) |
| Plan at a glance + pipeline | ![Result summary](docs/screenshots/03-result-summary.png) |
| What we still need to know | ![Questions tab](docs/screenshots/04-tab-questions.png) |
| Work and time | ![Work and time tab](docs/screenshots/05-tab-work-and-time.png) |
| What each person builds | ![Per-person tab](docs/screenshots/06-tab-per-person.png) |
| Who we need | ![Team tab](docs/screenshots/07-tab-team.png) |

The UI is written for Product people, not engineers: plain words (days instead of hours and PERT,
"Answer this first" instead of blocking questions, "Full-time / 50% of their time" instead of FTE).

## Architecture

Three workspaces. `packages/shared` holds the contracts and the pure domain logic and is the only
thing the frontend and backend have in common.

```mermaid
flowchart LR
  subgraph Browser["Browser: apps/web (React + Vite)"]
    Form["StoryForm"]
    Hook["useRun hook"]
    Prog["PipelineProgress"]
    Tabs["ResultTabs"]
    Exp["ExportBar"]
    Form --> Hook
    Hook --> Prog
    Hook --> Tabs
    Hook --> Exp
  end

  subgraph API["Server: apps/api (Node 22 + Fastify)"]
    Routes["HTTP routes + SSE"]
    Svc["RunService"]
    Queue["JobQueue (in-process)"]
    Bus["EventBus (replay)"]
    Repo[("RunRepository: memory or JSON files")]
    Routes --> Svc
    Svc --> Queue
    Svc --> Bus
    Svc --> Repo
    Bus --> Routes
  end

  subgraph Engine["Engine: apps/api/src/engine"]
    Pipe["PlanPipeline (orchestrator, plain code)"]
    Agents["5 specialist agents"]
    Prov["LLMProvider port"]
    Pipe --> Agents --> Prov
  end

  Shared[["packages/shared: zod contracts, PERT, validatePlan, handoff"]]

  Hook -- "POST /api/runs, GET /api/runs/:id" --> Routes
  Routes -. "SSE agent events" .-> Hook
  Exp -- "GET export md or json" --> Routes
  Queue --> Pipe
  Prov --> Anthropic["AnthropicProvider (real model)"]
  Prov --> Mock["MockProvider (offline)"]

  Browser -.-> Shared
  API -.-> Shared
  Engine -.-> Shared
```

Design rules that keep it robust and scalable:

- **Ports and adapters.** `LLMProvider`, `RunRepository` and `JobQueue` are interfaces; the concrete adapters are chosen only in `apps/api/src/compose.ts`. Swapping the in-process queue for BullMQ/SQS or the file repository for a database does not touch the domain or the routes.
- **The model never does arithmetic.** Totals, per-role hours and the critical path are computed in code (`packages/shared`), and `validatePlan` checks invariants I1-I7 before a plan is returned.
- **Structured output everywhere.** Each agent answers JSON that is validated with zod. Invalid output gets one repair attempt with the validation error, then the run fails naming the agent (Loop Guard).
- **Stateless API process.** Run state goes through `RunRepository`, so more instances can run behind a load balancer once a shared repository and queue adapter exist.
- **Operational limits.** 64 KB body limit, rate limiting, typed error envelope `{ "error": { "code", "message" } }`, graceful shutdown that drains the queue.

## The agent pipeline

A plain-code orchestrator (the manager) dispatches specialist agents in tiers. Each agent gets a
fresh context with only the data it needs, never the whole conversation. Tier 2 runs in parallel.

```mermaid
flowchart LR
  S(["User story + optional context"]) --> D["Tier 0: DiscoveryAgent<br/>assumptions, risks, open questions"]
  D --> T["Tier 1: DecomposerAgent<br/>tasks, roles, dependencies"]
  T --> E["Tier 2: EstimatorAgent<br/>3-point hours per task"]
  T --> W["Tier 2: SpecWriterAgent<br/>one spec per role"]
  T --> M["Tier 2: TeamAgent<br/>roles, seniority, FTE"]
  E --> A["Assembler (code)<br/>PERT totals, critical path"]
  W --> A
  M --> A
  A --> V{"validatePlan<br/>invariants I1-I7"}
  V -- "ok" --> P(["Plan"])
  V -- "violations" --> F(["Run failed with details"])
```

## User flow

```mermaid
flowchart TD
  A(["Product opens the app"]) --> B["Pastes a story or uses the sample"]
  B --> C{"At least 20 characters?"}
  C -- "no" --> C1["Inline validation error"] --> B
  C -- "yes" --> D["Presses Generate plan"]
  D --> E["Watches each agent go queued, running, completed"]
  E --> F{"Run result"}
  F -- "failed" --> G["Sees which agent failed and why, edits the story, retries"] --> B
  F -- "completed" --> H["Reads the tabs: Discovery, Tasks and Estimates, Developer Specs, Team"]
  H --> I["Answers the blocking open questions with stakeholders"]
  I --> J["Exports the handoff: Markdown or JSON, or copies the Markdown"]
  J --> K(["Engineering team starts from specs, tasks and estimates"])
```

## What happens during one run

```mermaid
sequenceDiagram
  actor PM as Product
  participant UI as React UI
  participant API as Fastify API
  participant Q as JobQueue
  participant PL as PlanPipeline
  participant LLM as LLMProvider

  PM->>UI: Submit story
  UI->>API: POST /api/runs
  API->>API: Validate with StoryInputSchema
  API-->>UI: 202 runId
  UI->>API: GET /api/runs/:id/events (SSE)
  API->>Q: enqueue job
  Q->>PL: run(input, emit)
  PL->>LLM: DiscoveryAgent
  PL-->>API: agent.started / agent.completed
  API-->>UI: SSE event
  PL->>LLM: DecomposerAgent
  par Tier 2 in parallel
    PL->>LLM: EstimatorAgent
    PL->>LLM: SpecWriterAgent
    PL->>LLM: TeamAgent
  end
  PL->>PL: Compute totals, validatePlan
  PL-->>API: Plan
  API-->>UI: SSE run.completed
  UI->>API: GET /api/runs/:id
  API-->>UI: Run with plan
  PM->>UI: Export handoff
  UI->>API: GET /api/runs/:id/export?format=md
  API-->>UI: Markdown file
```

If the SSE connection drops, the UI falls back to polling `GET /api/runs/:id`.

## API reference

| Method | Path | Behaviour |
|--------|------|-----------|
| GET | `/api/health` | `{ "status": "ok" }` |
| POST | `/api/runs` | Body `{ story, title?, context? }`. `202 { runId }`, or `400 VALIDATION_ERROR` |
| GET | `/api/runs/:id` | The run with per-agent state and, when completed, the plan. `404 NOT_FOUND` |
| GET | `/api/runs/:id/events` | Server-sent events (`data: <RunEvent JSON>`): history first, then live |
| GET | `/api/runs/:id/export?format=md\|json` | Handoff document. `409 CONFLICT` until the run is completed |

Errors always look like `{ "error": { "code": "VALIDATION_ERROR", "message": "..." } }`
(codes: `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `INTERNAL`; a failed run carries
`AGENT_FAILED` or `INTERNAL` in its `error` field).

## Plan invariants

A plan is only returned if `validatePlan` finds none of these violations:

| Code | Rule |
|------|------|
| I1 | Task ids are unique and every dependency exists |
| I2 | The dependency graph has no cycles |
| I3 | Each task has exactly one estimate with optimistic <= likely <= pessimistic |
| I4 | Every role used by a task has exactly one developer spec and a team member |
| I5 | Every task appears in exactly one developer spec |
| I6 | Totals equal a recomputation from the estimates |
| I7 | An ambiguous story yields at least 3 open questions, at least 1 blocking |

## Testing

```bash
npm run typecheck
npm test          # every workspace enforces 100% statements, branches, functions and lines
npm run build
```

- `packages/shared`: domain maths, schemas, invariants and the Markdown handoff.
- `apps/api`: unit tests per module plus `test/acceptance.test.ts`, which feeds
  `fixtures/ambiguous-story.txt` through HTTP, queue, pipeline and export, and also checks that a
  failing model ends the run as `AGENT_FAILED`.
- `apps/web`: component and hook tests with a fake `fetch` and a fake `EventSource`.
- `e2e/functional.ts`: 5 browser functional tests (empty state, validation, full plan, every tab, export) that also produce the screenshots above. With the API (`LLM_PROVIDER=mock`) and `npm run dev:web` running: `CHROME_PATH=/usr/bin/google-chrome npm run e2e`.
- Only two bootstrap files are excluded from coverage: `apps/api/src/main.ts` and `apps/web/src/main.tsx`.

## Project layout

```
packages/shared    zod contracts + pure domain (PERT, critical path, validatePlan, handoff)
apps/api           Fastify API, SSE, job queue, repositories, agent engine, LLM providers
  src/engine       agents, prompts, pipeline, providers (anthropic, mock)
  src/http         app factory, run service, errors, server and shutdown
  src/infra        ports, in-memory and JSON-file repositories, queue, event bus
apps/web           React UI (Vite)
fixtures           the deliberately ambiguous story used by the acceptance test
.la-patrona        epic, stories, traceability: the plan this project was built from
conversations      the AI conversations for this assessment
```

## Known limits

- The `mock` provider is deterministic and generic; it proves the plumbing and the invariants, not the quality of the analysis. Real analysis needs `LLM_PROVIDER=anthropic`.
- The SSE event history lives in memory, so it does not survive an API restart (run state does, with `DATA_DIR`).
- Open questions are listed but cannot yet be answered in the UI to trigger a re-plan.
- No authentication or multi-tenancy, and no push to Jira, Linear or GitHub (the export format is the integration point).
