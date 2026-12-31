import type { MarketingStep } from "./content-types";

export function HowItWorks({
  eyebrow,
  title,
  steps,
}: {
  eyebrow: string;
  title: string;
  steps: MarketingStep[];
}) {
  return (
    <section
      id="como-funciona"
      data-slot="how-it-works"
      className="scroll-mt-24 border-y border-border bg-accent/45 py-20 sm:py-24"
    >
      <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
        <div className="mb-12 max-w-2xl">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">
            {eyebrow}
          </p>
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {title}
          </h2>
        </div>

        <div className="grid gap-6 md:grid-cols-3">
          {steps.map((step) => (
            <article
              key={step.number}
              className="flex flex-col gap-4 rounded-xl border border-border bg-card p-6 sm:p-8"
            >
              <span className="text-3xl font-bold text-primary">
                {step.number}
              </span>
              <h3 className="text-xl font-bold text-foreground sm:text-2xl">
                {step.title}
              </h3>
              <p className="text-base leading-relaxed text-muted-foreground">
                {step.body}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
