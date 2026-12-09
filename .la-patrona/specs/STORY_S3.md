# STORY_S3 — API HTTP, SSE, cola y persistencia

- **Execution profile**: Producer
- **Scope permitido**: Fastify app factory `buildApp(deps)`, rutas SPEC §7, validación con zod, error envelope, límite de body (64 KB), rate limit simple, `InProcessJobQueue` (concurrencia configurable), `InMemoryRunRepository`, `JsonFileRunRepository`, bus de eventos por run con replay para SSE, `main.ts` (lee env: PORT, LLM_PROVIDER, DATA_DIR), logging con `runId`, apagado ordenado.
- **Fuera de scope**: lógica de agentes (usa el puerto `PlanPipeline`; en tests, un stub).

## Territory
```
owns:  apps/api/src/http/**, apps/api/src/infra/**, apps/api/src/main.ts, apps/api/package.json, apps/api/tsconfig.json, apps/api/test/http/**
reads: packages/shared/**
```

## Agent I/O Contract
- input: STORY_S3, SPEC §4, §7, `packages/shared/src`
- output: `buildApp(deps)` testeable con `app.inject` + tests
- Verification Command: `npm run typecheck -w apps/api && npx vitest run apps/api/test/http`
- Risk: fugas de conexiones SSE, carreras en repositorio
- Stop Condition: puerto `PlanPipeline` ambiguo -> [BLOCKER]

## Criterios de aceptación
- AC-S3-1: POST con story válida -> 202 y `runId`; inválida -> 400 con envelope.
- AC-S3-2: GET run inexistente -> 404; export de run no completado -> 409.
- AC-S3-3: SSE reproduce eventos pasados y cierra al terminar el run.
- AC-S3-4: export `md` contiene las cinco secciones; `json` valida contra el schema `Plan`.

## Functional Test Matrix
| AC | Estado | Riesgo | Escenario | Evidencia |
|----|--------|--------|-----------|-----------|
| AC-S3-1 | success / error | critical | FT-S3-01 | log vitest |
| AC-S3-2 | error / empty | medium | FT-S3-02 | log vitest |
| AC-S3-3 | success / loading | critical | FT-S3-03 | log vitest |
| AC-S3-4 | success | critical | FT-S3-04 | log vitest |

## Loop Guard
Máx. 2 intentos consecutivos sin avance verificable.

## Behavior Delta
ADDED: API de runs y export.
