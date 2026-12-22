# Archivo histórico — Oracle Cloud Always Free

Estos artefactos corresponden al despliegue anterior en Oracle Cloud Always
Free y **no forman parte de la operación actual ni de CI**. Railway Hobby es el
único host de producción (ver `docs/deployment/production-deployment.md`).

Se conservan solo como referencia histórica:

- `docker-compose.prod.yml`
- `Caddyfile`
- `deploy-oracle.sh`

Fueron movidos desde la raíz/`scripts/`; las rutas relativas dentro de
`deploy-oracle.sh` corresponden a su ubicación original. No reactivar sin
revisar y actualizar esas rutas, secretos y el workflow de CI.
