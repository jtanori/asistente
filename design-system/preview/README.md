# Wasistant CI design previews

> **Exploratory artifacts — not source of truth or acceptance proof.** These
> static fixtures and Stitch output do not validate ACME component APIs,
> keyboard/ARIA behavior, token resolution, or adaptation cost. Do not expand
> the fixture/Stitch catalog until the real-component spike passes. See the
> canonical strategy in
> [`../../docs/design/wasistant-acme-adoption-plan.md`](../../docs/design/wasistant-acme-adoption-plan.md).

This directory contains the **CI-only static design fixture renderer** and the
separate Stitch generation runner. It is not an application package, a route
migration, an ACME integration, or a real WhatsApp/backend integration.

## Inventory and inputs

- `manifest.mjs` is the shared screen/viewport inventory. It preserves the ten
  proposed logical route groups and distinguishes shared-shell, overlay, and
  existing legal assets from those route groups.
- `templates.mjs` and `preview.css` render static HTML from the restaurant-first
  **Warm Operational SaaS** direction and the Casa Pelícano mock data.
- `../tokens.css`, `../../DESIGN.md`, and `../../STITCH-PROMPTS.md` are
  exploration/reference inputs only. Proposed `/app/*` names are not implemented
  routes.
- `stitch: false` marks secondary static states that are captured by step 1 but
  excluded from the default Stitch generation plan.

The Login fixture uses the centered ACME-UI auth composition now used by the
product route and reflected in Prompt 19 of `STITCH-PROMPTS.md`; the override
stays recorded in the manifest and artifact metadata rather than hidden in the
renderer. The current Stitch phase is desktop-only at 1440 px: the default
manifest plan excludes mobile fixtures unless `STITCH_DEVICE_TYPE` is set
explicitly. Mobile fixtures remain available for static preview captures, and
the deferred mobile-generation guidance is documented in `STITCH-PROMPTS.md`.

## Step 1 — static HTML and screenshots

