import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Aviso de privacidad — Asistente Casa Pelícano",
  description:
    "Qué datos personales trata el Asistente Bilingüe de Casa Pelícano, para qué, dónde se guardan y con quién se comparten.",
};

/**
 * Fuente: docs/security/privacy-notice.md y docs/security/privacy.md.
 * Ambos documentos están marcados DRAFT (requieren revisión legal antes de
 * usarse con clientes reales); esta página los publica tal cual, sin
 * cambiar su contenido.
 */
export default function PrivacyPolicyPage() {
  return (
    <article className="stack">
      <h1 className="page-title">Aviso de privacidad</h1>
      <p className="muted">
        <strong>DRAFT — requiere revisión legal antes de usarse con clientes reales.</strong>
      </p>

      <h2 className="section-title">Español</h2>
      <p>
        Cuando nos escribes por WhatsApp tratamos los siguientes datos personales: tu número
        de teléfono, tu nombre (si lo compartes) y el contenido de tus mensajes.
      </p>
      <p>
        <strong>Para qué:</strong> responder tus consultas sobre servicios, precios y
        disponibilidad, y preparar una cotización si la pides.
      </p>
      <p>
        <strong>Dónde se guardan:</strong> en la base de datos del negocio (PostgreSQL), con
        acceso limitado a las personas que operan el negocio.
      </p>
      <p>
        <strong>Cuánto tiempo:</strong> los mensajes se conservan durante el periodo indicado
        en la configuración del negocio (por defecto 90 días) y luego se eliminan
        automáticamente. Puedes pedir la eliminación total de tus datos y recibir una copia
        escribiendo al negocio.
      </p>
      <p>
        <strong>Con quién se comparte:</strong> únicamente con el proveedor de mensajería
        (WhatsApp) y con el proveedor que genera las respuestas. No se comparten con terceros
        con fines publicitarios.
      </p>
      <p>
        <strong>Tus derechos:</strong> acceso, rectificación, cancelación y oposición
        (LFPDPPP). Solicítalos al negocio a este mismo número. Más detalle en{" "}
        <Link href="/data-rights">Tus derechos</Link>.
      </p>

      <div lang="en">
        <h2 className="section-title">English</h2>
        <p>
          When you message us on WhatsApp we process: your phone number, your name (if you
          share it) and the content of your messages.
        </p>
        <p>
          <strong>Why:</strong> to answer your questions about services, prices and
          availability, and to prepare a quote if you ask for one.
        </p>
        <p>
          <strong>Where:</strong> in the business database (PostgreSQL), with access limited to
          the people who operate the business.
        </p>
        <p>
          <strong>How long:</strong> messages are kept for the period set in the business
          configuration (90 days by default) and then deleted automatically. You can ask for
          full deletion of your data and a copy by writing to the business.
        </p>
        <p>
          <strong>Who it is shared with:</strong> only the messaging provider (WhatsApp) and the
          provider that generates replies. Never shared with third parties for advertising.
        </p>
        <p>
          <strong>Your rights:</strong> access, rectification, cancellation and objection
          (LFPDPPP). Request them from the business at this same number. See{" "}
          <Link href="/data-rights">Your rights</Link>.
        </p>
      </div>
    </article>
  );
}
