# Definition of Done — Asistente Bilingüe

> Un cambio está **terminado** solo cuando cumple **todos** los criterios de
> esta lista. Si falta uno, el PR no se fusiona. Esta lista es la misma que
> verifica `.github/workflows/ci.yml` (paso *Verify DoD Compliance*) y
> `scripts/ci-local.sh` (`pnpm ci:local`).

## 1. Alcance y trazabilidad

- [ ] El PR enlaza el issue que resuelve (`Closes #N` / `Fixes #N`) o explica
      por qué no hay issue.
- [ ] El cambio hace **solo** lo que pide el issue. Sin refactors ni cambios
      de configuración fuera de alcance.
- [ ] No se toca la app legacy de la raíz (`src/`, `pnpm dev:legacy`). El
      producto es `apps/api` + `apps/dashboard` (ver `README.md`).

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
      (o `pnpm ci:local`, que corre todo lo anterior más el build).
- [ ] Si el cambio agrega comportamiento, agrega o actualiza tests que lo
      cubran. Un bug se cierra con un test que reproduce el fallo.

## 4. Seguridad y dependencias

- [ ] Auditoría de dependencias sin hallazgos nuevos: `pnpm audit:gate`.
      Todo advisory nuevo se triagea en `docs/security/dependency-audit.md`
      antes de fusionar; el silencio no es aceptación.
- [ ] El cambio no amplía la superficie de datos personales sin actualizar
      `docs/security/data-inventory.md` y, si aplica,
      `docs/security/privacy.md`.

## 5. Documentación

- [ ] Si cambia un comando, una variable de entorno o un flujo de despliegue,
      se actualiza `README.md` o el documento correspondiente en `docs/`.
- [ ] Si cambia un contrato de la API, se documenta el cambio en el PR
      (breaking change explícito o "sin breaking changes").

## 6. Verificación en entorno real

- [ ] El cambio se probó en local con `pnpm dev` (API `:3001` + dashboard
      `:3000`) o se explica por qué no aplica.
- [ ] Si toca el dashboard, el build de producción pasa:
      `pnpm --filter @ab/dashboard build`.
- [ ] Si toca despliegue, se verificó en Railway (o se indica el paso manual
      pendiente en el PR).

## 7. Revisión

- [ ] El PR tiene al menos una revisión aprobada de un CODEOWNER
      (ver `CODEOWNERS`) y el CI en verde en la rama del PR.
- [ ] Los checks obligatorios pasan: typecheck, lint, tests, gitleaks,
      auditoría de dependencias y build del dashboard.
