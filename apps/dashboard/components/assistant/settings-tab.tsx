"use client";

import { GuardedLink as Link } from "@/components/guarded-link";
import { useCallback, useEffect, useState } from "react";
import { api, issuesFromBody, messageFromBody } from "@/lib/api";
import { useAppShell } from "@/components/app-shell-provider";
import type { ApiIssue, SettingsResponse } from "@/lib/types";

interface SettingsConfig {
  schemaVersion?: number;
  business?: Record<string, unknown>;
  assistant?: Record<string, unknown>;
  modules?: Record<string, unknown>;
  lead?: Record<string, unknown>;
  handoff?: Record<string, unknown>;
  notifications?: Record<string, unknown>;
}

const CHECKBOXES: Array<{ path: string[]; label: string }> = [
  { path: ["assistant", "enabled"], label: "El asistente responde mensajes" },
  { path: ["assistant", "autoReplyEnabled"], label: "Respuestas automáticas activadas" },
  { path: ["modules", "leadCapture"], label: "Captura clientes cuando pidan cotización" },
  { path: ["modules", "humanHandoff"], label: "Traspaso a una persona" },
  { path: ["modules", "vacationRental"], label: "Módulo de renta vacacional" },
];

function readFlag(config: SettingsConfig | null, path: string[]): boolean {
  let node: unknown = config;
  for (const key of path) {
    if (typeof node !== "object" || node === null) return false;
    node = (node as Record<string, unknown>)[key];
  }
  return node === true;
}

function writeFlag(config: SettingsConfig, path: string[], value: boolean): SettingsConfig {
  const clone: SettingsConfig = structuredClone(config);
  let node: Record<string, unknown> = clone as Record<string, unknown>;

  for (let i = 0; i < path.length - 1; i += 1) {
    const key = path[i] as string;
    const child = node[key];
    if (typeof child !== "object" || child === null) node[key] = {};
    node = node[key] as Record<string, unknown>;
  }

  node[path[path.length - 1] as string] = value;
  return clone;
}

export function SettingsTab() {
  const { user } = useAppShell();
  const [config, setConfig] = useState<SettingsConfig | null>(null);
  const [text, setText] = useState("");
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [pending, setPending] = useState<"draft" | "publish" | null>(null);

  const load = useCallback(() => {
    api<SettingsResponse>("settings")
      .then((data) => {
        const initial = (data.draft ?? data.published ?? {}) as SettingsConfig;
        setConfig(initial);
        setText(JSON.stringify(initial, null, 2));
        setError(null);
      })
      .catch((cause: unknown) =>
        setError(messageFromBody(cause, "No se pudo cargar la configuración.")),
      )
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function retry() {
    setLoading(true);
    setError(null);
    load();
  }

  function toggle(path: string[], value: boolean) {
    if (!config) return;
    const next = writeFlag(config, path, value);
    setConfig(next);
    setText(JSON.stringify(next, null, 2));
    setNotice(null);
    setIssues([]);
  }

  async function save(publish: boolean) {
    let parsed: SettingsConfig;
    try {
      parsed = JSON.parse(text) as SettingsConfig;
    } catch {
      setIssues([{ path: "config", message: "el JSON no es válido" }]);
      return;
    }

    setPending(publish ? "publish" : "draft");
    setIssues([]);
    setNotice(null);
    setError(null);

    try {
      await api(publish ? "settings/publish" : "settings/draft", {
        method: publish ? "POST" : "PUT",
        body: { config: parsed },
      });
      setConfig(parsed);
      setNotice(publish ? "Configuración publicada" : "Borrador guardado");
    } catch (cause) {
      const found = issuesFromBody(cause);
      if (found.length > 0) {
        setIssues(found);
      } else {
        setError(messageFromBody(cause, "No se pudo guardar."));
      }
    } finally {
      setPending(null);
    }
  }

  if (error && !config) {
    return (
      <div className="stack">
        <div className="error-box" role="alert">
          <p className="flush">{error}</p>
          <button type="button" className="btn btn-secondary mt-8" onClick={retry}>
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  if (!config) {
    return <p className="loading">{loading ? "Cargando configuración…" : "Sin configuración."}</p>;
  }

  return (
    <div className="stack">
      <div className="row-between">
        <p className="muted flush">
          Ajusta cómo responde tu asistente. Guarda un borrador o publica los cambios.
        </p>
        {user?.platformRole ? (
          <Link className="btn btn-secondary" href="/settings/legal">
            Contenido legal
          </Link>
        ) : null}
      </div>

      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}

      <section className="stack">
        <h2 className="section-title flush">Respuestas automáticas</h2>
        <div className="checkbox-list">
          {CHECKBOXES.map((item) => (
            <label className="checkbox-item" key={item.path.join(".")}>
              <input
                type="checkbox"
                checked={readFlag(config, item.path)}
                onChange={(event) => toggle(item.path, event.target.checked)}
              />
              {item.label}
            </label>
          ))}
        </div>
      </section>

      <hr className="hairline flush" />

      <section className="stack">
        <h2 className="section-title flush">Horario y servicios</h2>

        <div className="field">
          <label className="label" htmlFor="config-json">
            Configuración
          </label>
          <textarea
            id="config-json"
            className="textarea config-textarea"
            value={text}
            spellCheck={false}
            onChange={(event) => {
              setText(event.target.value);
              setNotice(null);
            }}
          />
        </div>

        {issues.length > 0 ? (
          <div className="error-box" role="alert">
            <ul>
              {issues.map((issue) => (
                <li key={`${issue.path}:${issue.message}`}>
                  {issue.path}: {issue.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {notice ? (
          <p className="notice flush" role="status">
            {notice}
          </p>
        ) : null}

        <div className="row">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={pending !== null}
            onClick={() => save(false)}
          >
            {pending === "draft" ? "Guardando…" : "Guardar borrador"}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending !== null}
            onClick={() => save(true)}
          >
            {pending === "publish" ? "Publicando…" : "Publicar"}
          </button>
        </div>
      </section>
    </div>
  );
}
