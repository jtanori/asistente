# Workflow plan — modeled on `jtanori/rust-admin`

> **Estado:** implementado en esta rama (ver PR). Este documento es el plan y
> la auditoría que lo originó. La fuente de verdad operativa es
> `AGENTS.md` (instrucciones para agentes), `docs/definition-of-done.md`
> (criterios de cierre) y `scripts/verify.sh` (gate único).

## 1. Auditoría de `jtanori/rust-admin` (2026-12-21)

Lo que hace bien y por qué funciona:

| Pieza en rust-admin | Qué hace | Por qué importa |
|---|---|---|
| `AGENTS.md` | Instrucciones para agentes: sandbox, comandos, *"Do not claim a check passed if it couldn't run"*, disciplina de alcance | El agente no inventa capacidades ni declara verde lo que no corrió |
| `scripts/verify.sh` | Gate único: `fmt → clippy -D warnings → test → wasm check → shell scripts → mdbook`. CI corre **exactamente** lo mismo | Local y CI no divergen; "verde en local" significa verde en CI |
| `.github/workflows/ci.yml` | 3 jobs (`native`, `wasm`, `docs`) con toolchain pineada | Cada job verifica una superficie distinta; nada depende de memoria |
| `.github/workflows/pr-scope.yml` | Falla el PR si el cuerpo no trae issue enlazado (`Closes #`) y las secciones *acceptance criteria / In scope / Out of scope / Verification*. Excepción acotada: autor `dependabot[bot]` + rama `dependabot/` (siguen exigidos `verify`, conversaciones resueltas y revisión del maintainer) | El contrato de alcance es enforced, no una sugerencia |
| `.github/PULL_REQUEST_TEMPLATE.md` | `Closes #`, criterios copiados del issue, in/out of scope, verificación, *Scope rule* | Obliga a declarar alcance antes de codificar |
| `.coderabbit.yaml` | Perfil `chill`, `request_changes_workflow: false` (advisory), `path_instructions` de alcance + seguridad, linters duplicados de CI desactivados, `gitleaks`/`semgrep` activos, `code_guidelines` desde `AGENTS.md` + arquitectura | Revisión automática sin ratchet que bloquee por hallazgos fuera de alcance |
| `scripts/check_scripts.sh` | `bash -n` + comportamiento de seguridad de los scripts, sin red, <1 s. Lo corren `verify.sh` y CI | Los scripts del repo también son código verificado |
| Disciplina de alcance (`AGENTS.md`) | Triage en 3 buckets (defecto en alcance / regresión del PR / fuera de alcance → follow-up issue); tras 2 rondas de revisión, pausa para revisión de alcance del mantenedor; un issue por PR; registrar disposición de cada hallazgo | Evita que el PR se expanda en hardening oportunista |
| `docs/ISSUE_IMPLEMENTATION_PLANS.md` | Decisiones de comportamiento + criterios de aceptación por issue, antes de codificar | El plan se revisa antes que el código |
| `CODE_RABBIT_FIX_PLAN.md` | Ejemplo de triage: *In-Scope* vs *Follow-up issues* | Cada hallazgo tiene disposición explícita |
| Labels `security`, `audit`, `ci`, `performance` | Taxonomía por riesgo/área, no solo tipo | Triage por riesgo |

Lo que rust-admin **no** tiene (y este repo sí, correctamente): templates de
issue como formularios. Se conservan ambos: formularios para reportar,
contrato de alcance para fusionar.

## 2. Mapeo rust-admin → asistente (modelado al stack TS/Postgres)

