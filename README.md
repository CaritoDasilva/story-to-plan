# Story-to-Plan

A multi-agent harness with a web UI. Paste an ambiguous user story and get, in one screen:
discovery (assumptions, risks, open questions), tasks, three-point estimates with totals and
critical path, one spec per developer role, and the team you need. Export the handoff as
Markdown or JSON for engineering.

- Product and technical spec: [SPEC.md](./SPEC.md)
- Orchestration plan and stories (la_patrona protocol): [.la-patrona/specs/EPIC_SPEC.md](./.la-patrona/specs/EPIC_SPEC.md)
- What was built, how it was checked, limits: [NOTES.md](./NOTES.md)

## Run it

Requires Node 22+.

```bash
npm install
cp .env.example .env      # LLM_PROVIDER=mock works offline, no API key needed
npm run dev:api           # http://localhost:3001
npm run dev:web           # http://localhost:5173 (proxies /api to the API)
```

Use the real model by setting `LLM_PROVIDER=anthropic` and `ANTHROPIC_API_KEY` (model defaults to
`claude-sonnet-5-5`, override with `ANTHROPIC_MODEL`). Set `DATA_DIR=./data` to keep runs on disk.

## Check it

```bash
npm run typecheck
npm test          # unit + acceptance tests, 100% coverage gate in every workspace
npm run build
```

The acceptance test (`apps/api/test/acceptance.test.ts`) feeds `fixtures/ambiguous-story.txt`
through the full HTTP -> pipeline stack and asserts the plan invariants I1-I7 from the spec.

## Layout

```
packages/shared   zod contracts + pure domain (PERT, critical path, validatePlan, handoff)
apps/api          Fastify API, SSE, job queue, repositories, agent engine and LLM providers
apps/web          React UI (Vite)
```
