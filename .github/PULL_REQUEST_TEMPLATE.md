# Pull Request Template

## Descripción de los cambios
<!-- Qué cambió y por qué -->

### Contexto y Motivo
<!-- Por qué es necesario este cambio, problema que resuelve -->

### Checklist:
- [ ] He leído las guías de contribución del proyecto
- [ ] He añadido/actualizado documentación según sea necesario
- [ ] He verificado que los tests pasan (`pnpm test`, `pnpm build`)
- [ ] He revisado que no hay breaking changes no intencionados
- [ ] He revisado el impacto en el despliegue Railway
- [ ] He añadido/actualizado el Definition of Done

### Checklist de Calidad:
- [ ] Código formateado (`pnpm format` o `prettier`)
- [ ] TypeScript types correctos (`pnpm typecheck`)
- [ ] Sin warnings de ESLint críticos
- [ ] Performance no degradada (checks básicos)
- [ ] Seguridad: Sin secrets expuestos en commits/logs

### Change Type:
- ` Minor (agrega funcionalidad sin romper lo existente)`
- ` Major (cambia comportamiento o API)`
- ` Patch (arregla bug, sin cambios mayores)`

### Revisiones Solicitadas:
@usuario1 @usuario2

### Checks Obligatorios (GitHub Actions):
- [ ] Railway CI passes
- [ ] Gitleaks passes
- [ ] TypeScript check passes
- [ ] Lint passes
