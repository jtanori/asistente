# Wasistant — ACME auth/settings fit test

> **Superseding delivery note (2026-12-27, issue #153):** the user approved the
> centered ACME-UI auth page as the actual product composition for `/login` and
> `/cambiar-password`; the earlier split-teal Login proposal is retired. The
> deployed auth block at `61cfcde`/`5cbec58` now includes change-password,
> recovery, reset, verification, and password visibility controls. Wasistant
> still composes its own wrappers using the installed primitives so the change
> password flow keeps its email field and login omits the unbacked remember-me
> control. Stitch prompts are desktop-only for the current pass; mobile
> generation is deferred. Current plan pin is `83b29a9` (`contractsVersion` 3.0.0); the historical `ed57e14`/`8448a17` observations below
> remain as history.
> **Design-only assessment/exploration preview — ACME-UI `ed57e14`.** This is a
> two-screen test of Login and Ajustes. Change password is an auth adaptation,
> not a third screen in this round. The restaurant-first **Warm Operational
> SaaS** plan, its ten logical route groups, and its page/view boundaries are
> unchanged. Canonical strategy, token-parity gate, and real-component spike
> gate live in
> [`wasistant-acme-adoption-plan.md`](./wasistant-acme-adoption-plan.md); this
> assessment is supporting exploration, not acceptance proof.
>
> This document does not implement routes, integrate ACME into Wasistant, or
> approve a full route migration. The rendered checks below are smoke checks of
> ACME's demos at `ed57e14`, not tests of a Wasistant implementation.
>
> The source review was subsequently re-checked at `8448a17` (superseding
> `0bb0a17`, `51db31a`, and `e9ef033`). `SettingsLayout` now gives consumers a
> controlled sections/dirty/save-bar layout (the default `SettingsBlock` values
> remain fixed), and router-neutral shell/crud, controlled sidebar, configurable
> chrome, and the auth contract's `InputGroup`/change-password note do not
> change this auth/settings assessment; `AuthBlock` still lacks a
> change-password flow. The rendered checks above remain historical `ed57e14`
> checks.
>
> **CI fixture decision (2026-12-25):** the user explicitly selected a centered
> Login for the CI-only static fixture. Prompt 19's split-teal source proposal
> remains unchanged for the Stitch comparison; this is not a route migration or
> a silent ACME AuthBlock substitution.

## Current ACME findings

### `blocks/auth` — candidate for both Login and Change password

`AuthBlock` now supports login/register modes, field errors, a form-level
`formError?` destructive `Alert`, pending state, consumer brand content,
optional OAuth providers, remember-me, forgot-password, and legal slots. It
still renders a **centered `max-w-sm` card**, not Wasistant's split teal Login
with the restaurant chat mockup.

- **Login:** useful form/card primitives, but not a drop-in visual match. The
  product target in Prompt 19 remains a split teal brand panel with
  `✦ Wasistant`, the restaurant headline, and a small restaurant chat preview,
  beside a white form. Omit forgot-password unless a real destination exists;
  do not add registration or OAuth controls to the Wasistant flow.
- **Change password:** not a drop-in fit. `AuthMode` only supports `login` and
  `register`, and `AuthValues` does not contain current/new/confirmation password
  fields. Reuse the auth Card/FormField/Input/Button patterns in a custom auth
  adapter. Keep `Contraseña actual`, `Contraseña nueva`, and
  `Confirmar contraseña`, with accessible validation, pending, error, and
  success states and `Guardar contraseña`.
- **Password behavior:** never autosave password fields. A later password reset
  must not restart onboarding. ACME does not supply that application behavior.
- **Password adornments:** `input-group` is now available for composite fields
  and an accessible password visibility button (`aria-pressed`, icon hidden from
  assistive technology, and a target of at least 44 px). `AuthBlock` does not
  use it automatically; compose it only if the Wasistant design calls for a
  visibility toggle. The older auth contract/demo note saying that a toggle is
  still only a follow-up is stale.
- `OnboardingBlock` remains a separate progress/card reference. It is not the
  password-change flow and does not provide autosave/resume, preview,
  readiness, or publish/activate behavior.

### `blocks/settings` — Ajustes content only; do not assume its shell fits

`SettingsBlock` now accepts `sections?: SettingsSection[]`; consumer sections
replace the default section model. It also provides anchor navigation with
active state/scrollspy, cards, an optional danger zone, and a sticky SaveBar.

However, its dirty tracking and `onSave` still watch only the fixed
`SettingsValues` (`name`, `description`, the other ACME profile/billing fields,
and the newer `density` value). Consumer-owned Wasistant forms therefore need
an explicit state/save adapter. Passing `sections` alone does not make a custom
Ajustes form dirty or save its values, and the newer appearance `ToggleGroup`,
density `Slider`, and storage `Progress` are still part of the static ACME demo
model rather than Wasistant's real settings.

The ACME default demo contains Perfil, Cuenta, Notificaciones, Apariencia,
Facturación, and optionally Zona de peligro. Wasistant instead needs local
sections for **Negocio, WhatsApp, Avisos, Integraciones, Estado del servicio,
Cuenta, and Avanzado**. Preserve account/legal links and real WhatsApp health;
do not show fake integrations, connection states, or delete operations.

The ACME demo's outer `ShellLayout` is a demo wrapper, not a settings-content
requirement. Its Acme navigation, global search, and `Kbd` hints must not be
copied into Wasistant. Use `blocks/settings` for the content/navigation/SaveBar
reference and keep the application shell separate.

## Rendered check — two screens only

- Installed the current ACME clone at `ed57e14` and ran its production docs
  build successfully. The current revision already contains the offline font
  shim; the earlier Google Fonts failure is not a blocker here.
- `jtanori/rust-admin` documents `eval "$(./scripts/bootstrap_rust_npm.sh --env)"`
  for a Rust toolchain and `eval "$(./scripts/sandbox_browser.sh --env)"` for
  Chromium/Puppeteer provisioning. Neither script was executed in this round;
  the Rust bootstrap was not needed. For the browser check I ran the equivalent
  npm install/unpack steps into `/tmp/wasistant-browser`, using
  `@sparticuz/chromium@158.0.1` and `puppeteer-core@26`. Chromium 158.0.8127.0
  and its shared-library check passed; Playwright's CDN was not used.
- Rendered only these ACME embed screens at 1440×1000:
  `/docs/blocks/auth/embed?theme=light` and
  `/docs/blocks/settings/embed?theme=light`.
- Both returned HTTP 200 with no browser page/console errors. The Login DOM
  measured a 384 px centered card. Ajustes' default clean state, dirty SaveBar,
  and Descartar restoration were exercised successfully.
- These are ACME demo checks only. They do not verify Wasistant routes, APIs,
  password behavior, or a custom Ajustes adapter.

## Test screen 1 — Login

This ASCII frame is the **literal centered ACME candidate**, not approval to
replace Prompt 19's split-screen direction.

```text
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│                     ┌──────────────────────────┐                 │
│                     │  ✦ Wasistant             │                 │
│                     │  Iniciar sesión          │                 │
│                     │                          │                 │
│                     │  Email                   │                 │
│                     │  [ owner@demo.local    ] │                 │
│                     │                          │                 │
│                     │  Contraseña              │                 │
│                     │  [ ••••••••••••••      ] │                 │
│                     │                          │                 │
│                     │  [ Entrar ]              │                 │
│                     │                          │                 │
│                     │  Privacidad · Términos   │                 │
│                     └──────────────────────────┘                 │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

**Product requirement still in force:** Prompt 19 calls for the split teal
Login with the restaurant chat mockup. If that direction is retained, use a
custom wrapper around the auth form primitives. If the intended preview is the
literal ACME centered card instead, that is a deliberate product-direction
change and needs approval; it should not happen silently.

Change password can use the same centered auth primitives, but with the three
password fields and states listed above. It is not an additional test screen in
this round.

## Test screen 2 — Ajustes

Content only; the global application shell is omitted from the Wasistant test.
The left navigation is a local section registry, not additional top-level
sidebar items.

```text
┌──────────────────────────────────────────────────────────────────┐
│  Ajustes                                                         │
│  ┌───────────────┬────────────────────────────────────────────┐  │
│  │ Negocio       │ Negocio                                    │  │
│  │ WhatsApp      │                                            │  │
│  │ Avisos        │ Nombre       [ Casa Pelícano             ] │  │
│  │ Integraciones │ Dirección    [ Puerto Peñasco, Sonora    ] │  │
│  │ Estado del    │ Zona horaria [ America/Hermosillo        ] │  │
│  │ servicio      │ Moneda       [ MXN                       ] │  │
│  │ Cuenta        │ Idioma       [ Español                   ] │  │
│  │ Avanzado      │                                            │  │
│  │               │ Guardar conversaciones: [ 90 días      ]   │  │
│  │               │                                            │  │
│  │               │ Cambios sin guardar  Descartar  Guardar   │  │
│  └───────────────┴────────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────┘
```

The SaveBar is hidden in the clean state. WhatsApp, Avisos, Integraciones,
Estado del servicio, Cuenta, and Avanzado are separate local views with their
own content; they are not all forms stacked onto Negocio. Address/map link,
currency/default-language references, opening-hours ownership in Conocimiento,
and the protected account/legal links remain as specified in Prompt 18.

## Decision for the next round

- **CI fixture choice recorded:** centered Login was explicitly selected for the
  static CI fixture. Prompt 19's custom split teal remains the source proposal
  for Stitch comparison; any broader product-direction change still requires
  explicit approval. Change password remains a focused centered card either way.
- For Ajustes, reuse the SettingsBlock structure and SaveBar behavior only with
  a consumer-owned Wasistant values/dirty/save adapter and its seven local
  sections. Do not copy ACME's default content or demo shell as the product.
- No route migration, ACME integration, or general implementation is approved by
  this assessment.
