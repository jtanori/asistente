"use client";

import Link from "next/link";
import { useState } from "react";
import { useI18n } from "@/components/i18n-provider";
import { hardNavigate } from "@/lib/navigation";

export default function LoginPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState("owner@demo.local");
  const [password, setPassword] = useState("demo1234!");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null;
        if (response.status === 429) {
          setError(t("login.error.rateLimit"));
        } else if (response.status >= 500 || body?.error === "upstream_unavailable") {
          setError(t("login.error.connect"));
        } else {
          setError(t("login.error.credentials"));
        }
        setPending(false);
        return;
      }

      const data = (await response.json().catch(() => null)) as {
        mustChangePassword?: boolean;
      } | null;

      // The API blocks every /api call until the password changes, so go
      // there directly instead of loading the Panel and bouncing off a 403.
      // Hard navigation: the cookie was set by a Route Handler, which does not
      // invalidate the App Router cache (see lib/navigation.ts).
      if (data?.mustChangePassword) {
        hardNavigate(`/cambiar-password?email=${encodeURIComponent(email)}`);
        return;
      }

      hardNavigate("/");
    } catch {
      setError(t("login.error.connect"));
      setPending(false);
    }
  }

  return (
    <main className="login-screen">
      <div className="login-card">
        <h1 className="section-title">{t("login.title")}</h1>

        <form onSubmit={submit} className="stack">
          {error ? (
            <p className="error-box" role="alert">
              {error}
            </p>
          ) : null}

          <div className="field">
            <label className="label" htmlFor="email">
              {t("login.email")}
            </label>
            <input
              id="email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="password">
              {t("login.password")}
            </label>
            <input
              id="password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? t("login.loading") : t("login.submit")}
          </button>
        </form>

        <p className="login-legal">
          <Link href="/privacy-policy">{t("link.privacy")}</Link>
          <span aria-hidden="true"> · </span>
          <Link href="/terms">{t("link.terms")}</Link>
          <span aria-hidden="true"> · </span>
          <Link href="/data-rights">{t("link.dataRights")}</Link>
        </p>
      </div>
    </main>
  );
}
