"use client";

import * as React from "react";

import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/form-field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

export type PublicPageNavItem = {
  id: string;
  label: string;
  href: string;
};

export type PublicPageSection = {
  id?: string;
  title: string;
  content: React.ReactNode;
};

export type PublicPageMeta = {
  updatedAt?: string;
  effectiveDate?: string;
  version?: string;
};

export type PublicPagesMessages = {
  navLabel: string;
  metaUpdatedPrefix: string;
  metaEffectivePrefix: string;
  metaVersionPrefix: string;
  contactNameLabel: string;
  contactEmailLabel: string;
  contactMessageLabel: string;
  contactSubmitLabel: string;
  unsubscribeEmailLabel: string;
  unsubscribeSubmitLabel: string;
  unsubscribeConfirmLabel: string;
  unsubscribeConfirmPrompt: string;
  unsubscribeInvalidMessage: string;
  unsubscribeExpiredMessage: string;
  unsubscribeSuccessMessage: string;
  unsubscribeErrorMessage: string;
};

export const defaultPublicPagesMessages: PublicPagesMessages = {
  navLabel: "Páginas públicas",
  metaUpdatedPrefix: "Actualizado:",
  metaEffectivePrefix: "Vigente:",
  metaVersionPrefix: "Versión:",
  contactNameLabel: "Nombre",
  contactEmailLabel: "Correo electrónico",
  contactMessageLabel: "Mensaje",
  contactSubmitLabel: "Enviar mensaje",
  unsubscribeEmailLabel: "Correo electrónico",
  unsubscribeSubmitLabel: "Solicitar baja",
  unsubscribeConfirmLabel: "Confirmar baja",
  unsubscribeConfirmPrompt: "Confirma que quieres dejar de recibir estos correos.",
  unsubscribeInvalidMessage: "El enlace de baja no es válido.",
  unsubscribeExpiredMessage: "El enlace de baja expiró. Solicita uno nuevo.",
  unsubscribeSuccessMessage: "Tu baja se procesó correctamente.",
  unsubscribeErrorMessage: "No se pudo procesar la solicitud. Inténtalo de nuevo.",
};

function resolvePublicPagesMessages(messages?: Partial<PublicPagesMessages>): PublicPagesMessages {
  return { ...defaultPublicPagesMessages, ...messages };
}

export type PublicPageLayoutProps = {
  brand?: React.ReactNode;
  nav?: PublicPageNavItem[];
  /** `aria-label` del `<nav>` público; default `"Páginas públicas"`. */
  navLabel?: string;
  /** Enlaces router-neutral; default `<a>`. */
  linkComponent?: React.ElementType;
  footer?: React.ReactNode;
  title?: React.ReactNode;
  description?: React.ReactNode;
  meta?: PublicPageMeta;
  /** Prefijos de los metadatos; defaults `"Actualizado:"`, `"Vigente:"`, `"Versión:"`. */
  metaUpdatedPrefix?: string;
  metaEffectivePrefix?: string;
  metaVersionPrefix?: string;
  messages?: Partial<PublicPagesMessages>;
  children: React.ReactNode;
  className?: string;
};

