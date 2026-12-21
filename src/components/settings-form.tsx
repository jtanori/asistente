"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { fmtDateTime } from "@/lib/format";

const CHECKBOXES: Array<{ key: string; label: string }> = [
  { key: "responder", label: "Responder preguntas frecuentes" },
  { key: "fechas", label: "Ofrecer fechas disponibles" },
  { key: "contacto", label: "Pedir datos de contacto antes de cotizar" },
  { key: "cliente", label: "Crear un cliente cuando pidan cotización" },
  { key: "transferir", label: "Transferir a una persona si no hay respuesta" },
  { key: "confirmacion", label: "Enviar confirmación cuando se reserve" },
];

function readChecklist(draft: Record<string, unknown>): Record<string, boolean> {
  const source = (draft.checklist ?? {}) as Record<string, unknown>;
  const result: Record<string, boolean> = {};
  for (const item of CHECKBOXES) {
    result[item.key] = typeof source[item.key] === "boolean" ? (source[item.key] as boolean) : false;
  }
  return result;
}

function readConfigText(draft: Record<string, unknown>): string {
  const config = (draft.config ?? {}) as Record<string, unknown>;
  return JSON.stringify(config, null, 2);
}

export default function SettingsForm({
  draft,
  draftSavedAt,
  publishedAt,
}: {
  draft: Record<string, unknown>;
  draftSavedAt: string | null;
  publishedAt: string | null;
}) {
  const router = useRouter();
  const [checklist, setChecklist] = useState<Record<string, boolean>>(() => readChecklist(draft));
  const [text, setText] = useState<string>(() => readConfigText(draft));
  const [errors, setErrors] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState<"draft" | "publish" | null>(null);

  async function save(publish: boolean) {
    setPending(publish ? "publish" : "draft");
    setErrors([]);
    setNotice(null);
    try {
      const response = await fetch("/api/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ checklist, text, publish }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setErrors(Array.isArray(data.errors) ? data.errors : ["config: no se pudo guardar."]);
        setPending(null);
        return;
      }
      setNotice(publish ? "Publicado" : "Borrador guardado");
      router.refresh();
    } catch {
      setErrors(["config: no se pudo conectar con el servidor."]);
    } finally {
      setPending(null);
    }
  }

  return (
    <div>
      <section className="section">
        <h2 className="section-title">Respuestas automáticas</h2>
        <div className="checkbox-list">
          {CHECKBOXES.map((item) => (
            <label className="checkbox-item" key={item.key}>
              <input
                type="checkbox"
                checked={checklist[item.key]}
                onChange={(event) =>
                  setChecklist((current) => ({ ...current, [item.key]: event.target.checked }))
                }
              />
              {item.label}
            </label>
          ))}
        </div>
      </section>

      <hr className="hairline" />

      <section className="section">
        <h2 className="section-title">Horario y servicios</h2>

        <p className="meta" style={{ marginTop: 0 }}>
          Borrador: {draftSavedAt ? fmtDateTime(draftSavedAt) : "sin guardar"} · Publicado:{" "}
          {publishedAt ? fmtDateTime(publishedAt) : "sin publicar"}
        </p>

        <div className="field">
          <label className="field-label" htmlFor="config-json">
            Configuración
          </label>
          <textarea
            id="config-json"
            className="textarea"
            style={{
              minHeight: 240,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
              fontSize: 16,
            }}
            value={text}
            spellCheck={false}
            onChange={(event) => setText(event.target.value)}
          />
        </div>

        {errors.length > 0 ? (
          <div className="error-box" role="alert">
            <ul>
              {errors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {notice ? (
          <p className="meta ok-text" style={{ marginTop: 12 }}>
            {notice}
          </p>
        ) : null}

        <div className="row mt-16">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={pending !== null}
            onClick={() => save(false)}
          >
            {pending === "draft" ? "Cargando…" : "Guardar borrador"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending !== null}
            onClick={() => save(true)}
          >
            {pending === "publish" ? "Cargando…" : "Publicar"}
          </button>
        </div>
      </section>
    </div>
  );
}
