import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Términos del servicio — Asistente Casa Pelícano",
  description:
    "Condiciones de uso del asistente automático de Casa Pelícano por WhatsApp.",
};

/**
 * Fuente: docs/security/terms.md (fuente de verdad; derivado de
 * docs/security/privacy.md). DRAFT: requiere revisión legal antes de usarse
 * con clientes reales, igual que el aviso de privacidad.
 */
export default function TermsPage() {
  return (
    <article className="stack">
      <h1 className="page-title">Términos del servicio</h1>
      <p className="muted">
        <strong>DRAFT — requiere revisión legal antes de usarse con clientes reales.</strong>
      </p>

      <h2 className="section-title">Español</h2>
      <p>
        Al escribirnos por WhatsApp aceptas que un asistente automático responda tus consultas
        sobre servicios, precios y disponibilidad de Casa Pelícano, y que una persona del
        negocio pueda tomar la conversación cuando el asistente no pueda ayudarte.
      </p>
      <p>
        <strong>Respuestas automáticas.</strong> El asistente responde con base en la
        información aprobada por el negocio. Si no encuentra la respuesta, lo dice y pasa la
        conversación a una persona. Precios y disponibilidad pueden cambiar; confirma los
        datos finales con el negocio antes de contratar.
      </p>
      <p>
        <strong>Tus datos.</strong> Tratamos tu número, tu nombre (si lo compartes) y el
        contenido de tus mensajes solo para responderte y, si lo pides, preparar una
        cotización. Los mensajes se conservan por defecto 90 días y luego se eliminan. El
        detalle completo está en el <Link href="/privacy-policy">aviso de privacidad</Link> y tus
        derechos en <Link href="/data-rights">Tus derechos</Link>.
      </p>
      <p>
        <strong>Uso aceptable.</strong> No envíes datos sensibles (contraseñas, datos
        bancarios, documentos de identidad) por este canal. El negocio puede dejar de
        atender conversaciones que incumplan estas condiciones.
      </p>

      <div lang="en">
        <h2 className="section-title">English</h2>
        <p>
          By messaging us on WhatsApp you agree that an automated assistant answers your
          questions about Casa Pelícano services, prices and availability, and that a person
          from the business may take over the conversation when the assistant cannot help.
        </p>
        <p>
          <strong>Automated replies.</strong> The assistant answers from information approved by
          the business. If it cannot find an answer, it says so and hands the conversation to a
          person. Prices and availability may change; confirm final details with the business
          before booking.
        </p>
        <p>
          <strong>Your data.</strong> We process your number, your name (if you share it) and
          your message content only to reply and, if you ask, to prepare a quote. Messages are
          kept for 90 days by default and then deleted. See the{" "}
          <Link href="/privacy-policy">privacy notice</Link> and <Link href="/data-rights">your rights</Link>.
        </p>
        <p>
          <strong>Acceptable use.</strong> Do not send sensitive data (passwords, bank details,
          ID documents) over this channel. The business may stop serving conversations that
          breach these terms.
        </p>
      </div>
    </article>
  );
}
