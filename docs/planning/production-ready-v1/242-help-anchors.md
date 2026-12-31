# Plan — #242 Help guidance anchors for Knowledge, Settings and Agent improvements

## Context and evidence

- `components/help/help-screen.tsx` renders static `HELP_SECTIONS` array with
  id/anchor, title/body/next/link/href, `PageLayout` + `PageCard`, account legal
  links, localized via `help.section.*` keys.
- Existing sections/anchors: `#setup`, `#knowledge`, `#assistant`, `#handoff`,
  `#policies`, `#whatsapp`, `#account`; existing HelpTips/screens link to
  `/help#setup|assistant|handoff|policies|whatsapp|account` (verify grep).
- Wave 1/2 introduce Settings pack preview (#231), integration/notification
  clarity (#232/#233), validation/diff (#234), Assistant lead fields (#235),
  handoff live status (#236), locked safety (#237), Knowledge FAQ UX (#238) and
  gap dispositions (#239 if approved). Help must match shipped truth, not
  unreleased/coming-soon claims.

## Scope

- Extend `HELP_SECTIONS` (keeping existing ids/hrefs stable for existing links)
  with anchored sections, grouped logically:
  - Knowledge: `#knowledge` existing overview + new `#knowledge-translations`
    (ES/EN pairs, filters/pair editor), `#knowledge-archives` (archive/restore
    archived questions), `#knowledge-information` (hours/policies edits apply on
    publish), `#knowledge-faq` (duplicate warning/preview/validation summary from
    #238), `#knowledge-gaps` (Usar como pregunta + resolve/dismiss/link workflow
    only if #239 contract shipped; otherwise describe existing only).
  - Settings: `#settings-pack` (business type/pack preview & preserved custom
    values from #231; link `/settings#negocio`), `#settings-notifications`
    (owner WhatsApp alerts vs webhooks/template requirements from #233; link
    `/settings#avisos`), `#settings-integrations` (real capability/WhatsApp
    support status/webhooks from #232/#233; link `/settings#integraciones`),
    optionally `#settings-validation` (jump/diff summary from #234; link
    `/settings`).
  - Assistant: `#assistant-lead-fields` (pack-aware required fields/missing
    behavior from #235; link `/assistant?tab=reservas`),
    `#assistant-preview` (preview tool/draft behavior; link
    `/assistant?preview=1` or `/assistant`), `#assistant-safety` (locked safety
    rules/immutability from #237; link `/assistant?tab=atencion-humana`),
    `#handoff` existing updated to mention inline live status if #236 shipped.
- Keep existing section ids and nav order stable; add new sections after their
  group or nested anchor subcards; Help nav lists all sections and remains
  responsive/scrollable; each section link points to an existing route/query
  supported by shipped screens.
- Audit/update HelpTips and inline Help links in Settings/Assistant/Knowledge
  screens to point to the specific new anchors where relevant (e.g. #231 pack
  help, #232/#233 integrations/notifications, #235 lead fields, #237 safety,
  #238 FAQ) using `GuardedLink`/HelpTip `moreHref`; keep `/help#assistant|handoff|
  whatsapp` existing anchors resolving (aliases or existing section retained).
- i18n ES/EN keys for every new section title/body/next/link; remove/update stale
  coming-soon/unsupported claims in existing Help copy (e.g. gap/workflow wording)
  to match actual behavior; no anchors to unfinished features (#239 if unapproved).
- Tests:
  - E2E `help.spec.ts`: nav lists sections, each anchor exists/scrolls, all
    HelpTip/deep links from settings/assistant/knowledge open `/help#...` and
    target heading visible, no dead `#` links; update existing HelpTip href
    expectations; ES/EN; mobile no overflow; no fake capability copy.
  - Add unit test for HELP_SECTIONS uniqueness/anchors/hrefs if helpful; full CI.

## Out of scope

- Help backend/CMS, authenticated shell redesign, adding features described.

## Risks / dependencies

- Must run after Wave 1 & 2 (and coordinate #237/#239 anchors); if #239 not
  approved/shipped, omit or mark gap disposition copy as not present (keep
  existing “Usar como pregunta” help only).
- Changing HelpTip hrefs may require updating E2E assertions in settings/help/
  knowledge/assistant specs; audit grep for `/help#`.

## Acceptance criteria mapping

- [ ] Help sections/anchors cover new Knowledge/Settings/Agent guidance and deep
  links from screens work.
- [ ] No stale/coming-soon claims; ES/EN parity; tests updated.
- [ ] Full CI gate green.
