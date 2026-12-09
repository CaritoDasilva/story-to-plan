# EPIC_SPEC — S2P-1 Story-to-Plan harness

## 1. Gate de trazabilidad
- Status: **PASS (draft)**. Requisitos = `/SPEC.md` §1, §9. Diseño = `/SPEC.md` §4-§8.
- Trazabilidad: ver `traceability.md` (AC-1..AC-5 ↔ stories).
- Owner approval (G1, spec): **PENDIENTE** (Carito).

## 2. Historias y ownership
| Historia | Resumen | Profile | Owner técnico | depends-on |
|----------|---------|---------|---------------|------------|
| S1 | Contratos compartidos: zod schemas, PERT/totales/camino crítico, `validatePlan` | Fullstack | PL | none |
| S2 | Engine: agentes, pipeline por tiers, providers (Anthropic + Mock), reparación/Loop Guard | Producer | specialist-1 | S1 |
| S3 | API Fastify: rutas, SSE, cola en proceso, repositorios, límites, errores | Producer | specialist-2 | S1 |
| S4 | Web React: formulario, progreso en vivo, tabs, export | Consumer | specialist-3 | S1 |
| S5 | Integración: test de aceptación E2E con fixture ambigua, README, NOTES.md | QA | PL | S2, S3, S4 |

## 3. Governance de decisiones
- Owner = Carito. Aprueba: G1 (este spec), G2 (abrir subagentes), G3 (push final / "I'm done").
- Decisiones técnicas abiertas: SPEC.md §11 (4 supuestos a confirmar).

## 4. Arquitectura del swarm (FASE 2.5)
- PL (manager) = sesión principal. Specialists = 3 subagentes de historia en tier_1 (S2, S3, S4).
- Canales permitidos: PL ↔ specialist vía STORY + contrato (`packages/shared`) + checkpoint.
- Prohibido: specialist ↔ specialist; editar fuera de `owns`; cambiar `packages/shared` (solo S1).
- Agent Architecture Check (por specialist): ver cada `STORY_S*.md` (I/O, Verification Command, Risk, Stop Condition).

## 5. Memory slicing
Cada specialist recibe solo: su STORY, `SPEC.md` secciones citadas, `packages/shared/src` (readonly). Máx. 10 facts en su MEMORY_PACKET.

## 6. Matriz de paralelización
- MAX_PARALLEL: 4 (se usan 3)
- Tiers:
  - tier_0: S1
  - tier_1: S2, S3, S4 (paralelo; territorios disjuntos)
  - tier_2: S5

## 7. Territory map
| Historia | owns | reads |
|----------|------|-------|
| S1 | `packages/shared/**`, `package.json`, `tsconfig.base.json` | SPEC.md |
| S2 | `apps/api/src/engine/**`, `apps/api/test/engine/**` | `packages/shared` |
| S3 | `apps/api/src/http/**`, `apps/api/src/infra/**`, `apps/api/src/main.ts`, `apps/api/package.json` | `packages/shared`, engine port `PlanPipeline` |
| S4 | `apps/web/**` | `packages/shared` (tipos), API contract SPEC §7 |
| S5 | `apps/api/test/acceptance.test.ts`, `fixtures/**`, `README.md`, `NOTES.md` | todo |

## 8. Plan de integración
1. S1 define el puerto `PlanPipeline.run(input, emit): Promise<Plan>` y los tipos de evento.
2. S3 consume `PlanPipeline` (stub en tests); S2 lo implementa; S4 consume HTTP/SSE por contrato.
3. S5 cablea `main.ts` con el pipeline real (MockProvider por defecto) y corre el test de aceptación.
4. Orden de merge (commits en `main`): S1 → S2/S3/S4 (cualquier orden) → S5.

## 9. Tags operativos y evidence package
Tags: `[STORY-START] [CHECKPOINT] [BLOCKER] [STORY-DONE]`.
Evidencia por historia: salida de `npm run typecheck` + `npm test` del workspace tocado; S4 además `npm run build -w apps/web` y captura de la UI si hay navegador; S5 salida completa del test de aceptación.
