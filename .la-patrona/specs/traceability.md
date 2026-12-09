# Trazabilidad (Requisitos <-> Diseño) — FASE -1

Status: approved (draft, pendiente Owner G1)
Owner approval: no (pendiente)

| Requisito | Decisión de diseño | Historia | Criterio de aceptación | Test | Estado |
|-----------|--------------------|----------|------------------------|------|--------|
| REQ-1 Historia -> tareas, tiempos, preguntas, specs por dev, equipo | Pipeline de 5 agentes por tiers + Assembler determinista (SPEC §5) | S1, S2 | AC-1 | FT-S2-01, FT-S5-01 | covered |
| REQ-2 Resultado verificable | `validatePlan` con invariantes I1-I7 (SPEC §9) | S1, S5 | AC-2 | FT-S1-01..03, FT-S5-01 | covered |
| REQ-3 Robustez ante salida inválida del modelo | zod + 1 reparación + Loop Guard 2 intentos (SPEC §4) | S2 | AC-3 | FT-S2-02 | covered |
| REQ-4 Interfaz gráfica para Producto | React: form, progreso SSE, tabs, export (SPEC §8) | S4 | AC-4 | FT-S4-01..03 | covered |
| REQ-5 Entregable al equipo TI | Export Markdown/JSON (SPEC §7) | S3, S4 | AC-4 | FT-S3-03, FT-S4-03 | covered |
| REQ-6 Probable offline sin API key | MockProvider + `npm test` | S2, S5 | AC-5 | FT-S5-01 | covered |
| REQ-7 Escalable | Puertos LLMProvider/RunRepository/JobQueue; API sin estado (SPEC §4) | S2, S3 | (arquitectura) | revisión en NOTES.md | needs-owner-decision (nivel de escala objetivo no definido) |
