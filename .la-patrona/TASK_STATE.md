# TASK_STATE — <EPIC-KEY>

> Índice corto (<80 líneas). Solo enruta al estado scoped. Lo mantiene el PL.

- Épica: <EPIC-KEY> — <título>
- Owner: <nombre>
- Estado global: planning | running | paused | done
- Tier actual: <n>
- Marca de ejecución: initiative-running (sí/no)

## Historias

| Historia | Tier | Profile | Estado | Branch | Checkpoint |
|----------|------|---------|--------|--------|------------|
| <id>     | 0    | Producer/Consumer/Fullstack/QA | pending/running/done/blocked | feature/<id>-<slug> | run/CHECKPOINT_<id>.md |

## Rutas clave

- Trazabilidad: specs/traceability.md
- Contrato: specs/INITIATIVE_CONTRACT.md
- Epic spec: specs/EPIC_SPEC.md
- Run state: run/RUN_STATE.md
- Handoff: run/HANDOFF.md