| rust-admin | asistente (esta rama) |
|---|---|
| `AGENTS.md` | `AGENTS.md` — sandbox Node/pnpm, app legacy `src/` prohibida, disciplina de alcance, adversarial review obligatorio |
| `scripts/verify.sh` | `scripts/verify.sh` — `typecheck → lint → unit → integration (Postgres) → dashboard build → routes smoke → audit:gate → secrets → workflow checks`. `pnpm verify` y `pnpm ci:local` (alias) lo invocan |
| `ci.yml` (3 jobs) | `ci.yml` — job `verify` corre el gate completo (antes faltaban build del dashboard, `audit:gate` y `secrets`); job `deploy-railway` sin cambios |
| `pr-scope.yml` | `.github/workflows/pr-scope.yml` — exige `Closes #` + secciones *Issue acceptance criteria / In scope / Out of scope / Verification / Adversarial review*; los PRs de Dependabot (`dependabot[bot]` + rama `dependabot/`) pasan sin ese cuerpo pero siguen sujetos a `verify` y conversaciones resueltas |
| `PULL_REQUEST_TEMPLATE.md` | Reescrito con la misma estructura + enlace a la DoD y sección de adversarial review |
| `.coderabbit.yaml` | `.coderabbit.yaml` — `chill`, advisory, instrucciones de alcance + seguridad (aislamiento por tenant/RLS, firma de webhook WhatsApp, sin secretos/PII en logs), `code_guidelines`: `AGENTS.md`, DoD, ADRs |
| `check_scripts.sh` | `scripts/check-workflow.sh` — `bash -n` en `scripts/*.sh`, `node --check` en `scripts/*.mjs`, existencia de la DoD, YAML válido de templates, **paridad del gate** (`verify.sh` ≡ CI), **paridad de entorno** (CI define todas las variables que valida `env.ts`), self-test de `pr-scope`, y `CODEOWNERS` sin placeholders |
| (sin equivalente) | `scripts/check-dashboard-routes.sh` — smoke test HTTP del middleware: públicas 200 sin sesión, protegidas 307 a `/login`, `/login` con cookie → `/`. Cubre el bug de #1 con un gate, no solo con revisión manual |
| (sin equivalente) | `scripts/pr-scope-selftest.mjs` — ejecuta el JavaScript embebido de `pr-scope.yml` contra fixtures (issue enlazado, URL de issue, sin issue, solo el enlace, template dentro de un bloque de código, Dependabot válido y rama/autor suplantados). Ningún linter mira ese YAML y su fallo es silencioso |
| `ISSUE_IMPLEMENTATION_PLANS.md` | Este documento + regla en `AGENTS.md`: issue con criterios de aceptación antes de codificar |
| Triage 3 buckets + regla de 2 rondas | Copiado a `AGENTS.md` y a la DoD |

## 3. Divergencia corregida: local vs CI

Antes: `scripts/ci-local.sh` corría **más** que `.github/workflows/ci.yml`
(integration separada, build del dashboard, `audit:gate`, `secrets` no
estaban en CI). "Verde en local" no implicaba verde en CI — el defecto
exacto que `verify.sh` de rust-admin está diseñado para evitar.

Durante la implementación apareció una segunda divergencia, más sutil:
`apps/api/test/shutdown.test.ts` arranca el servidor real, que valida el
entorno en `apps/api/src/env.ts`. CI le pasa esas variables en el bloque
`env:` del workflow, pero en local no existían, así que `pnpm test` fallaba
por el entorno y no por el cambio. `scripts/verify.sh` ahora exporta los
mismos valores desechables de CI (`DATABASE_URL`, `META_APP_SECRET`,
`JWT_SECRET`, …) antes de correr tests.

Ahora:

- `scripts/verify.sh` es la única definición del gate. CI ejecuta los mismos
  comandos en pasos separados (más la acción `gitleaks` y el job de deploy).
- `pnpm ci:local` es un alias de `pnpm verify` (`scripts/ci-local.sh` solo
  hace `exec`).
- `scripts/check-workflow.sh` verifica la **paridad** del gate: cada comando
  del gate debe aparecer en `scripts/verify.sh` **y** en
  `.github/workflows/ci.yml`. Si alguien agrega un check en un solo lado, el
  gate falla. Es el reemplazo automatizado de la disciplina manual.
- Si no hay Postgres alcanzable, `verify.sh` falla rápido con instrucciones
  (`pnpm db:up`), excepto con `SKIP_DB_TESTS=1`, que imprime `SKIPPED` y
  termina con `⚠ … EXCEPT integration tests`. Nunca reporta verde completo
  sin haber corrido la integración: la regla de rust-admin *"do not claim a
  check passed if it couldn't run"* está codificada, no solo escrita.

## 4. Adversarial review, scope lock y revisión (proceso actualizado en #76)

Ningún PR se abre sin una pasada adversarial sobre el diff, registrada en el
cuerpo del PR (sección *Adversarial review* del template, enforced por
`pr-scope.yml`). El pase se repite antes de cada push sobre el diff
incremental/acumulado. Los PRs generados por Dependabot (`dependabot[bot]` +
rama `dependabot/`) son la única excepción al cuerpo de 7 secciones; el
workflow exige ambos (autor y prefijo de rama) para evitar que una rama humana
se autoexcluya, y esos PRs siguen sujetos a `verify`, conversaciones
resueltas y revisión del maintainer.

