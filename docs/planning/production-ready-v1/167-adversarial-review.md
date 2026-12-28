# #167 adversarial review

Reviewed plan against existing config/API/dashboard behavior.

- **Backward compatibility:** generic default keeps existing tenants publishable; fields optional in schema; JSONB migration lazy. Pass.
- **Tenant edit preservation:** pack selection fills only absent fields; changing packVersion does not rewrite existing address/hours/policies. Pass.
- **Schema ownership:** hours/policies live once in TenantConfig; Settings edits business facts only; #168 edits structured policies/hours in Knowledge using same schema. Pass.
- **Validation:** draft accepts incomplete restaurant setup; publish enforces restaurant address, reservation policy and confirmed hours; invalid map URL/time/date rejected. Pass.
- **Security:** no new API surface; existing auth/settings endpoints revalidate config; no secrets/PII. Pass.
- **UI scope:** replaces existing disabled onboarding placeholders; no fake catalog or safety controls. Pass.
- **Testability:** config/API unit tests + settings/onboarding E2E; no browser-only rules. Pass.

Disposition: no blocking findings; proceed to execution.
