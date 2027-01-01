# Dashboard redesign — Stitch design brief

> Design exploration for issue #312. These documents are the source of truth
> for the approved dashboard visual/navigation direction until the generated
> Stitch screens are reviewed and approved. They are not implementation
> acceptance criteria, API contracts, or permission to change app code.

## Scope and constraints

- Use the **same Stitch project as the public landing page** (`STITCH_PROJECT_ID`
  / repository variable). Never create a new project and never overwrite or
  regenerate the existing landing-page screens.
- Desktop-first, Web mode, **1440 px wide only**. Mobile is a later phase and
  requires checking same-project feasibility or explicit approval for a separate
  project.
- First batch: one main screen per sidebar section (8 screens):
  1. Inicio (`/`)
  2. Bandeja (`/inbox`)
  3. Clientes (`/leads`)
  4. Catálogo (`/catalog`)
  5. Conocimiento → Preguntas (`/knowledge`)
  6. Asistente → Personalidad (`/assistant?tab=personalidad`)
  7. Ayuda (`/help`)
  8. Ajustes → Sistema (`/settings`)
- Use the synthetic **Casa Pelícano** tenant, **Carlos Mendoza** operator, and
  the shared mock dataset in [`DESIGN.md`](./DESIGN.md). No real PII, secrets,
  or fake controls/features.
- Follow the approved layout/navigation contracts from #310/#311/#312:
  left-aligned sidebar parent labels with icon + title + chevron, submenu-only
  navigation without duplicate in-page tabs, page headings matching the active
  submenu item, full-height Inbox/Clientes with no `PageLayout` header/exterior
  padding and independent column scroll, and differentiated visual surfaces.
- Secondary views (the other Knowledge/Assistant/Settings submenu views),
  empty/loading/error/dialog states, and mobile are **later phases** after this
  desktop main-screen batch is approved.

## Files

- [`DESIGN.md`](./DESIGN.md) — dashboard visual system, shell/navigation
  contract, shared mock dataset, and accessibility expectations.
- [`PROMPTS.md`](./PROMPTS.md) — prompts 1–8, one screen per prompt, in order.
  `PROMPTS.md` is the only generation source for the `dashboard-redesign`
  prompt set; prompt 1 establishes the dashboard shell and Inicio.
- [`GENERATED.md`](./GENERATED.md) — generated screen IDs, canvas source
  paths, prompt hashes, and review notes; screenshots live in
  [`screenshots/`](./screenshots/). The batch is pending explicit maintainer
  approval in #312.

## Running the workflow

The manual workflow `.github/workflows/stitch-designs.yml` now accepts:

- `mode`: `generate` (default) or `inspect` (read-only list/download of the
  existing project screens; never generates or creates a project).
- `prompt_set`: `legacy` (default) or `dashboard-redesign`.
- `project_id`: required for `inspect` and `dashboard-redesign`; blank still
  creates a project only for the legacy sequence.
- `prompts`: blank uses the set default (`1-8` for `dashboard-redesign`).
- `device_type`: blank/`DESKTOP`; `dashboard-redesign` rejects other devices.

Recommended sequence:

1. Dispatch `mode=inspect`, `prompt_set=dashboard-redesign`,
   `project_id=<existing landing project>` and download the `stitch-designs`
   artifact to audit the landing screens and visual language.
2. Dispatch `mode=generate`, `prompt_set=dashboard-redesign`,
   `project_id=<same project>`, `prompts=1-8`, `device_type=DESKTOP`.
3. Download the artifact. Record screen IDs, screenshot links, prompt source
   hashes, and any follow-up edits in issue #312 for explicit maintainer
   approval.
4. Only after explicit approval: implement design-system/layout/navigation
   changes (#310, #311, and follow-ups) and schedule secondary views/states and
   the mobile feasibility pass.

The workflow artifact stores downloads under `artifacts/stitch/` (ignored):
`manifest.json` plus `html/` and `screenshots/` for generation, or `inspect/`
for inspection. API keys and signed download URLs are never written to the
manifest. The runner keeps one-screen-per-prompt and records `screenId` and
`generated` status before downloading assets.
