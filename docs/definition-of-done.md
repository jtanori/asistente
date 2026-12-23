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
> `.github/workflows/pr-scope.yml`).

## 1. Alcance y trazabilidad

- [ ] El PR enlaza **un** issue (`Closes #N`). Un issue por PR; sin refactors
      ni cambios fuera de alcance.
- [ ] El cambio hace **solo** lo que pide el issue. Cada archivo cambiado
      está declarado en *In scope* del PR.
- [ ] No se toca la app legacy de la raíz (`src/`, `pnpm dev:legacy`). El
      producto es `apps/api` + `apps/dashboard` (ver `README.md`).
- [ ] Cada hallazgo de revisión se triagea: defecto en alcance / regresión
      del PR (se corrige aquí) o fuera de alcance (follow-up issue).
      Tras 2 rondas de revisión, pausa para revisión de alcance.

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

- [ ] El cambio se probó en local con `pnpm dev` (API `:3001` + dashboard
      `:3000`) o se explica por qué no aplica.
- [ ] Si toca el dashboard, el build de producción pasa:
      `pnpm --filter @ab/dashboard build`.
- [ ] Si toca despliegue, se verificó en Railway (o se indica el paso manual
      pendiente en el PR).

## 7. Adversarial review (antes de abrir el PR)

- [ ] Pasada adversarial sobre el diff registrada en el PR: alcance,
      seguridad, casos borde, tests, documentación.
- [ ] Cada hallazgo con disposición: fixed / deferred to follow-up issue /
      rejected with rationale.

## 8. Revisión

- [ ] El PR tiene al menos una revisión aprobada de un CODEOWNER
      (ver `CODEOWNERS`) y el CI en verde en la rama del PR.
- [ ] Los checks obligatorios pasan: typecheck, lint, tests, gitleaks,
      auditoría de dependencias, build del dashboard y smoke de rutas.
