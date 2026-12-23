# UI Polish — Planes por issue y adversarial review

Planificación previa a implementación del milestone **UI Polish**.

| Documento | Issue / tema |
|---|---|
| [00-foundation.md](00-foundation.md) | Base técnica y acuerdos compartidos |
| [23-inbox-shell.md](23-inbox-shell.md) | #23 Bandeja unificada + shell |
| [24-assistant-tabs.md](24-assistant-tabs.md) | #24 Asistente con pestañas |
| [25-structured-settings.md](25-structured-settings.md) | #25 Editor estructurado de configuración |
| [69-connection-health.md](69-connection-health.md) | #69 Salud de conexión |
| [66-assistant-preview.md](66-assistant-preview.md) | #66 Preview del asistente |
| [67-guided-onboarding.md](67-guided-onboarding.md) | #67 Onboarding guiado |
| [71-ui-quality.md](71-ui-quality.md) | #71 Calidad UI transversal |
| [adversarial-review.md](adversarial-review.md) | Revisión adversarial de todos los planes |

## Secuencia recomendada

1. #23 — Bandeja + shell
2. #24 — Asistente con pestañas
3. #25 — Editor estructurado
4. #69 — Salud de conexión
5. #66 — Preview
6. #67 — Onboarding guiado
7. #71 — Pase final de calidad UI
8. #53 — Certificación Production Ready V1 (junto con #9)

## Estado

- Planes completos y revisión adversarial registrada.
- Decisiones del maintainer aplicadas:
  - fix de query `/conversations/:id` (últimos 200) incluido en #23;
  - guardia de cambios sin guardar (`beforeunload` + confirmación en
    navegación/tabs/logout) en #24/#25/#67;
  - formato timezone-aware como follow-up **#72**;
  - secuencia final: #23 → #24 → #25 → #69 → #66 → #67 → #71 → #53;
  - #71 y doc unificado actualizados.
- Pendiente: commit/PR de esta documentación e implementación por issue.
