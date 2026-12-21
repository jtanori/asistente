"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Item = {
  id: string;
  category: string;
  language: string;
  question: string;
  answer: string;
};

export default function KnowledgeForm({
  categories,
  item,
}: {
  categories: string[];
  item: Item | null;
}) {
  const router = useRouter();
  const [category, setCategory] = useState(item?.category ?? "");
  const [language, setLanguage] = useState(item?.language ?? "es");
  const [question, setQuestion] = useState(item?.question ?? "");
  const [answer, setAnswer] = useState(item?.answer ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!question.trim() || !answer.trim() || !category.trim()) {
      setError("Pregunta: completa categoría, pregunta y respuesta.");
      return;
    }

    setPending(true);
    setError(null);
    const payload = {
      category: category.trim(),
      language,
      question: question.trim(),
      answer: answer.trim(),
    };

    try {
      const response = await fetch(item ? `/api/knowledge/${item.id}` : "/api/knowledge", {
        method: item ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data.error ?? "No se pudo guardar la pregunta.");
        setPending(false);
        return;
      }
      router.push("/preguntas");
      router.refresh();
    } catch {
      setError("No se pudo guardar la pregunta.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack-16">
      {error ? (
        <div className="error-box" role="alert">
          {error}
        </div>
      ) : null}

      <div className="field-row">
        <div>
          <label className="field-label" htmlFor="categoria">
            Categoría
          </label>
          <input
            id="categoria"
            className="input"
            list="categorias"
            value={category}
            placeholder="Precios"
            onChange={(event) => setCategory(event.target.value)}
          />
          <datalist id="categorias">
            {categories.map((value) => (
              <option key={value} value={value} />
            ))}
          </datalist>
        </div>

        <div>
          <label className="field-label" htmlFor="idioma">
            Idioma
          </label>
          <select
            id="idioma"
            className="select"
            value={language}
            onChange={(event) => setLanguage(event.target.value)}
          >
            <option value="es">Español</option>
            <option value="en">Inglés</option>
          </select>
        </div>
      </div>

      <div>
        <label className="field-label" htmlFor="pregunta">
          Pregunta
        </label>
        <input
          id="pregunta"
          className="input"
          value={question}
          placeholder="¿Cuánto cuesta la casa por noche?"
          onChange={(event) => setQuestion(event.target.value)}
        />
      </div>

      <div>
        <label className="field-label" htmlFor="respuesta">
          Respuesta
        </label>
        <textarea
          id="respuesta"
          className="textarea"
          value={answer}
          placeholder="La casa cuesta 2,100 pesos por noche con limpieza incluida."
          onChange={(event) => setAnswer(event.target.value)}
        />
      </div>

      <div className="row">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Cargando…" : "Guardar"}
        </button>
        {item ? (
          <Link href="/preguntas" className="btn-text">
            Cancelar
          </Link>
        ) : null}
      </div>
    </form>
  );
}
