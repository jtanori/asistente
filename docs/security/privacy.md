# Privacidad y datos / Privacy & data

> **DRAFT — requiere revisión legal antes de usarse con clientes reales.**
> **DRAFT — requires legal review before use with real customers.**

## Inventario de datos / Data inventory

| Tabla / Table | Datos personales / Personal data | Por qué / Why | Dónde / Where | Retención / Retention |
|---|---|---|---|---|
| `contacts` | teléfono, nombre | identificar al cliente que escribe | PostgreSQL (host del proyecto) | mientras exista la conversación; se borra con `DELETE /api/tenant/data` |
| `messages` | contenido de los mensajes, teléfono vía la conversación | responder las consultas | PostgreSQL | `retentionDays` (predeterminado 90 días) — `scripts/retention.ts` |
| `conversations` | historial de la conversación | mantener el contexto de la atención | PostgreSQL | se borra con el tenant |
| `leads` | nombre, fechas, servicio, tamaño del grupo | preparar una cotización | PostgreSQL | hasta que el tenant elimine sus datos |
| `audit_logs` | correo del operador, acciones | seguridad y trazabilidad | PostgreSQL | sin borrado automático (se elimina con el tenant) |
| `events` | resúmenes (nombre del cliente, idioma, motivo) — nunca cuerpos de mensaje | notificar al negocio | PostgreSQL | `retentionDays` |
| logs de la aplicación | teléfono solo como último número para depurar; nunca contraseñas ni tokens | operación | stdout / log shipping | según el transporte de logs |

Los mensajes **no** se envían a ningún tercero salvo: OpenAI (respuesta) y la API
de WhatsApp (entrega). No hay analítica, no hay cookies de rastreo.

Messages are only shared with two processors: OpenAI (reply generation) and the
WhatsApp API (delivery). No analytics, no tracking cookies.

## Retención / Retention

- `retentionDays` en la configuración publicada del tenant (predeterminado 90,
  mínimo 7).
- `pnpm --filter @ab/api exec tsx scripts/retention.ts` borra `messages` y
  `events` más antiguos que la ventana y escribe una fila `retention.run` en
  `audit_logs` con los conteos. **Nunca** borra `leads`, `config_versions` ni
  `knowledge_items`.
- Corre por cron nocturno; también se puede ejecutar manualmente.

## Borrado / Deletion

1. Exportar: `GET /api/tenant/export` (rol `owner`) — JSON con tenant, config,
   knowledge, contacts, conversations, leads y messages (se transmite por lotes,
   no carga todo en memoria).
2. Borrar: `DELETE /api/tenant/data` con `{"confirm":"<slug-del-tenant>"}` — el
   operador debe escribir el slug. Borra el tenant y, por `ON DELETE CASCADE`,
   todo lo anterior. Queda una fila `tenant.delete` en `audit_logs` (sin
   `tenant_id`, porque el tenant ya no existe) con los conteos.
3. Registrar la fecha de la solicitud del cliente en el expediente del negocio.

## Datos fuera de México / Data residency

- PostgreSQL corre en el host del proyecto (ver `docker-compose.yml`).
- OpenAI procesa el texto del mensaje para generar la respuesta; revisar el
  acuerdo de datos de OpenAI antes de comprometerlo por escrito al cliente.
- La API de WhatsApp recibe el número de teléfono y el cuerpo del mensaje.

## Consentimiento / Consent

Los clientes finales hablan con un sistema automático. La divulgación recomendada
(en la primera respuesta, ver `privacy-notice.md`):

> "Estás hablando con un asistente automático. Puedo conectarte con una persona
> cuando lo necesites."
