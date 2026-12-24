# UI Polish — Planes por issue y adversarial review

Planificación para la implementación del milestone **UI Polish**. Re-auditada
contra `main` el **2026-12-24** (después de #23/#24 en #75/#77 y del hardening
de #83/#87/#88).

| Documento | Issue / tema | Estado |
|---|---|---|
| [00-foundation.md](00-foundation.md) | Base técnica y acuerdos compartidos | Vigente; incluye la extensión requerida del guard de cambios sin guardar |
| [23-inbox-shell.md](23-inbox-shell.md) | #23 Bandeja unificada + shell | Implementado en #75 (referencia histórica) |
| [24-assistant-tabs.md](24-assistant-tabs.md) | #24 Asistente con pestañas | Implementado en #77 (referencia histórica) |
| [25-structured-settings.md](25-structured-settings.md) | #25 Editor estructurado de configuración | Plan actualizado; **siguiente implementación** |
| [69-connection-health.md](69-connection-health.md) | #69 Salud de conexión | Plan actualizado |
| [66-assistant-preview.md](66-assistant-preview.md) | #66 Preview del asistente | Plan actualizado |
| [67-guided-onboarding.md](67-guided-onboarding.md) | #67 Onboarding guiado | Plan actualizado |
| [71-ui-quality.md](71-ui-quality.md) | #71 Calidad UI transversal | Plan actualizado |
| [adversarial-review.md](adversarial-review.md) | Revisión adversarial de todos los planes | Dos pasadas registradas |

## Secuencia

1. ✅ #23 — Bandeja + shell (#75)
2. ✅ #24 — Asistente con pestañas (#77)
3. ⏭️ #25 — Editor estructurado de configuración (siguiente)
4. #69 — Salud de conexión
5. #66 — Preview del asistente
6. #67 — Onboarding guiado
7. #71 — Pase final de calidad UI
8. #53 — Certificación Production Ready V1 (junto con #9)

## Estado y decisiones vigentes

- Planes versionados por primera vez en #74; esta re-auditoría es anterior a
  iniciar #25 (ver #108).
- #23/#24 ya están implementados: `AppShellProvider`, `useAppShell`,
  `AssistantScreen` con tabs, `KnowledgeTab` con publicar borradores, el patrón
  de borrador de conocimiento en `sessionStorage`, `lib/api.ts` con
  `AbortSignal`, y el `UnsavedChangesProvider`/`GuardedLink` con `<dialog>`
  nativo.
- **Pendiente antes de #25:** el guard actual solo ofrece “Seguir editando /
  Descartar y salir”. La extensión compatible para ofrecer **Guardar borrador
  y probar/salir** está especificada en `00-foundation.md` y aplica a #25 y #67.
- Decisiones del maintainer ya aplicadas:
  - fix de query de mensajes recientes incluido en #23;
  - guardia de cambios sin guardar en #24/#25/#67 (ahora con la extensión de
    guardado pendiente de implementar en #25/#67);
  - formato timezone-aware como follow-up **#72**;
  - navegación Back/Forward completa como follow-up **#79**;
  - secuencia final: #23 → #24 → #25 → #69 → #66 → #67 → #71 → #53;
  - #71 y doc unificado actualizados.
- Cada issue se implementa en su propio PR con su plan y evidencia de
  verificación; los planes se actualizan si el estado del repo cambia.
