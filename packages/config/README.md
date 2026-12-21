# @ab/config

Versioned tenant configuration: Zod schema + draft/publish rules.

Public API:
- `tenantConfigSchema` / `TenantConfig` — schemaVersion 1, business, assistant,
  modules, lead, handoff, notifications, `retentionDays` (default 90, min 7).
- `validateDraftConfig(input)` — schema + `defaultLanguage ∈ languages`.
- `validatePublishConfig(input)` — draft rules plus handoff consistency
  (`handoff.enabled` requires `modules.humanHandoff` and a webhook URL;
  `fallback: human_handoff` requires `handoff.enabled`).

Both return `{ok:true, config}` or `{ok:false, issues:[{path,message}]}`.
