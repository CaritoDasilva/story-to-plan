# STORY_<id> — <resumen>

- **Execution profile**: Producer | Consumer | Fullstack | QA | none
- **Branch**: feature/<id>-<slug> (+ worktree si hay paralelismo)
- **Scope permitido**: <qué entra>
- **Fuera de scope**: <qué NO entra>

## Territory
```
owns:  <paths>
reads: <paths>
```

## Agent I/O Contract
- input: Story Brief, este STORY, MEMORY_PACKET_<id>.md, contratos readonly
- output: cambio acotado a owns, checkpoint, evidencia, verificación, Agent Run Card
- Verification Command: <comando(s)>
- Risk: <riesgo principal>
- Stop Condition: <cuándo detenerse y reportar [BLOCKER]>

## Implementation Intent (antes de editar)
- Purpose / Files to touch / Verification Commands / Out of scope / Assumptions

## Criterios de aceptación
- AC-001: ...

## Functional Test Matrix (obligatoria)
| AC     | Estado   | Riesgo   | Escenario | Evidencia        |
|--------|----------|----------|-----------|------------------|
| AC-001 | success  | critical | FT-001    | screenshot/video |
| AC-001 | loading  | medium   | FT-002    | screenshot       |
| AC-001 | error    | critical | FT-003    | trace/log        |
| AC-001 | empty    | medium   | FT-004    | screenshot       |
| AC-001 | auth     | critical | FT-005    | trace            |
| AC-001 | falla de dependencia | critical | FT-006 | trace |

## Loop Guard
Máx. 2 intentos consecutivos sin avance verificable.

## Behavior Delta
ADDED / MODIFIED / REMOVED — o `not-applicable` con razón (ver BEHAVIOR_DELTA_<id>.md).