1. **Alcance:** ¿cada archivo cambiado está declarado en *In scope*? ¿Hay
   un issue por PR? ¿Cambios de API/esquema/auth/UX fuera de aceptación?
   Si sí, parar y aplicar scope lock/aprobación previa.
2. **Seguridad:** ¿secretos, PII en logs, aislamiento por tenant, firma de
   webhook, superficie pública nueva?
3. **Casos borde:** trailing slash, query strings, rutas con mayúsculas,
   senders desconocidos, estados vacíos/error.
4. **Tests:** ¿hay un test/gate que reproduce el bug o verifica el fix?
   Si no, ¿por qué no aplica? Si el entorno local no permite correr el gate,
   documentar evidencia esperada y dejar que CI dé el rojo→verde.
5. **Documentación:** ¿comandos, variables o contratos cambiaron sin
   actualizar docs?
6. **Disposición:** cada hallazgo se clasifica en *fixed / deferred to
   follow-up issue / rejected with rationale* (buckets de rust-admin).

### Reglas anti scope-creep y anti-ciclos

- **Scope lock:** antes de codificar se fijan aceptación, non-goals y áreas
  permitidas. Cambios de API/contrato, esquema, auth/infra compartida, UX
  nueva o áreas no declaradas requieren aprobación del maintainer **antes** de
  implementar y se registran en `Scope amendments`. No se enmienda el issue
  después para justificar código ya escrito.
- **Triage por defecto:** solo se corrige en el PR lo que viola aceptación o
  es regresión del PR. Comportamiento nuevo, UX, arquitectura/hardening,
  preexistente o duplicado → follow-up issue; `Minor`/`Quick win` no es
  permiso para expandir.
- **Máximo 2 rondas de review/fix:** después se hace scope freeze del
  maintainer; solo defectos in-scope o regresiones; no pedir otro
  `@coderabbitai full review` ni reabrir implementación por hardening
  advisory. Cada ronda queda en `Review rounds` del PR.
- **CodeRabbit:** solicitar al abrir el PR y registrar estado; usar full review
  solo al inicio o tras rewrite mayor aprobado; si queda `SKIPPED` o
  rate-limited, documentar y reintentar/continuar según la política; resolver
  los hilos de revisión tras registrar su disposición.
- **Verificación local vs CI:** en máquinas limitadas el agente corre checks
  focalizados (typecheck/lint/tests del área tocada) y CI es la autoridad para
  `pnpm verify`, build, E2E completo y suites pesadas. El PR declara qué corrió
  local y qué corre CI. Si existe `.agent-local.md` (ignorado por Git y
  específico de la máquina; ver `docs/agent-local.example.md`), el agente lo
  lee y respeta qué comandos evitar localmente, sin debilitar `verify.sh` ni
  la paridad con CI.

## 5. Fixes de los hallazgos del adversarial review del PR #6

| # | Hallazgo | Fix en esta rama |
|---|---|---|
| 1 | PR mezcla 3 issues (viola la DoD) | No deshacer (PR abierto, CI verde); `pr-scope.yml` + regla *un issue por PR* evitan que se repita. Excepción documentada en el cuerpo del PR |
| 2 | Sin tests para #1/#2 | `scripts/check-dashboard-routes.sh` (gate HTTP del middleware) + `data-sender` ya presente para futuros tests del hilo |
| 3 | `/terms` sin fuente en `docs/`; cuerpo del PR sobreestimaba | Nuevo `docs/security/terms.md` como fuente de verdad de la página; cuerpo del PR corregido |
| 4 | Login usa `<a>` (recarga, pierde lo tecleado) | `<Link>` de Next en la pantalla de login |
| 5 | Bloques EN sin `lang="en"` | `lang="en"` en las secciones inglesas de las 3 páginas legales |
| 6 | `CODEOWNERS`: orden tapado + slash inconsistente | Reordenado (específico antes que `/docs/**`), slashes consistentes |
| 7 | `.message-assistant` duplica `.message-staff` | Selector agrupado para la alineación compartida |
| 8 | DoD: *"la misma que verifica el CI"* (CI solo chequea existencia) | Redacción honesta: CI enforced vs checklist manual |
| 9 | `config.yml` → `blob/main` 404 hasta mergear | Aceptado (práctica estándar); se resuelve al fusionar |
| 10 | Distinción solo por color | Caption "Asistente" + `data-sender` + `aria-label` por remitente; color no es el único canal |
| 11 | *(encontrado por la revisión adversarial de **este** diff)* `pr-scope.yml` tenía las regex con los escapes duplicados (una barra invertida de más en cada escape de las regex), así que **ningún** PR habría podido enlazar un issue | Regex corregidas + `scripts/pr-scope-selftest.mjs`, que corre los fixtures como test y quedó cableado en `check-workflow.sh` (probado reintroduciendo el bug) |
| 12 | *(mismo diff)* `verify.sh` corría `pnpm test` sin las variables de entorno que CI sí define: `shutdown.test.ts` fallaba por entorno, no por el cambio | Defaults de CI exportados en `verify.sh` + chequeo de paridad de entorno en `check-workflow.sh` |
| 13 | *(mismo diff)* `check-dashboard-routes.sh` usaba un puerto fijo y solo esperaba un 200: con un servidor viejo escuchando ahí, **daba verde contra un build obsoleto**. El test negativo (quitar `/terms` del allow-list) pasó cuando debía fallar | Puerto efímero libre, error duro si `DASHBOARD_SMOKE_PORT` ya está ocupado, aborto si el servidor muere al arrancar. Reintroducido el bug: ahora falla `✗ /terms -> 307` |

