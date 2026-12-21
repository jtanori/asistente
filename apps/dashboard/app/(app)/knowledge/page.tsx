"use client";

import { useCallback, useEffect, useState } from "react";
import { api, messageFromBody } from "@/lib/api";
import type { ApiIssue, KnowledgeItem } from "@/lib/types";

interface FormState {
  id: string | null;
  category: string;
  locale: string;
  question: string;
  answer: string;
}

const EMPTY_FORM: FormState = {
  id: null,
  category: "",
  locale: "es",
  question: "",
  answer: "",
};

export default function KnowledgePage() {
  const [items, setItems] = useState<KnowledgeItem[] | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [issues, setIssues] = useState<ApiIssue[]>([]);
  const [pending, setPending] = useState(false);

  const load = useCallback(() => {
    api<{ items: KnowledgeItem[] }>("knowledge")
      .then((data) => {
        setItems(data.items);
        setError(null);
      })
      .catch((cause: unknown) =>
        setError(messageFromBody(cause, "No se pudieron cargar las preguntas.")),
      );
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setIssues([]);
    setError(null);

    const payload = {
      locale: form.locale,
      category: form.category.trim(),
      question: form.question.trim(),
      answer: form.answer.trim(),
    };

    try {
      if (form.id) {
        await api(`knowledge/${form.id}`, { method: "PATCH", body: payload });
      } else {
        await api("knowledge", { method: "POST", body: payload });
      }
      setForm(EMPTY_FORM);
      load();
    } catch (cause) {
      const body = (cause as { body?: { issues?: ApiIssue[] } }).body;
      if (body?.issues?.length) {
        setIssues(body.issues);
      } else {
        setError(messageFromBody(cause, "No se pudo guardar la pregunta."));
      }
    } finally {
      setPending(false);
    }
  }

  async function archive(item: KnowledgeItem) {
    setError(null);
    try {
      await api(`knowledge/${item.id}`, { method: "DELETE" });
      if (form.id === item.id) setForm(EMPTY_FORM);
      load();
    } catch (cause) {
      setError(messageFromBody(cause, "No se pudo archivar la pregunta."));
    }
  }

  function edit(item: KnowledgeItem) {
    setIssues([]);
    setError(null);
    setForm({
      id: item.id,
      category: item.category,
      locale: item.locale,
      question: item.question,
      answer: item.answer,
    });
    window.scrollTo({ top: 0 });
  }

  if (!items && !error) {
    return <p className="loading">Cargando…</p>;
  }

  return (
    <div className="stack">
      <h1 className="page-title">Conocimiento</h1>

      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}

      <section className="stack">
        <h2 className="section-title">{form.id ? "Editar pregunta" : "Nueva pregunta"}</h2>

        <form onSubmit={submit} className="stack">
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

          <div className="field-row">
            <div>
              <label className="label" htmlFor="categoria">
                Categoría
              </label>
              <input
                id="categoria"
                className="input"
                value={form.category}
                placeholder="Servicios"
                onChange={(event) => setForm({ ...form, category: event.target.value })}
              />
            </div>
            <div>
              <label className="label" htmlFor="idioma">
                Idioma
              </label>
              <select
                id="idioma"
                className="select"
                value={form.locale}
                onChange={(event) => setForm({ ...form, locale: event.target.value })}
              >
                <option value="es">Español</option>
                <option value="en">Inglés</option>
              </select>
            </div>
          </div>

          <div className="field">
            <label className="label" htmlFor="pregunta">
              Pregunta
            </label>
            <input
              id="pregunta"
              className="input"
              value={form.question}
              placeholder="¿Tienen kayaks?"
              onChange={(event) => setForm({ ...form, question: event.target.value })}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="respuesta">
              Respuesta aprobada
            </label>
            <textarea
              id="respuesta"
              className="textarea"
              value={form.answer}
              placeholder="Sí, dos kayaks están incluidos."
              onChange={(event) => setForm({ ...form, answer: event.target.value })}
            />
          </div>

          <div className="row">
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Cargando…" : "Guardar"}
            </button>
            {form.id ? (
              <button
                type="button"
                className="btn-link"
                onClick={() => setForm(EMPTY_FORM)}
              >
                Cancelar
              </button>
            ) : null}
          </div>
        </form>

        <p className="meta flush">
          El asistente solo responde con esta información aprobada.
        </p>
      </section>

      <hr className="hairline flush" />

      <section className="stack">
        <h2 className="section-title">Preguntas guardadas</h2>

        {items && items.length === 0 ? (
          <p className="empty">Aún no hay preguntas guardadas. Agrega la primera arriba.</p>
        ) : items ? (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Categoría</th>
                  <th scope="col">Idioma</th>
                  <th scope="col">Pregunta</th>
                  <th scope="col">Respuesta</th>
                  <th scope="col">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id}>
                    <td>{item.category}</td>
                    <td className="muted">{item.locale === "en" ? "Inglés" : "Español"}</td>
                    <td>{item.question}</td>
                    <td className="muted">{item.answer}</td>
                    <td>
                      <span className="row row-tight">
                        <button type="button" className="btn-link" onClick={() => edit(item)}>
                          Editar
                        </button>
                        <button type="button" className="btn-link" onClick={() => archive(item)}>
                          Archivar
                        </button>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
