# STORY_S5 — Integración y verificación

- **Execution profile**: QA
- **Scope permitido**: cablear `main.ts` con el pipeline real; fixture `fixtures/ambiguous-story.txt`; `apps/api/test/acceptance.test.ts` (HTTP real con `app.inject` + pipeline + MockProvider); README (cómo correr); NOTES.md (qué se construyó, qué funciona, cómo se verificó, decisiones, límites, siguientes pasos); export de conversaciones a `conversations/`.
- **Fuera de scope**: features nuevas.

## Territory
```
owns:  apps/api/test/acceptance.test.ts, fixtures/**, README.md, NOTES.md, conversations/**
reads: todo
```

## Agent I/O Contract
- input: S1-S4 completas
- Verification Command: `npm run typecheck && npm test && npm run build`
- Risk: integración revela desajustes de contrato
- Stop Condition: test de aceptación rojo tras 2 intentos -> [BLOCKER] con diagnóstico

## Criterios de aceptación
- AC-S5-1: POST historia ambigua -> run completed -> plan pasa I1-I7 (cubre AC-1, AC-2, AC-5 del SPEC).
- AC-S5-2: el export Markdown tiene las 5 secciones.
- AC-S5-3: provider que falla -> run `failed` con nombre del agente (AC-3).

## Functional Test Matrix
| AC | Estado | Riesgo | Escenario | Evidencia |
|----|--------|--------|-----------|-----------|
| AC-S5-1 | success | critical | FT-S5-01 | log vitest completo |
| AC-S5-2 | success | medium | FT-S5-02 | log vitest |
| AC-S5-3 | error | critical | FT-S5-03 | log vitest |

## Loop Guard
Máx. 2 intentos consecutivos sin avance verificable.

## Behavior Delta
not-applicable: solo verificación y documentación.
