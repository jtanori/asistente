"use client";

import { useState } from "react";
import { AuthShell, PasswordField } from "@/components/auth-shell";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  buildChangePasswordPath,
  resolvePostLoginDestination,
} from "@/lib/auth-redirect";
import { hardNavigate } from "@/lib/navigation";

export default function LoginPage() {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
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

      const nextDestination = resolvePostLoginDestination(
        new URLSearchParams(window.location.search).get("next"),
      );

      // The API blocks every /api call until the password changes, so go
      // there directly instead of loading the Panel and bouncing off a 403.
      // Hard navigation: the cookie was set by a Route Handler, which does not
      // invalidate the App Router cache (see lib/navigation.ts).
      if (data?.mustChangePassword) {
        hardNavigate(buildChangePasswordPath(email, nextDestination));
        return;
      }

      hardNavigate(nextDestination);
    } catch {
      setError(t("login.error.connect"));
      setPending(false);
    }
  }

  return (
    <AuthShell
      title={t("login.title")}
      description={t("login.description")}
      footer={
        <nav aria-label={t("legal.nav.label")} className="flex flex-wrap items-center justify-center gap-2">
          {/* Full document navigation keeps the route-scoped auth stylesheet from
              persisting on the legacy legal pages. */}
          <a href="/privacy-policy" referrerPolicy="no-referrer" className="text-muted-foreground hover:text-foreground hover:underline">
            {t("link.privacy")}
          </a>
          <span aria-hidden="true">·</span>
          <a href="/terms" referrerPolicy="no-referrer" className="text-muted-foreground hover:text-foreground hover:underline">
            {t("link.terms")}
          </a>
          <span aria-hidden="true">·</span>
          <a href="/data-rights" referrerPolicy="no-referrer" className="text-muted-foreground hover:text-foreground hover:underline">
            {t("link.dataRights")}
          </a>
        </nav>
      }
    >
      <form onSubmit={submit} className="grid gap-4" data-slot="auth-form">
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>{t("auth.errorTitle")}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <FormField label={t("login.email")} required>
          <Input
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            placeholder={t("login.emailPlaceholder")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </FormField>

        <PasswordField
          label={t("login.password")}
          name="password"
          autoComplete="current-password"
          maxLength={256}
          placeholder={t("login.passwordPlaceholder")}
          value={password}
          onChange={setPassword}
          required
          showLabel={t("auth.showPassword")}
          hideLabel={t("auth.hidePassword")}
        />

        <Button type="submit" className="w-full" loading={pending}>
          {t("login.submit")}
        </Button>
      </form>
    </AuthShell>
  );
}
