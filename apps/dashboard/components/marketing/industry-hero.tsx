import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type {
  HeroPreviewContent,
  IndustryPageContent,
} from "./content-types";

function HeroMessagePreview({ preview }: { preview: HeroPreviewContent }) {
  return (
    <article
      data-slot="industry-hero-preview"
      className="w-full max-w-lg rounded-xl border border-border bg-background p-6 text-foreground shadow-lg"
    >
      <header className="mb-5 flex items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex items-center gap-3.5">
          <div className="flex size-11 items-center justify-center rounded-xl bg-primary text-xl font-bold text-primary-foreground">
            ✦
          </div>
          <div>
            <p className="text-base font-semibold text-foreground">
              {preview.accountName}
            </p>
            <p className="text-xs font-medium text-primary">{preview.roleLabel}</p>
          </div>
        </div>
        <Badge variant="secondary" className="rounded-md bg-accent text-foreground">
          WhatsApp
        </Badge>
      </header>
      <div className="flex flex-col gap-3.5">
        {preview.messages.map((message, index) => (
          <div
            key={`${message.from}-${index}`}
            className={cn(
              "max-w-md rounded-xl px-4 py-3 text-sm leading-relaxed text-foreground",
              message.from === "customer"
                ? "self-start border border-border bg-muted"
                : "self-end bg-accent",
            )}
          >
            {message.meta ? (
              <p className="mb-1 text-xs font-semibold text-muted-foreground">
                {message.meta}
              </p>
            ) : null}
            <p>{message.text}</p>
          </div>
        ))}
      </div>
      {preview.status ? (
        <footer className="mt-5 flex items-center gap-3 border-t border-border pt-4">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full bg-brand-terracotta"
          />
          <span className="text-xs font-semibold text-brand-terracotta-soft-foreground">
            {preview.status}
          </span>
        </footer>
      ) : null}
    </article>
  );
}

export function IndustryHero({
  hero,
  demoAnchor = "#demo",
  howItWorksAnchor = "#como-funciona",
}: {
  hero: IndustryPageContent["hero"];
  demoAnchor?: string;
  howItWorksAnchor?: string;
}) {
  return (
    <section
      data-slot="industry-hero"
      className="relative overflow-hidden bg-foreground py-20 text-background sm:py-24"
    >
      <Image
        src={hero.image.src}
        alt={hero.image.alt}
        fill
        priority
        sizes="100vw"
        className="object-cover object-center opacity-85"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-linear-to-r from-foreground/90 via-foreground/65 to-foreground/25"
      />
      <div className="relative z-10 mx-auto grid w-full max-w-7xl items-center gap-12 px-4 sm:px-8 lg:grid-cols-12">
        <div className="flex flex-col items-start gap-6 lg:col-span-5">
          <span className="inline-flex items-center rounded-md bg-accent px-3.5 py-1.5 text-xs font-semibold tracking-wide text-foreground">
            {hero.badge}
          </span>
          <h1 className="max-w-xl text-4xl font-bold leading-tight tracking-tight text-background sm:text-5xl lg:text-6xl">
            {hero.title}
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-background/90">
            {hero.description}
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2">
            <a
              href={demoAnchor}
              className={cn(
                buttonVariants({
                  size: "lg",
                  className: "h-auto gap-2 px-6 py-3.5 text-base",
                }),
                "whitespace-normal text-center",
              )}
            >
              <span>{hero.primaryLabel}</span>
              <ArrowRight className="size-5" aria-hidden="true" />
            </a>
            <a
              href={howItWorksAnchor}
              className="inline-flex items-center gap-2 rounded-lg border border-background/40 bg-foreground/45 px-6 py-3.5 text-base font-medium text-background transition-colors hover:bg-foreground/65"
            >
              {hero.secondaryLabel}
            </a>
          </div>
          <p className="pt-2 text-xs font-medium uppercase tracking-wider text-background/80">
            {hero.audienceNote}
          </p>
        </div>
        <div className="flex justify-end lg:col-span-7">
          <HeroMessagePreview preview={hero.preview} />
        </div>
      </div>
    </section>
  );
}
