"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useRef, useState } from "react";
import { AuthShell, PasswordField } from "@/components/auth-shell";
import { useI18n } from "@/components/i18n-provider";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { LoadingState } from "@/components/ui";
import { resolvePostLoginDestination } from "@/lib/auth-redirect";
import { hardNavigate } from "@/lib/navigation";

interface ChangePasswordErrors {
  email?: string;
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
}

/**
 * Forced first-login password change (B5). After a successful change the page
 * re-authenticates with the new credentials so the fresh cookie no longer
 * carries the `mustChangePassword` claim.
 *
 * The email arrives from the login screen as a query parameter and is read
 * during render (useSearchParams inside Suspense — no effect, no extra state).
 */
function ChangePasswordForm() {
  const { t } = useI18n();
  const searchParams = useSearchParams();
  const nextDestination = resolvePostLoginDestination(searchParams.get("next"));
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errors, setErrors] = useState<ChangePasswordErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending) return;
    setError(null);
    setErrors({});

    if (!email.trim()) {
      setErrors({ email: t("changePassword.error.emailRequired") });
      requestAnimationFrame(() => emailRef.current?.focus());
      return;
    }
    if (newPassword.length < 10) {
      setErrors({ newPassword: t("changePassword.error.minLength") });
      requestAnimationFrame(() => newPasswordRef.current?.focus());
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrors({ confirmPassword: t("changePassword.error.mismatch") });
      requestAnimationFrame(() => confirmPasswordRef.current?.focus());
      return;
    }

    setPending(true);

    try {
      const changed = await fetch("/api/backend/auth/change-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, currentPassword, newPassword }),
      });

      if (!changed.ok) {
        const body = await changed.json().catch(() => null);
        if (changed.status === 422 && Array.isArray(body?.issues)) {
          setError(body.issues.map((issue: { message: string }) => issue.message).join(". "));
        } else {
          setError(t("changePassword.error.currentMismatch"));
        }
        setPending(false);
        return;
      }

      const session = await fetch("/api/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password: newPassword }),
      });

      if (!session.ok) {
        setError(t("changePassword.error.session"));
        setPending(false);
        return;
      }

      // Hard navigation: the new session cookie was set by a Route Handler,
      // which does not invalidate the App Router cache (see lib/navigation.ts).
      hardNavigate(nextDestination);
    } catch {
      setError(t("changePassword.error.connect"));
      setPending(false);
    }
  }

  return (
    <AuthShell title={t("changePassword.title")} description={t("changePassword.meta")}>
      <form onSubmit={submit} className="grid gap-4" data-slot="auth-form">
        {error ? (
          <Alert variant="destructive">
            <AlertTitle>{t("auth.errorTitle")}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        ) : null}

        <FormField label={t("changePassword.email")} error={errors.email} required>
          <Input
            ref={emailRef}
            name="email"
            type="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            placeholder={t("changePassword.emailPlaceholder")}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
        </FormField>

        <PasswordField
          label={t("changePassword.current")}
          name="currentPassword"
          autoComplete="current-password"
          maxLength={256}
          placeholder={t("changePassword.currentPlaceholder")}
          value={currentPassword}
          onChange={setCurrentPassword}
          error={errors.currentPassword}
          required
          showLabel={t("auth.showPassword")}
          hideLabel={t("auth.hidePassword")}
        />

        <PasswordField
          label={t("changePassword.new")}
          name="newPassword"
          inputRef={newPasswordRef}
          autoComplete="new-password"
          maxLength={256}
          placeholder={t("changePassword.newPlaceholder")}
          value={newPassword}
          onChange={setNewPassword}
          error={errors.newPassword}
          required
          showLabel={t("auth.showPassword")}
          hideLabel={t("auth.hidePassword")}
        />

        <PasswordField
          label={t("changePassword.confirm")}
          name="confirmPassword"
          inputRef={confirmPasswordRef}
          autoComplete="new-password"
          maxLength={256}
          placeholder={t("changePassword.confirmPlaceholder")}
          value={confirmPassword}
          onChange={setConfirmPassword}
          error={errors.confirmPassword}
          required
          showLabel={t("auth.showPassword")}
          hideLabel={t("auth.hidePassword")}
        />

        <Button type="submit" className="w-full" loading={pending}>
          {t("changePassword.submit")}
        </Button>
      </form>
    </AuthShell>
  );
}

export default function CambiarPasswordPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <ChangePasswordForm />
    </Suspense>
  );
}