export function PublicPageLayout({
  brand,
  nav,
  navLabel,
  linkComponent,
  footer,
  title,
  description,
  meta,
  metaUpdatedPrefix,
  metaEffectivePrefix,
  metaVersionPrefix,
  messages,
  children,
  className,
}: PublicPageLayoutProps) {
  const Link = linkComponent ?? "a";
  const t = resolvePublicPagesMessages(messages);
  const resolvedNavLabel = navLabel ?? t.navLabel;
  const resolvedMetaUpdated = metaUpdatedPrefix ?? t.metaUpdatedPrefix;
  const resolvedMetaEffective = metaEffectivePrefix ?? t.metaEffectivePrefix;
  const resolvedMetaVersion = metaVersionPrefix ?? t.metaVersionPrefix;
  const metaItems = [
    meta?.updatedAt ? `${resolvedMetaUpdated} ${meta.updatedAt}` : null,
    meta?.effectiveDate ? `${resolvedMetaEffective} ${meta.effectiveDate}` : null,
    meta?.version ? `${resolvedMetaVersion} ${meta.version}` : null,
  ].filter((item): item is string => Boolean(item));

  return (
    <div data-slot="public-pages" className={cn("min-h-svh bg-background text-foreground", className)}>
      <header data-slot="public-pages-header" className="border-b border-border/80">
        <div className="mx-auto flex min-h-14 w-full max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {brand ? <div data-slot="public-pages-brand">{brand}</div> : null}
          {nav && nav.length > 0 ? (
            <nav aria-label={resolvedNavLabel} className="flex flex-wrap items-center gap-1">
              {nav.map((item) => (
                <Link
                  key={item.id}
                  href={item.href}
                  className="rounded-md px-2 py-1 text-sm text-muted-foreground outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          ) : null}
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl px-4 py-12">
        <article data-slot="public-page" className="grid gap-8">
          {title || description || metaItems.length > 0 ? (
            <header className="grid gap-3 border-b border-border pb-6">
              {title ? <h1 className="text-3xl font-semibold tracking-tight">{title}</h1> : null}
              {description ? <p className="text-base text-muted-foreground">{description}</p> : null}
              {metaItems.length > 0 ? (
                <p className="text-xs text-muted-foreground">{metaItems.join(" · ")}</p>
              ) : null}
            </header>
          ) : null}
          {children}
        </article>
      </main>

      {footer ? (
        <footer data-slot="public-pages-footer" className="border-t border-border/80">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 text-sm text-muted-foreground">{footer}</div>
        </footer>
      ) : null}
    </div>
  );
}

export type PublicDocumentPageProps = Omit<PublicPageLayoutProps, "children"> & {
  sections?: PublicPageSection[];
  children?: React.ReactNode;
};

export function PublicDocumentPage({ sections, children, ...layout }: PublicDocumentPageProps) {
  return (
    <PublicPageLayout {...layout}>
      {sections?.map((section, index) => (
        <section key={section.id ?? section.title ?? index} id={section.id} className="grid gap-3">
          <h2 className="text-xl font-semibold tracking-tight">{section.title}</h2>
          <div className="text-sm leading-relaxed text-muted-foreground">{section.content}</div>
        </section>
      ))}
      {children}
    </PublicPageLayout>
  );
}

export type PublicContactValues = {
  name: string;
  email: string;
  message: string;
};

export type PublicContactPageProps = Omit<PublicPageLayoutProps, "children"> & {
  onSubmit?: (values: PublicContactValues) => void | Promise<void>;
  isPending?: boolean;
  error?: string;
  success?: string;
  submitLabel?: string;
};

export function PublicContactPage({
  onSubmit,
  isPending = false,
  error,
  success,
  submitLabel,
  messages,
  ...layout
}: PublicContactPageProps) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [message, setMessage] = React.useState("");
  const t = resolvePublicPagesMessages(messages);

  return (
    <PublicPageLayout {...layout} messages={messages}>
      <form
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit?.({ name, email, message });
        }}
      >
        <FormField label={t.contactNameLabel} required>
          <Input value={name} onChange={(event) => setName(event.target.value)} required disabled={isPending} />
        </FormField>
        <FormField label={t.contactEmailLabel} required>
          <Input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={isPending}
          />
        </FormField>
        <FormField label={t.contactMessageLabel} required>
          <Textarea
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            required
            rows={5}
            disabled={isPending}
          />
        </FormField>
        {error ? (
          <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        ) : null}
        {success ? (
          <p role="status" className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
            {success}
          </p>
        ) : null}
        <div>
          <Button type="submit" loading={isPending} disabled={!onSubmit || isPending}>
            {submitLabel ?? t.contactSubmitLabel}
          </Button>
        </div>
      </form>
    </PublicPageLayout>
  );
}

export type PublicUnsubscribeState =
  | "idle"
  | "loading"
  | "valid"
  | "invalid"
  | "expired"
  | "success"
  | "error";

export type PublicUnsubscribePageProps = Omit<PublicPageLayoutProps, "children"> & {
  state?: PublicUnsubscribeState;
  defaultEmail?: string;
  token?: string;
  onSubmit?: (payload: { email: string }) => void | Promise<void>;
  onConfirm?: (payload: { email: string; token?: string }) => void | Promise<void>;
  error?: string;
  submitLabel?: string;
  confirmLabel?: string;
  invalidMessage?: string;
  expiredMessage?: string;
  successMessage?: string;
};

export function PublicUnsubscribePage({
  state = "idle",
  defaultEmail = "",
  token,
  onSubmit,
  onConfirm,
  error,
  submitLabel,
  confirmLabel,
  invalidMessage,
  expiredMessage,
  successMessage,
  messages,
  ...layout
}: PublicUnsubscribePageProps) {
  const [email, setEmail] = React.useState(defaultEmail);
  const busy = state === "loading";
  const t = resolvePublicPagesMessages(messages);

  return (
    <PublicPageLayout {...layout} messages={messages}>
      {state === "success" ? (
        <p role="status" className="rounded-md border border-success/30 bg-success/10 px-3 py-2 text-sm text-success">
          {successMessage ?? t.unsubscribeSuccessMessage}
        </p>
      ) : state === "invalid" ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {invalidMessage ?? t.unsubscribeInvalidMessage}
        </p>
      ) : state === "expired" ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {expiredMessage ?? t.unsubscribeExpiredMessage}
        </p>
      ) : state === "error" ? (
        <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {error ?? t.unsubscribeErrorMessage}
        </p>
      ) : state === "valid" ? (
        <div className="grid gap-4">
          <p className="text-sm text-muted-foreground">{t.unsubscribeConfirmPrompt}</p>
          <div>
            <Button
              type="button"
              loading={busy}
              disabled={!onConfirm || busy}
              onClick={() => onConfirm?.({ email, token })}
            >
              {confirmLabel ?? t.unsubscribeConfirmLabel}
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            onSubmit?.({ email });
          }}
        >
          <FormField label={t.unsubscribeEmailLabel} required>
            <Input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={busy}
            />
          </FormField>
          <div>
            <Button type="submit" loading={busy} disabled={!onSubmit || busy}>
              {submitLabel ?? t.unsubscribeSubmitLabel}
            </Button>
          </div>
        </form>
      )}
    </PublicPageLayout>
  );
}
