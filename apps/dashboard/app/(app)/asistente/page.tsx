import Link from "next/link";

export default function AssistantPlaceholderPage() {
  return (
    <div className="stack">
      <h1 className="page-title">Asistente</h1>
      <p className="muted">
        Muy pronto podrás revisar el resumen, el conocimiento y la configuración de tu
        asistente desde aquí.
      </p>
      <p>
        <Link href="/">Volver a la Bandeja</Link>
      </p>
    </div>
  );
}
