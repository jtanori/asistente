# Adversarial review — #341

## Round 1 findings
| # | Finding | Disposition |
|---|---|---|
| 1 | Shell visual changes could break existing navigation, collapse, flyout, mobile drawer, focus tests. | Kept existing structure/handlers/aria/slots; only token/class visual changes and a computed-style E2E assertion; existing shell tests retained. |
| 2 | Active indicator pseudo-element could vanish on collapsed/mobile or affect button layout. | Added non-layout absolute pseudo indicator on relative buttons; existing collapsed/expanded/flyout/mobile classes and tests preserved. |
| 3 | Layout surface changes in master-detail/three-column could conflict with Wave 2 screen issues. | Only foundation surface tokens/backgrounds (`bg-inset`/`bg-card`) without changing data/state/scroll mechanics; screen issues can compose/override via className. |
| 4 | Shell health colors could confuse health with ownership/status semantics. | Health uses success/warning/danger/unknown tokens only; no ownership/coral changes; existing test link text/aria preserved. |

## Round 2
Re-checked token parity/raw-color constraints, collapse/mobile/flyout behavior, accessibility headings and existing E2E selectors. No further findings.
