import { redirect } from "next/navigation";
import LoginForm from "./form";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/panel");

  return (
    <main className="login-screen">
      <div className="login-card">
        <h1 className="section-title">Iniciar sesión</h1>
        <LoginForm />
        <p className="meta mt-16" style={{ marginBottom: 0 }}>
          Datos de prueba: gerente · playa1234
        </p>
      </div>
    </main>
  );
}
