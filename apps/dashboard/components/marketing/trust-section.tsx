import { CheckCircle2 } from "lucide-react";
import type { IndustryPageContent } from "./content-types";

export function TrustSection({
  trust,
}: {
  trust: IndustryPageContent["trust"];
}) {
  return (
    <section
      id="seguridad"
      data-slot="trust-section"
      className="scroll-mt-24 bg-brand-terracotta-soft py-20 sm:py-24"
    >
      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 px-4 sm:px-8 lg:grid-cols-12">
        <div className="flex flex-col gap-5 lg:col-span-5">
          <span className="text-xs font-semibold uppercase tracking-widest text-brand-terracotta-soft-foreground">
            {trust.eyebrow}
          </span>
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {trust.title}
          </h2>
          <ul className="flex flex-col gap-3 pt-2 text-base text-foreground">
            {trust.points.map((point) => (
              <li key={point} className="flex items-start gap-3">
                <CheckCircle2
                  className="mt-0.5 size-5 shrink-0 text-primary"
                  aria-hidden="true"
                />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="grid gap-6 rounded-xl border border-border bg-card p-5 shadow-sm sm:p-8 lg:col-span-7 md:grid-cols-2">
          <div className="flex flex-col gap-3 border-border md:border-r md:pr-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {trust.rulesTitle}
            </p>
            {trust.rules.map((rule) => (
              <div
                key={rule.title}
                className="rounded-lg border border-border bg-background p-3.5"
              >
                <p className="text-sm font-semibold text-foreground">
                  {rule.title}
                </p>
                <p
                  className={
                    rule.tone === "accent"
                      ? "mt-1 text-xs text-brand-terracotta-soft-foreground"
                      : "mt-1 text-xs text-primary"
                  }
                >
                  {rule.detail}
                </p>
              </div>
            ))}
          </div>
          <div className="flex flex-col justify-between gap-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {trust.exampleTitle}
            </p>
            <div className="rounded-lg bg-muted p-3.5 text-sm text-foreground">
              {trust.exampleCustomer}
            </div>
            <div className="rounded-lg bg-accent p-3.5 text-sm text-foreground">
              {trust.exampleReply}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