### 5.1 Excepción registrada: un PR con tres issues

El PR cierra #1, #2 y #4 en un solo cambio, que viola la regla *un issue por
PR* de `AGENTS.md`. Se acepta como excepción **documentada** porque:

- los tres estaban bloqueados por la misma causa (CI sin enforcement, sin
  DoD), así que cualquier orden dejaba un issue imposible de verificar;
- el mismo gate (`pnpm verify` + smoke de rutas) verifica los tres;
- deshacer la rama en tres PRs implicaba reescribir historia ya revisada y
  aprobada por el CI, con más riesgo que mantenerla junta.

Lo que evita que se repita: `pr-scope.yml` exige criterios de aceptación en el
cuerpo, `AGENTS.md` fija la regla y la plantilla de PR pide declarar el issue
enlazado. La próxima excepción tiene que justificarse igual, en el PR.

## 6. Pendientes y seguimiento

- **Ruleset de `main` como única fuente de protección** (ver
  `docs/operations/repository-security.md`): exige PR, checks `verify` y
  `PR scope contract`, rama al día, conversaciones resueltas, squash,
  bloquea force-push/borrado y aplica también a administradores. No exige
  aprobaciones ni code-owner review (`required_approving_review_count: 0`,
  `require_code_owner_review: false`) y no hay bypass actors: compatible con
  solo-dev sin catch-22. No mantener además branch protection clásica.
- **Revisión legal** de los textos DRAFT (`docs/security/privacy*.md`,
  `terms.md`) antes de uso con clientes reales → issue #9.

Issues de seguimiento abiertos por los hallazgos diferidos de este cambio:

- **#7** — E2E del hilo de conversación (asistente vs personal) usando
  `data-sender`; hoy la distinción solo está cubierta a mano.
- **#9** — revisión legal de los textos DRAFT y retiro del banner.

## 7. Lecciones de #24/#77: drift, scope creep y ciclos de revisión

El PR #77 (#24) acumuló cinco rondas de CodeRabbit y cambios de alcance que
originalmente no estaban en el issue (precondiciones de API, transacciones de
auditoría, drafts en `sessionStorage`, guard de navegación). La mayoría eran
defectos reales del código nuevo, pero el ciclo se alargó porque cada
`full review` volvió a abrir superficie de hardening y se trató cada advisory
como bloqueante.

Ajustes incorporados a este proceso (#76):

- Tope de 2 rondas + scope freeze y triage que difiere por defecto lo que no
  sea defecto in-scope/regresión del PR.
- Scope lock y `Scope amendments` explícitos antes de codificar; no enmiendas
  posteriores para justificar el diff.
- Uso disciplinado de CodeRabbit y resolución de hilos tras registrar
  disposición.
- `.agent-local.md` ignorado para políticas de verificación específicas de la
  máquina; CI como autoridad del gate completo y PR declara evidencia local
  focalizada.
- Follow-ups preservados: #78 (sesión/tenant), #79 (Back/Forward guard),
  #80 (auditoría/contención), #81 (recuperación de conflictos 409).
