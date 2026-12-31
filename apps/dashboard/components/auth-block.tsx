"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Separator } from "@/components/ui/separator";
import { Checkbox } from "@/components/ui/checkbox";

export type AuthMode =
  | "login"
  | "register"
  | "recovery"
  | "reset-password"
  | "verification"
  | "change-password";

export type AuthValues = {
  name: string;
  email: string;
  password: string;
  code?: string;
  currentPassword?: string;
  newPassword?: string;
  confirmPassword?: string;
};

export type AuthErrors = Partial<Record<keyof AuthValues, string>>;

/** Consumer-supplied OAuth provider (brand icon = consumer asset). */
export type AuthProvider = {
  id: string;
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
};

export type AuthSuccess = {
  title: string;
  description?: string;
  action?: React.ReactNode;
};

const DEFAULT_COPY = {
  loginTitle: "Inicia sesión",
  loginDescription: "Introduce tu correo y contraseña para continuar.",
  loginSubmitLabel: "Entrar",
  registerTitle: "Crea tu cuenta",
  registerDescription: "Completa tus datos para comenzar.",
  registerSubmitLabel: "Crear cuenta",
  recoveryTitle: "Recupera tu contraseña",
  recoveryDescription: "Te enviaremos instrucciones a tu correo.",
  recoverySubmitLabel: "Enviar instrucciones",
  resetPasswordTitle: "Restablece tu contraseña",
  resetPasswordDescription: "Elige una contraseña nueva para tu cuenta.",
  resetPasswordSubmitLabel: "Guardar contraseña",
  verificationTitle: "Verifica tu cuenta",
  verificationDescription: "Introduce el código que enviamos a tu correo.",
  verificationSubmitLabel: "Verificar cuenta",
  changePasswordTitle: "Cambia tu contraseña",
  changePasswordDescription: "Actualiza la contraseña de tu cuenta.",
  changePasswordSubmitLabel: "Cambiar contraseña",
  nameLabel: "Nombre",
  emailLabel: "Email",
  passwordLabel: "Contraseña",
  currentPasswordLabel: "Contraseña actual",
  newPasswordLabel: "Nueva contraseña",
  confirmPasswordLabel: "Confirma la contraseña",
  codeLabel: "Código de verificación",
  rememberLabel: "Recordarme",
  forgotPasswordLabel: "¿Olvidaste tu contraseña?",
  resendLabel: "Reenviar código",
  showPasswordLabel: "Mostrar contraseña",
  hidePasswordLabel: "Ocultar contraseña",
  errorTitle: "No pudimos continuar",
  successFallbackDescription: "Operación completada.",
} as const;

export type AuthMessages = Record<keyof typeof DEFAULT_COPY, string>;

export const defaultAuthMessages: AuthMessages = { ...DEFAULT_COPY };

/** @deprecated Usa `messages`; se mantiene como alias legacy. */
export type AuthCopy = Partial<AuthMessages>;

const MODE_COPY_KEYS: Record<
  AuthMode,
  {
    title: keyof typeof DEFAULT_COPY;
    description: keyof typeof DEFAULT_COPY;
    submit: keyof typeof DEFAULT_COPY;
  }
> = {
  login: { title: "loginTitle", description: "loginDescription", submit: "loginSubmitLabel" },
  register: {
    title: "registerTitle",
    description: "registerDescription",
    submit: "registerSubmitLabel",
  },
  recovery: {
    title: "recoveryTitle",
    description: "recoveryDescription",
    submit: "recoverySubmitLabel",
  },
  "reset-password": {
    title: "resetPasswordTitle",
    description: "resetPasswordDescription",
    submit: "resetPasswordSubmitLabel",
  },
  verification: {
    title: "verificationTitle",
    description: "verificationDescription",
    submit: "verificationSubmitLabel",
  },
  "change-password": {
    title: "changePasswordTitle",
    description: "changePasswordDescription",
    submit: "changePasswordSubmitLabel",
  },
};

function resolveCopy(
  copy?: AuthCopy,
  messages?: Partial<AuthMessages>
): Record<keyof typeof DEFAULT_COPY, string> {
  const result: Record<keyof typeof DEFAULT_COPY, string> = { ...defaultAuthMessages };
  if (copy) {
    for (const key of Object.keys(copy) as Array<keyof AuthCopy>) {
      const value = copy[key];
      if (value !== undefined) result[key as keyof typeof DEFAULT_COPY] = value;
    }
  }
  if (messages) {
    for (const key of Object.keys(messages) as Array<keyof AuthMessages>) {
      const value = messages[key];
      if (value !== undefined) result[key as keyof typeof DEFAULT_COPY] = value;
    }
  }
  return result;
}

