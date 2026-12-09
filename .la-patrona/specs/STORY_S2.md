# STORY_S2 — Engine de agentes (pipeline, providers)

- **Execution profile**: Producer
- **Scope permitido**: `LLMProvider` (puerto), `AnthropicProvider` (tool-use JSON forzado, timeout, modelo por env), `MockProvider` (determinista, heurístico por palabras clave, devuelve salida válida para cualquier historia), 5 agentes con prompts en archivos separados, `Pipeline` por tiers (tier 2 en paralelo) que implementa `PlanPipeline`, reparación 1 vez con el error de zod, Loop Guard (2 intentos), emisión de eventos `agent.*`, Assembler (llama `computeTotals` + `validatePlan`).
- **Fuera de scope**: HTTP, persistencia, UI.

## Territory
```
owns:  apps/api/src/engine/**, apps/api/test/engine/**
reads: packages/shared/**
```

## Agent I/O Contract
- input: STORY_S2, SPEC §4-§6, `packages/shared/src`
- output: `createPipeline({provider, clock}): PlanPipeline` + tests
- Verification Command: `npm run typecheck -w apps/api && npx vitest run apps/api/test/engine`
- Risk: salida del modelo inválida o plan incoherente
- Stop Condition: contrato de S1 insuficiente -> [BLOCKER]

## Criterios de aceptación
- AC-S2-1: con MockProvider, el pipeline devuelve un Plan que pasa `validatePlan` para 3 historias distintas.
- AC-S2-2: si un provider devuelve JSON inválido 2 veces, el pipeline rechaza con `AgentFailedError{agent}`.
- AC-S2-3: tier 2 corre en paralelo (test con provider con latencia: tiempo total < suma).
- AC-S2-4: se emiten eventos started/completed/retrying/failed en orden.

## Functional Test Matrix
| AC | Estado | Riesgo | Escenario | Evidencia |
|----|--------|--------|-----------|-----------|
| AC-S2-1 | success | critical | FT-S2-01 | log vitest |
| AC-S2-2 | error / falla de dependencia | critical | FT-S2-02 | log vitest |
| AC-S2-3 | success | medium | FT-S2-03 | log vitest |
| AC-S2-4 | success / error | medium | FT-S2-04 | log vitest |

## Loop Guard
Máx. 2 intentos consecutivos sin avance verificable.

## Behavior Delta
ADDED: generación de plan a partir de historia.
