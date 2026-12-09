# STORY_S4 — Interfaz web para Producto

- **Execution profile**: Consumer
- **Scope permitido**: Vite + React + TS en `apps/web`; formulario; botón "usar historia de ejemplo"; cliente API tipado con tipos de `@s2p/shared`; `useRun` con EventSource y fallback a polling; panel de progreso por agente; tabs Discovery / Tasks & Estimates / Developer Specs / Team; Export (descargar .md/.json, copiar); estados vacío, validación, cargando, error de agente, error de run; accesibilidad básica; proxy dev a la API.
- **Fuera de scope**: auth, routing, edición del plan.

## Territory
```
owns:  apps/web/**
reads: packages/shared/** (solo tipos), SPEC §7-§8
```

## Agent I/O Contract
- input: STORY_S4, SPEC §7, §8
- output: app que compila + tests de componentes
- Verification Command: `npm run typecheck -w apps/web && npm test -w apps/web && npm run build -w apps/web`
- Risk: divergir del contrato HTTP/SSE
- Stop Condition: contrato HTTP insuficiente -> [BLOCKER]

## Criterios de aceptación
- AC-S4-1: no se puede enviar una historia < 20 caracteres (mensaje visible).
- AC-S4-2: durante el run se ve el estado de cada agente actualizarse en vivo.
- AC-S4-3: con run completado se ven las 4 tabs con datos y el botón Export.
- AC-S4-4: si falla un agente, se muestra cuál y el mensaje de error.

## Functional Test Matrix
| AC | Estado | Riesgo | Escenario | Evidencia |
|----|--------|--------|-----------|-----------|
| AC-S4-1 | error | medium | FT-S4-01 | test componente |
| AC-S4-2 | loading | critical | FT-S4-02 | test componente + captura |
| AC-S4-3 | success | critical | FT-S4-03 | test componente + captura |
| AC-S4-4 | error / falla de dependencia | critical | FT-S4-04 | test componente |

## Loop Guard
Máx. 2 intentos consecutivos sin avance verificable.

## Behavior Delta
ADDED: UI de generación y export.