From the repository root, with Node 24 and pnpm available:

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm design:fixtures
corepack pnpm design:screenshots
```

The commands generate ignored files under `artifacts/design-fixtures`:

- `html/` — standalone static HTML fixtures and `index.html`;
- `screenshots/` — full-page PNG captures at 1440×1000 (desktop) and 375×812
  (mobile);
- `manifest.json` — screen inventory, viewport dimensions, capture status, and
  paths.

The screenshot runner uses Playwright with the npm-hosted
`@sparticuz/chromium` executable. It extracts the package's bundled Amazon
Linux shared libraries for Ubuntu CI and sets `LD_LIBRARY_PATH`; it does not
use the Playwright CDN. Set `CHROMIUM_PATH` only when intentionally supplying
another compatible Chromium binary.

The capture fails on a missing visible heading, a browser/page error, an empty
screenshot, or unexpected horizontal overflow. No Next.js server is started.

## Step 2 — Stitch generation (separate gate)

The `.github/workflows/stitch-designs.yml` workflow is manually dispatched and
has no push or pull-request trigger. It uses the pinned official
`@google/stitch-sdk@0.4.0` package and these environment inputs:

| Variable | Meaning |
| --- | --- |
| `STITCH_API_KEY` | Required; supplied by the GitHub Actions secret when the user chooses to run step 2. |
| `STITCH_MODE` | `generate` (default), `inspect` (read-only list/download of existing project screens), or `edit` (targeted V2 Canvas edit using `STITCH_EDIT_NODE_IDS` + `STITCH_EDIT_PROMPT`). |
| `STITCH_PROMPT_SET` | `legacy` (default: `DESIGN.md` + `STITCH-PROMPTS.md`, prompts 0–21), `dashboard-redesign` (v1 docs, prompts 1–8, existing project + `DESKTOP` only), `dashboard-redesign-v2` (v2 docs, prompts 1–12, `DESKTOP` only; new Canvas project + seeded `DESIGN.md` via `project_mode=new-canvas`), `visual-direction` (`docs/design/stitch-visual-direction/PROMPTS.md`, prompts 1–2, requires `STITCH_DIRECTION=01|02|03`; new Canvas project seeded with that direction's `DESIGN.md` + `tailwind.config.js`), or `warm-coral-merged` (`docs/design/stitch-warm-coral-merged/PROMPTS.md`, prompts 1–3; new Canvas project seeded with the merged candidate `DESIGN.md` + `tailwind.config.js`), or `warm-coral-final` (`docs/design/stitch-warm-coral-final/PROMPTS.md`, prompts 1–61; frozen Warm Coral batch: prompts 1–12 foundations/shell/top screens, 13–61 secondary views, states/dialogs and guide articles; default selection stays 1–12). |
| `STITCH_DIRECTION` | Required for `visual-direction`: `01` Warm Coral, `02` Terracotta Hospitality, or `03` Charcoal & Coral. |
| `STITCH_PROJECT_MODE` | `auto` (default), `existing` (requires project ID), or `new-canvas` (v2 / visual-direction only; creates a new Canvas project, seeds its `DESIGN.md` (+ direction `tailwind.config.js`), records the new ID, and never touches the landing project). |
| `STITCH_PROJECT_ID` / `STITCH_PROJECT_ID_INPUT` | Optional existing project ID for legacy; required for `inspect`, `edit`, `dashboard-redesign`, and v2 `project_mode=existing`. A `projects/` prefix is accepted. The workflow passes `inputs.project_id` as `STITCH_PROJECT_ID_INPUT` and repository variable `STITCH_PROJECT_ID` separately; an explicit environment variable is also honored. |
| `STITCH_PROMPTS` | Comma-separated numbers or ranges. Blank uses the set default: legacy `0-20`, `dashboard-redesign` `1-8`, `dashboard-redesign-v2` `1-12`. Use `18,19,20` for a focused settings/auth run. |
| `STITCH_EDIT_NODE_IDS` / `STITCH_EDIT_PROMPT` | Required for `mode=edit`: comma-separated Canvas node IDs (short `node_*` or full `projects/.../canvasNodes/...`) and the targeted edit instruction. |
| `STITCH_DEVICE_TYPE` | Blank plans desktop-only (1440 px) for the current phase; or explicitly `DESKTOP`, `MOBILE`, `TABLET`, `AGNOSTIC` for an intentional later pass. `dashboard-redesign` and `dashboard-redesign-v2` reject non-`DESKTOP` devices. |
| `STITCH_MODEL_ID` | Optional `GEMINI_3_PRO`, `GEMINI_3_FLASH`, `GEMINI_3_1_PRO`, `GEMINI_3_8_FLASH`, or `GEMINI_3_5_FLASH_LITE`. |

The default `0-20` legacy selection is intended to build a new project sequentially.
`dashboard-redesign` requires an existing project ID and never creates a
project; `inspect` requires an existing project ID and writes `manifest.json`
plus downloaded screens under `artifacts/stitch/inspect/` without any paid
generation. Legacy projects use V1 `generate_screen_from_text`; existing
Stitch Canvas (`DESIGN_V2`) projects use V2 `/mcp/v2`
(`conversation_send_message`, `canvas_list`, `file_get`) for generation,
download the HTML, and render a 1440 px screenshot with the Wasistant token
config. For `dashboard-redesign-v2`, `project_mode=new-canvas` first creates the
new Canvas project, seeds `DESIGN.md` with `file_save` + `canvas_add`, verifies
the design-system node, and records the new project ID before generation; an
existing v2 project can be continued with `project_mode=existing` and its ID.
See `docs/design/stitch-dashboard-redesign/README.md` for v1,
`docs/design/stitch-dashboard-redesign-v2/README.md` for the v2 audit iteration,
and `docs/design/stitch-visual-direction/README.md` for the three-direction
visual exploration. Visual-direction screenshots inject the direction-specific
Tailwind token config into the downloaded Canvas HTML for rendering.
When continuing an existing project, use a focused selection such as `18,19,20`
to avoid regenerating earlier screens. If no project ID is supplied, the runner
creates a project and writes its ID to `artifacts/stitch/manifest.json` **before**
generation. The manifest also records
prompt source hashes, screen IDs, local HTML/screenshot paths, and status. API
keys and signed download URLs are not written to the artifact.

The runner calls `project.generate()` and selects the first screen from the
SDK 0.4.0 `Generation` result, preserving the one-screen-per-plan-item contract.
Before downloading assets it records the prompt, device, `screenId`, and
`generated` status in the artifact manifest, so a failed transfer does not lose
a paid generation. Asset download order is inline `fileContentBase64`, then the
resource-name `download_file` MCP path (when the response includes a resource
name), then signed `downloadUrl` fallback via `screen.getHtmlUrl()` /
`screen.getImageUrl()`. Missing refs are recovered with `get_screen`. For Stitch
`:download` URLs it sends `X-Goog-Api-Key`, does not follow redirects, rejects
Google sign-in redirects before reporting HTTP errors, and unwraps the JSON
`dataString` payload (including base64 images). Other download URLs are fetched
without credentials. Download URLs and API keys are not written to the
manifest; failures record per-asset error details and a `download_failed`
status. If Stitch returns a clarification question instead of screens, the run
fails without retrying; the manifest records the question and suggested replies
for operator review. It does not call any Stitch endpoint during preparation. A
missing API key fails before dependency installation or network activity in the
workflow.

## Required launch order

1. Review this preparation and explicitly dispatch **Design fixtures**.
2. Wait for that workflow to succeed and review its `design-fixtures` artifact.
3. Only then set `STITCH_API_KEY` and, if desired, `STITCH_PROJECT_ID`, and
   explicitly dispatch **Stitch designs**.
4. After both runs succeed, compare the static fixture captures with the
   downloaded Stitch HTML/images. Do not launch step 2 before a successful
   step 1 run.

The existing `.github/workflows/screenshots.yml` and dashboard Playwright
harness remain unchanged; they cover the current application baseline, not these
proposed static fixtures.
