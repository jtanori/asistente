# Pull Request

## Qué cambia y por qué

<!-- Una o dos frases. Enlaza el issue: Closes #N / Fixes #N -->

## Tipo de cambio

- [ ] `feat` (nueva funcionalidad)
- [ ] `fix` (corrección de bug)
- [ ] `docs` (documentación)
- [ ] `refactor` (refactorización sin cambio de comportamiento)
- [ ] `test` (solo tests)
- [ ] `chore` (CI, configuración, dependencias)

## Definition of Done

Ver `docs/definition-of-done.md`. Marca solo lo que verificaste:

- [ ] Enlaza el issue (o explica por qué no hay issue)
- [ ] `pnpm typecheck` y `pnpm lint` pasan
- [ ] `pnpm test` pasa; si toca API/BD, `pnpm test:integration` pasa
- [ ] `pnpm audit:gate` y `pnpm secrets` pasan (sin advisories ni secretos nuevos)
- [ ] Documentación actualizada si cambia un comando, variable o contrato
- [ ] Probado en local (`pnpm dev`) o en Railway; build del dashboard si aplica
- [ ] Sin breaking changes (o descritos arriba)

## Revisión

<!-- El CODEOWNER correspondiente aprueba según CODEOWNERS. No menciones usuarios placeholder. -->
