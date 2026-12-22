import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tus derechos (ARCO) — Asistente Casa Pelícano",
  description:
    "Cómo ejercer tus derechos de acceso, rectificación, cancelación y oposición sobre tus datos personales.",
};

/**
 * Fuente: docs/security/privacy.md (sección Borrado: exportar con
 * GET /api/tenant/export y borrar con DELETE /api/tenant/data, ambos del
 * operador) y docs/security/privacy-notice.md (derechos LFPDPPP). Esta página
 * explica al titular cómo solicitarlo por WhatsApp; los endpoints son del
 * operador del negocio, no del cliente final.
 */
export default function DataRightsPage() {
  return (
    <article className="stack">
      <h1 className="page-title">Tus derechos</h1>
      <p className="muted">
        <strong>DRAFT — requiere revisión legal antes de usarse con clientes reales.</strong>
      </p>

      <h2 className="section-title">Español</h2>
      <p>
        Conforme a la LFPDPPP tienes derecho a <strong>acceder</strong> a tus datos
        personales, <strong>rectificarlos</strong> si son inexactos,{" "}
        <strong>cancelarlos</strong> (eliminarlos) y <strong>oponerte</strong> a su
        tratamiento.
      </p>
      <p>
        <strong>Cómo ejercerlos:</strong> escribe al negocio a este mismo número de WhatsApp
        indicando qué derecho quieres ejercer. El operador puede entregarte una copia de tus
        datos (conversaciones, mensajes y cotizaciones asociadas) y, si lo pides, eliminarlos
        por completo de la base de datos del negocio.
      </p>
      <p>
        <strong>Qué guardamos:</strong> tu número de teléfono, tu nombre (si lo compartiste),
        el contenido de tus mensajes y, si pediste cotización, los datos de la solicitud
        (nombre, fechas, servicio, tamaño del grupo). Los mensajes se eliminan
        automáticamente tras el periodo de retención del negocio (por defecto 90 días).
      </p>
      <p>
        <strong>Con quién se comparte:</strong> solo con WhatsApp (entrega de mensajes) y con
        el proveedor que genera las respuestas automáticas. Sin analítica ni rastreo.
      </p>

      <div lang="en">
        <h2 className="section-title">English</h2>
        <p>
          Under the LFPDPPP you have the right to <strong>access</strong> your personal data,{" "}
          <strong>rectify</strong> it if inaccurate, <strong>cancel</strong> it (delete it) and{" "}
          <strong>object</strong> to its processing.
        </p>
        <p>
          <strong>How to exercise them:</strong> write to the business at this same WhatsApp
          number stating which right you want to exercise. The operator can provide a copy of
          your data (conversations, messages and related quotes) and, on request, delete it
          entirely from the business database.
        </p>
        <p>
          <strong>What we keep:</strong> your phone number, your name (if you shared it), your
          message content and, if you requested a quote, the request details (name, dates,
          service, group size). Messages are deleted automatically after the business retention
          period (90 days by default).
        </p>
        <p>
          <strong>Who it is shared with:</strong> only WhatsApp (message delivery) and the
          provider that generates automated replies. No analytics, no tracking.
        </p>
      </div>
    </article>
  );
}
