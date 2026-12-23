# Aviso de privacidad / Privacy notice

> **DRAFT — requiere revisión legal antes de publicarlo.**
> **DRAFT — requires legal review before publishing.**

El **aviso de privacidad integral** vigente se publica en `/privacy-policy`
desde la tabla `legal_content` (editable en `/settings/legal`); los archivos de
`docs/security/public/` son el seed/fallback versionado. Este documento conserva
el aviso simplificado para el primer contacto y la línea de divulgación del
asistente.

## Español

### Aviso simplificado (primer contacto por WhatsApp / Instagram / Messenger)

> **[Razón social]**, con domicilio en [dirección], es responsable de sus datos personales. Al contactarnos por este medio recibimos su [número de teléfono / usuario de Instagram / identificador de conversación], su nombre de perfil, su foto de perfil y el contenido de sus mensajes. Los trataremos para atender su solicitud y, si lo autoriza, para enviarle información sobre nuestros servicios. Puede limitar el uso o ejercer sus derechos ARCO escribiendo a [correo]. Consulte el aviso de privacidad integral en [URL del aviso de privacidad integral].

**Datos y conservación:** el aviso integral detalla las categorías de datos, las
finalidades principales y secundarias, las transferencias nacionales y al
extranjero, el procedimiento ARCO (respuesta en un máximo de 20 días hábiles,
gratuito) y la autoridad competente. Los mensajes y eventos se conservan durante
el periodo configurado por el negocio (90 días por defecto) y luego se eliminan
automáticamente; puedes solicitar acceso o eliminación total escribiendo al
negocio.

## English

### Simplified notice (first contact via WhatsApp / Instagram / Messenger)

> **[Legal entity name]**, with domicile at [address], is responsible for your personal data. When you contact us through this channel we receive your [telephone number / Instagram username / conversation identifier], profile name, profile photo and the content of your messages. We will process them to handle your request and, if you authorize it, to send you information about our services. You may limit their use or exercise your ARCO rights by writing to [email]. Please review the integral privacy notice at [integral privacy notice URL].

**Data and retention:** the integral notice describes the data categories,
primary and secondary purposes, domestic and international transfers, the ARCO
procedure (response within a maximum of 20 business days, free of charge) and
the competent authority. Messages and events are kept for the period configured
by the business (90 days by default) and then deleted automatically; you may
request access or full deletion by writing to the business.

---

## Disclosure line for the first automated reply

Added to `HANDOFF_NOTICE` in `apps/api/src/copy.ts` (flagged choice: extending
the existing notice rather than sending a second first-contact message, so the
pipeline behaviour and message count stay unchanged):

> "Estás hablando con un asistente automático. Puedo conectarte con una persona
> cuando lo necesites."
>
> "You're talking to an automated assistant. I can connect you with a person
> whenever you need."

Operator TODO: legal review of all texts before the pilot (#9).
