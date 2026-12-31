import { MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { ConversationDemoContent } from "./content-types";
import { WhatsAppExternalLink } from "./shared";

/**
 * Shared industry conversation demonstration boundary.
 *
 * Scenarios are supplied by the consumer (see #260); this component only
 * renders the illustrative chat and optional configured WhatsApp/demo CTA. It
 * never sends messages, calls an API, or claims availability/confirmation.
 */
export function ConversationDemo({
  content,
  whatsAppHref = null,
}: {
  content: ConversationDemoContent;
  whatsAppHref?: string | null;
}) {
  return (
    <section
      id="demo"
      data-slot="conversation-demo"
      aria-labelledby="demo-heading"
      className="scroll-mt-24 border-y border-border bg-card py-20 sm:py-24"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 sm:px-8 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-6">
          <Badge
            variant="secondary"
            className="w-fit rounded-md bg-accent text-primary"
          >
            {content.badge}
          </Badge>
          <h2
            id="demo-heading"
            className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl"
          >
            {content.title}
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground">
            {content.description}
          </p>
          <div className="pt-2">
            {whatsAppHref ? (
              <WhatsAppExternalLink href={whatsAppHref} className="gap-3 px-7 py-4">
                <MessageCircle className="size-5" aria-hidden="true" />
                <span>{content.ctaLabel ?? "Hablar con Wasistant"}</span>
              </WhatsAppExternalLink>
            ) : (
              <p className="text-sm text-muted-foreground">
                {content.fallbackText ??
                  "La cuenta de demostración de WhatsApp estará disponible próximamente."}
              </p>
            )}
          </div>
          <p
            data-slot="conversation-disclaimer"
            className="text-xs text-muted-foreground"
          >
            {content.disclaimer}
          </p>
        </div>

        <div className="lg:col-span-6">
          <div className="mx-auto max-w-md rounded-xl border border-border bg-background p-6 shadow-sm">
            <div className="mb-4 flex items-center gap-3 border-b border-border pb-4">
              <div className="flex size-10 items-center justify-center rounded-full bg-primary text-lg font-bold text-primary-foreground">
                ✦
              </div>
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {content.accountName}
                </p>
                <p className="text-xs text-muted-foreground">
                  {content.roleLabel}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-3">
              {content.messages.map((message, index) => (
                <div
                  key={`${message.from}-${index}`}
                  className={
                    message.from === "customer"
                      ? "max-w-xs self-start rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground"
                      : "max-w-sm self-end rounded-xl bg-accent px-4 py-3 text-sm text-foreground"
                  }
                >
                  {message.text}
                </div>
              ))}
            </div>
            {content.status ? (
              <div className="mt-4 flex items-center gap-2 border-t border-border pt-4">
                <span
                  aria-hidden="true"
                  className="size-2.5 shrink-0 rounded-full bg-brand-terracotta"
                />
                <span className="text-xs font-semibold text-brand-terracotta-soft-foreground">
                  {content.status}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
