# Definition of Done — Asistente Bilingüe

> Un cambio está **terminado** solo cuando cumple **todos** los criterios de
> esta lista. Si falta uno, el PR no se fusiona.
>
> **Qué verifica el CI automáticamente:** `pnpm verify` (`scripts/verify.sh`)
> corre typecheck, lint, tests unitarios e integración, build del dashboard,
> smoke test de rutas del middleware, checks del workflow (existencia de este
> documento, YAML de templates, sintaxis de scripts), `audit:gate` y
> `secrets`, más la acción `gitleaks`. El resto de esta lista es checklist
> manual del PR (ver `.github/PULL_REQUEST_TEMPLATE.md`, enforced por
> `.github/workflows/pr-scope.yml`; los PRs de Dependabot con autor
> `dependabot[bot]` y rama `dependabot/` están exentos del cuerpo de 7
> secciones, pero siguen sujetos a `verify`, conversaciones resueltas y
> revisión del maintainer).

## 1. Alcance y trazabilidad

- [ ] El PR enlaza **un** issue (`Closes #N`). Un issue por PR; sin refactors
      ni cambios fuera de alcance.
- [ ] **Scope lock:** el issue/plan define aceptación y non-goals antes de
      codificar; cualquier cambio de API/contrato/esquema/auth/UX nueva no
      declarado requiere aprobación explícita del maintainer **antes** de
      implementar y queda registrado en `Scope amendments` del PR.
- [ ] El cambio hace **solo** lo que pide el issue. Cada archivo cambiado
      está declarado en *In scope* del PR.
- [ ] No se toca la app legacy de la raíz (`src/`, `pnpm dev:legacy`). El
      producto es `apps/api` + `apps/dashboard` (ver `README.md`).
- [ ] Cada hallazgo de revisión se triagea antes de repararlo: defecto en
      alcance o regresión del PR (se corrige aquí); comportamiento nuevo,
      UX, arquitectura/hardening, preexistente o duplicado → follow-up issue
      y se difiere. `Minor`/`Quick win` no implica expandir el PR.
- [ ] Se respeta el máximo de **2 rondas de review/fix**; después se hace
      revisión de alcance del maintainer con parada estricta y solo se
      corrigen defectos in-scope/regresiones. Cualquier scope amendment
      posterior requiere aprobación y queda en `Scope amendments`.

## 2. Código

- [ ] TypeScript compila sin errores: `pnpm typecheck`.
- [ ] Lint sin errores: `pnpm lint`.
- [ ] Sin secretos en el código, logs ni commits: `pnpm secrets` (gitleaks).
      Los valores reales viven solo en variables de entorno (`.env.example`
      documenta las claves, nunca valores reales).
- [ ] Sin `console.log` de depuración ni código comentado sin explicar.

## 3. Tests

- [ ] Tests unitarios pasan: `pnpm test`.
- [ ] Si el cambio toca la API o la base de datos, los tests de integración
      pasan contra Postgres real: `pnpm test:integration`
      (o `pnpm verify`, que corre todo lo anterior más el build).
- [ ] Si el cambio agrega comportamiento, agrega o actualiza tests que lo
      cubran. Un bug se cierra con un test o gate que reproduce el fallo
      (p. ej. `scripts/check-dashboard-routes.sh` para el middleware).
- [ ] Un gate nuevo se vio **fallar** con el bug presente antes de darlo por
      bueno (reintroduce el bug, observa el rojo, restaura).

## 4. Seguridad y dependencias

- [ ] Auditoría de dependencias sin hallazgos nuevos: `pnpm audit:gate`.
      Todo advisory nuevo se triagea en `docs/security/dependency-audit.md`
      antes de fusionar; el silencio no es aceptación.
- [ ] El cambio no amplía la superficie de datos personales sin actualizar
      `docs/security/data-inventory.md` y, si aplica,
      `docs/security/privacy.md`.
- [ ] Sin cambios en infraestructura compartida (auth, aislamiento por
      tenant, firma de webhook, esquema BD) salvo que el issue lo exija
      explícitamente; si es necesario, mínimo, aislado y testeado.

## 5. Documentación

- [ ] Si cambia un comando, una variable de entorno o un flujo de despliegue,
      se actualiza `README.md` o el documento correspondiente en `docs/`.
- [ ] Si cambia un contrato de la API, se documenta el cambio en el PR
      (breaking change explícito o "sin breaking changes").
- [ ] Texto legal/privacidad: el contenido publicado vive en `legal_content`
      (BD, editable en `/settings/legal` por roles `admin`/`legal`); se guarda
      como DRAFT hasta aprobación legal. `docs/security/public/*.md` son
      seed/fallback y snapshot versionado; decisiones e inventario siguen en
      `docs/security/`. DRAFT sigue visiblemente DRAFT.

## 6. Verificación en entorno real

- [ ] Si `.agent-local.md` existe en la raíz, se siguió su política local
      (archivo ignorado por Git, específico de la máquina). Nunca debilita CI
      ni modifica `scripts/verify.sh`.
- [ ] En máquina local limitada se ejecutan checks focalizados (typecheck,
      lint, tests acotados del área tocada) y el PR declara exactamente qué
      corrió local; **CI es autoridad** para `pnpm verify`, build de
      dashboard, E2E completo y suites pesadas.
- [ ] El cambio se probó en local con `pnpm dev` cuando el entorno lo permite
      (o se explica por qué no aplica).
- [ ] Si toca el dashboard, el build de producción pasa en CI:
      `pnpm --filter @ab/dashboard build` (o se indica si corrió local).
- [ ] Si toca despliegue, se verificó en Railway (o se indica el paso manual
      pendiente en el PR).
- [ ] No se afirma que un check pasó si se omitió o no pudo correr.

## 7. Adversarial review (antes de abrir el PR y antes de cada push)

- [ ] Pasada adversarial sobre el diff registrada en el PR: alcance,
      seguridad, casos borde, tests, documentación.
- [ ] En cada push nuevo a un PR abierto se repite el pase sobre el diff
      incremental/acumulado y se actualizan las disposiciones.
- [ ] Cada hallazgo con disposición: fixed / deferred to follow-up issue /
      rejected with rationale.
- [ ] `Scope amendments` registra cualquier cambio de alcance aprobado antes
      de codificar (o dice `None`).

## 8. Revisión

- [ ] El PR tiene el CI en verde en la rama (`verify` + `PR scope contract`) y
      cumple la política de revisión/CodeRabbit.
- [ ] CodeRabbit fue solicitado al crear el PR y su estado/rondas quedó
      registrado en `Review rounds`; si quedó `SKIPPED`/rate-limited se
      documentó el motivo y el reintento/constancia.
- [ ] Máximo 2 rondas de review/fix; tras el scope freeze solo se corrigieron
      defectos in-scope o regresiones del PR, y los demás hallazgos tienen
      follow-up enlazado.
- [ ] Todos los hilos de revisión tienen disposición registrada y están
      resueltos (la branch protection exige conversaciones resueltas).
- [ ] Los checks obligatorios pasan: typecheck, lint, tests, gitleaks,
      auditoría de dependencias, build del dashboard y smoke de rutas.
