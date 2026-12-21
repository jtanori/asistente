import { and, asc, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import FilterSelect from "@/components/filter-select";
import KnowledgeActions from "@/components/knowledge-actions";
import KnowledgeForm from "@/components/knowledge-form";
import { db } from "@/db";
import { knowledge } from "@/db/schema";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const OPTIONS = [
  { value: "activas", label: "Activas" },
  { value: "archivadas", label: "Archivadas" },
];

export default async function PreguntasPage({
  searchParams,
}: {
  searchParams: Promise<{ estado?: string; editar?: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  const tenantId = user.tenantId;

  const { estado, editar } = await searchParams;
  const filter = estado === "archivadas" ? "archivadas" : "activas";

  const rows = await db
    .select()
    .from(knowledge)
    .where(
      and(eq(knowledge.tenantId, tenantId), eq(knowledge.archived, filter === "archivadas")),
    )
    .orderBy(asc(knowledge.category), asc(knowledge.question));

  const allRows = await db
    .select({ category: knowledge.category })
    .from(knowledge)
    .where(eq(knowledge.tenantId, tenantId));

  const editingRows = editar
    ? await db
        .select()
        .from(knowledge)
        .where(and(eq(knowledge.tenantId, tenantId), eq(knowledge.id, editar)))
        .limit(1)
    : [];
  const editing = editingRows[0] ?? null;
  const categories = [...new Set(allRows.map((row) => row.category))].sort();

  return (
    <>
      <div className="row-between">
        <h1 className="page-title">Preguntas frecuentes</h1>
        <FilterSelect param="estado" label="Mostrar" value={filter} options={OPTIONS} />
      </div>

      <section className="section">
        <h2 className="section-title">{editing ? "Editar pregunta" : "Nueva pregunta"}</h2>
        <KnowledgeForm
          categories={categories}
          item={
            editing
              ? {
                  id: editing.id,
                  category: editing.category,
                  language: editing.language,
                  question: editing.question,
                  answer: editing.answer,
                }
              : null
          }
        />
      </section>

      <hr className="hairline" />

      <section className="section">
        <h2 className="section-title">Preguntas guardadas</h2>

        {rows.length === 0 ? (
          <p className="empty">
            {filter === "activas"
              ? "Aún no hay preguntas guardadas. Agrega la primera arriba."
              : "No hay preguntas archivadas."}
          </p>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Categoría</th>
                  <th>Idioma</th>
                  <th>Pregunta</th>
                  <th>Respuesta</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.category}</td>
                    <td className="muted">{row.language === "en" ? "Inglés" : "Español"}</td>
                    <td>{row.question}</td>
                    <td className="muted">{row.answer}</td>
                    <td>
                      <KnowledgeActions id={row.id} archived={row.archived} filter={filter} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