type PasswordFieldProps = {
  label: string;
  name: string;
  error?: string;
  required?: boolean;
  autoComplete: string;
  defaultValue?: string;
  showLabel: string;
  hideLabel: string;
};

function PasswordField({
  label,
  name,
  error,
  required = false,
  autoComplete,
  defaultValue,
  showLabel,
  hideLabel,
}: PasswordFieldProps) {
  const [visible, setVisible] = React.useState(false);
  return (
    <FormField label={label} error={error} required={required}>
      <InputGroup>
        <InputGroupInput
          name={name}
          type={visible ? "text" : "password"}
          required={required}
          autoComplete={autoComplete}
          defaultValue={defaultValue}
        />
        <InputGroupAddon align="end">
          <InputGroupButton
            aria-label={visible ? hideLabel : showLabel}
            aria-pressed={visible}
            onClick={() => setVisible((current) => !current)}
          >
            {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
    </FormField>
  );
}

type AuthBlockProps = {
  mode?: AuthMode;
  errors?: AuthErrors;
  /**
   * Error a nivel de formulario (servidor, OAuth, rate limit). Los errores por
   * campo van en `errors`; este se anuncia con `role="alert"` una sola vez.
   */
  formError?: string;
  isPending?: boolean;
  isResending?: boolean;
  onSubmit: (values: AuthValues) => void;
  /** Consumer-owned result state (recovery sent, verification success, etc.). */
  success?: AuthSuccess;
  /** Verification only: resend handler; omit it to hide the action. */
  onResend?: () => void;
  /** Legacy single OAuth button; prefer `providers`. */
  onOAuth?: () => void;
  /** OAuth providers rendered side by side (2-up). Only providers with onClick render. */
  providers?: AuthProvider[];
  /** Brand lockup rendered above the card. */
  brand?: React.ReactNode;
  /** Card header alignment (default: left, per archetype render). */
  headerAlign?: "left" | "center";
  /** Login only: "Recordarme" checkbox (controlled). */
  rememberMe?: boolean;
  onRememberMeChange?: (value: boolean) => void;
  /** Login only: forgot-password link (href or handler). */
  forgotPasswordHref?: string;
  onForgotPassword?: () => void;
  /** Register only: consumer-owned terms checkbox/legal slot inside the form. */
  terms?: React.ReactNode;
  /** Slot rendered under the card (e.g. navigation links). */
  footer?: React.ReactNode;
  /** Legal line rendered under the card. */
  legal?: React.ReactNode;
  /** Prefill values for the current mode (consumer-controlled). */
  defaultValues?: Partial<AuthValues>;
  /** Optional copy overrides; defaults are Spanish. */
  copy?: AuthCopy;
  /** Preferred copy catalog; defaults are Spanish. Overrides `copy` if both are passed. */
  messages?: Partial<AuthMessages>;
};

export function AuthBlock({
  mode = "login",
  errors,
  formError,
  isPending = false,
  isResending = false,
  onSubmit,
  success,
  onResend,
  onOAuth,
  providers,
  brand,
  headerAlign = "left",
  rememberMe,
  onRememberMeChange,
  forgotPasswordHref,
  onForgotPassword,
  terms,
  footer,
  legal,
  defaultValues,
  copy,
  messages,
}: AuthBlockProps) {
  const isLogin = mode === "login";
  const isRegister = mode === "register";
  const isRecovery = mode === "recovery";
  const isResetPassword = mode === "reset-password";
  const isVerification = mode === "verification";
  const isChangePassword = mode === "change-password";
  const [internalRemember, setInternalRemember] = React.useState(false);
  const rememberValue = rememberMe ?? internalRemember;
  const rememberId = `auth-remember-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const text = resolveCopy(copy, messages);
  const modeKeys = MODE_COPY_KEYS[mode];
  const title = text[modeKeys.title];
  const description = text[modeKeys.description];
  const submitLabel = text[modeKeys.submit];

  const toggleRemember = (checked: boolean | "indeterminate") => {
    const next = checked === true;
    setInternalRemember(next);
    onRememberMeChange?.(next);
  };

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isPending) return;
    const data = new FormData(event.currentTarget);
    const values: AuthValues = {
      name: String(data.get("name") ?? ""),
      email: String(data.get("email") ?? ""),
      password: String(data.get("password") ?? ""),
    };
    for (const key of ["code", "currentPassword", "newPassword", "confirmPassword"] as const) {
      if (data.has(key)) values[key] = String(data.get(key) ?? "");
    }
    onSubmit(values);
  }

  const activeProviders = (providers ?? []).filter(
    (provider) => typeof provider.onClick === "function"
  );
  const canUseOAuth = isLogin || isRegister;
  const showOAuthArea =
    canUseOAuth && (activeProviders.length > 0 || typeof onOAuth === "function");
  const showForgot = isLogin && (typeof onForgotPassword === "function" || Boolean(forgotPasswordHref));
  const showEmail = !isChangePassword && !isResetPassword;

  return (
    <main className="grid min-h-svh place-items-center bg-muted/40 p-4">
      <div className="grid w-full max-w-sm gap-6">
        {brand ? <div className="flex justify-center">{brand}</div> : null}

        <Card>
          <CardHeader className={headerAlign === "center" ? "text-center" : "text-left"}>
            <CardTitle className="text-xl">{success ? success.title : title}</CardTitle>
            {!success ? <CardDescription>{description}</CardDescription> : null}
          </CardHeader>

          <CardContent>
            {success ? (
              <div role="status" data-slot="auth-success" className="grid gap-4 text-sm">
                <p className="text-muted-foreground">
                  {success.description ?? text.successFallbackDescription}
                </p>
                {success.action ? <div>{success.action}</div> : null}
              </div>
            ) : (
              <form key={mode} onSubmit={submit} className="grid gap-4" data-slot="auth-form">
                {formError ? (
                  <Alert variant="destructive">
                    <AlertTitle>{text.errorTitle}</AlertTitle>
                    <AlertDescription>{formError}</AlertDescription>
                  </Alert>
                ) : null}

                {isRegister && (
                  <FormField label={text.nameLabel} error={errors?.name} required>
                    <Input
                      name="name"
                      required
                      autoComplete="name"
                      defaultValue={defaultValues?.name}
                    />
                  </FormField>
                )}

                {showEmail && (
                  <FormField label={text.emailLabel} error={errors?.email} required>
                    <Input
                      name="email"
                      type="email"
                      required
                      autoComplete="email"
                      defaultValue={defaultValues?.email}
                    />
                  </FormField>
                )}

                {isLogin && (
                  <PasswordField
                    label={text.passwordLabel}
                    name="password"
                    error={errors?.password}
                    required
                    autoComplete="current-password"
                    defaultValue={defaultValues?.password}
                    showLabel={text.showPasswordLabel}
                    hideLabel={text.hidePasswordLabel}
                  />
                )}

                {isRegister && (
                  <PasswordField
                    label={text.passwordLabel}
                    name="password"
                    error={errors?.password}
                    required
                    autoComplete="new-password"
                    defaultValue={defaultValues?.password}
                    showLabel={text.showPasswordLabel}
                    hideLabel={text.hidePasswordLabel}
                  />
                )}

                {isResetPassword && (
                  <>
                    <PasswordField
                      label={text.newPasswordLabel}
                      name="newPassword"
                      error={errors?.newPassword}
                      required
                      autoComplete="new-password"
                      defaultValue={defaultValues?.newPassword}
                      showLabel={text.showPasswordLabel}
                      hideLabel={text.hidePasswordLabel}
                    />
                    <PasswordField
                      label={text.confirmPasswordLabel}
                      name="confirmPassword"
                      error={errors?.confirmPassword}
                      required
                      autoComplete="new-password"
                      defaultValue={defaultValues?.confirmPassword}
                      showLabel={text.showPasswordLabel}
                      hideLabel={text.hidePasswordLabel}
                    />
                  </>
                )}

                {isVerification && (
                  <FormField label={text.codeLabel} error={errors?.code} required>
                    <Input
                      name="code"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      defaultValue={defaultValues?.code}
                    />
                  </FormField>
                )}

                {isChangePassword && (
                  <>
                    <PasswordField
                      label={text.currentPasswordLabel}
                      name="currentPassword"
                      error={errors?.currentPassword}
                      required
                      autoComplete="current-password"
                      defaultValue={defaultValues?.currentPassword}
                      showLabel={text.showPasswordLabel}
                      hideLabel={text.hidePasswordLabel}
                    />
                    <PasswordField
                      label={text.newPasswordLabel}
                      name="newPassword"
                      error={errors?.newPassword}
                      required
                      autoComplete="new-password"
                      defaultValue={defaultValues?.newPassword}
                      showLabel={text.showPasswordLabel}
                      hideLabel={text.hidePasswordLabel}
                    />
                    <PasswordField
                      label={text.confirmPasswordLabel}
                      name="confirmPassword"
                      error={errors?.confirmPassword}
                      required
                      autoComplete="new-password"
                      defaultValue={defaultValues?.confirmPassword}
                      showLabel={text.showPasswordLabel}
                      hideLabel={text.hidePasswordLabel}
                    />
                  </>
                )}

                {isRegister && terms ? (
                  <div data-slot="auth-terms" className="text-sm">
                    {terms}
                  </div>
                ) : null}

                {isLogin ? (
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor={rememberId}
                      className="flex cursor-pointer items-center gap-2 text-sm"
                    >
                      <Checkbox
                        id={rememberId}
                        checked={rememberValue}
                        onCheckedChange={toggleRemember}
                      />
                      {text.rememberLabel}
                    </label>
                    {showForgot ? (
                      onForgotPassword ? (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto p-0 text-xs"
                          onClick={onForgotPassword}
                        >
                          {text.forgotPasswordLabel}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          className="h-auto p-0 text-xs"
                          asChild
                        >
                          <a href={forgotPasswordHref}>{text.forgotPasswordLabel}</a>
                        </Button>
                      )
                    ) : null}
                  </div>
                ) : null}

                <Button type="submit" className="w-full" loading={isPending}>
                  {submitLabel}
                </Button>

                {isVerification && onResend ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full"
                    loading={isResending}
                    onClick={onResend}
                  >
                    {text.resendLabel}
                  </Button>
                ) : null}
              </form>
            )}
          </CardContent>

          {showOAuthArea && !success ? (
            <CardFooter className="flex-col gap-4">
              <div className="flex w-full items-center gap-3 text-xs text-muted-foreground">
                <Separator className="flex-1" />
                o continúa con
                <Separator className="flex-1" />
              </div>

              {activeProviders.length > 0 ? (
                <div className="grid w-full grid-cols-2 gap-3">
                  {activeProviders.map((provider) => (
                    <Button
                      key={provider.id}
                      type="button"
                      variant="outline"
                      onClick={provider.onClick}
                    >
                      {provider.icon}
                      {provider.label}
                    </Button>
                  ))}
                </div>
              ) : (
                <Button variant="outline" className="w-full" onClick={onOAuth}>
                  Continuar con Google
                </Button>
              )}
            </CardFooter>
          ) : null}
        </Card>

        {footer ? (
          <div data-slot="auth-footer" className="text-center text-sm text-muted-foreground">
            {footer}
          </div>
        ) : null}
        {legal ? (
          <div className="text-center text-xs text-muted-foreground">{legal}</div>
        ) : null}
      </div>
    </main>
  );
}

type OnboardingBlockProps = {
  step: number;
  total: number;
  title: string;
  description: string;
  children: React.ReactNode;
  onBack: () => void;
  onNext: () => void;
  isPending?: boolean;
};

export function OnboardingBlock({
  step,
  total,
  title,
  description,
  children,
  onBack,
  onNext,
  isPending = false,
}: OnboardingBlockProps) {
  if (total < 1) {
    throw new Error("OnboardingBlock requiere total >= 1");
  }

  const isLastStep = step === total;
  const progress = Math.min(100, (step / total) * 100);

  return (
    <main className="grid min-h-svh place-items-center bg-muted/40 p-4">
      <div className="grid w-full max-w-sm gap-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Paso {step} de {total}</span>
              <span>{Math.round(progress)}%</span>
            </div>

            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>

            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={step}
              className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
            >
              <div className="h-full bg-primary transition-all" style={{ width: `${progress}%` }} />
            </div>
          </CardHeader>

          <CardContent>{children}</CardContent>

          <CardFooter className="flex justify-between">
            <Button variant="ghost" disabled={step === 1} onClick={onBack}>
              Atrás
            </Button>
            <Button loading={isPending} onClick={onNext}>
              {isLastStep ? "Finalizar" : "Continuar"}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
