import { ChevronDown } from "lucide-react";
import type { MarketingFaqItem } from "./content-types";

export function IndustryFAQ({
  eyebrow,
  title,
  intro,
  items,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  items: MarketingFaqItem[];
}) {
  return (
    <section
      id="preguntas"
      data-slot="industry-faq"
      className="scroll-mt-24 border-t border-border bg-card py-20 sm:py-24"
    >
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-4 sm:px-8 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-4">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            {eyebrow}
          </p>
          <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
            {title}
          </h2>
          <p className="text-base leading-relaxed text-muted-foreground">
            {intro}
          </p>
        </div>

        <div className="flex flex-col divide-y divide-border border-y border-border lg:col-span-8">
          {items.map((faq, index) => (
            <details
              key={faq.question}
              open={index === 0}
              className="group py-5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-base font-medium text-foreground sm:text-lg [&::-webkit-details-marker]:hidden">
                <span>{faq.question}</span>
                <ChevronDown
                  className="size-5 shrink-0 text-primary transition-transform group-open:rotate-180 motion-reduce:transition-none"
                  aria-hidden="true"
                />
              </summary>
              <p className="pt-3 text-base leading-relaxed text-muted-foreground">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
