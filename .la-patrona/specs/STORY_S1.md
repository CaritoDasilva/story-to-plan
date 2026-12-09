# STORY_S1 — Contratos compartidos y dominio puro

- **Execution profile**: Fullstack
- **Branch**: main (desviación aprobada en SPEC §11.4)
- **Scope permitido**: workspace raíz (npm workspaces, tsconfig base, vitest), `packages/shared`: schemas zod y tipos (SPEC §6), tipos de evento, puerto `PlanPipeline`, `computeTotals` (PERT, byRole, camino crítico), `detectCycle`, `validatePlan` (I1-I7), `renderHandoffMarkdown(plan)`.
- **Fuera de scope**: HTTP, LLM, UI.

## Territory
```
owns:  packages/shared/**, package.json, tsconfig.base.json, .gitignore, .env.example
reads: SPEC.md
```

## Agent I/O Contract
- input: SPEC.md §4, §6, §9
- output: paquete `@s2p/shared` compilable + tests; checkpoint
- Verification Command: `npm run typecheck -w packages/shared && npm test -w packages/shared`
- Risk: contrato mal definido bloquea S2/S3/S4
- Stop Condition: cambio que obligue a alterar SPEC §6 -> [BLOCKER] al PL

## Implementation Intent
- Purpose: fijar el contrato único que consumen todos.
- Files to touch: ver owns. Out of scope: lógica de agentes.
- Assumptions: Node 22, TS estricto, ESM.

## Criterios de aceptación
- AC-S1-1: schemas rechazan story < 20 caracteres y roles inválidos.
- AC-S1-2: `computeTotals` coincide con cálculo manual (PERT, camino crítico).
- AC-S1-3: `validatePlan` detecta cada violación I1-I7 con un test dedicado.

## Functional Test Matrix
| AC | Estado | Riesgo | Escenario | Evidencia |
|----|--------|--------|-----------|-----------|
| AC-S1-1 | success / error | critical | FT-S1-01 | log vitest |
| AC-S1-2 | success / empty (0 tareas) | critical | FT-S1-02 | log vitest |
| AC-S1-3 | error (ciclo, rol sin team, etc.) | critical | FT-S1-03 | log vitest |

## Loop Guard
Máx. 2 intentos consecutivos sin avance verificable.

## Behavior Delta
ADDED: contratos y dominio puro (sin comportamiento observable por usuario final).
