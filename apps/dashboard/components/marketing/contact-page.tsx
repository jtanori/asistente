import { getContactPageContent, type ContactPageContent } from "@/lib/marketing-contact-content";
import { contactPath } from "@/lib/marketing-routes";
import { InquiryForm } from "./inquiry-form";
import { getContactChrome } from "./marketing-chrome";
import { SiteFooter } from "./site-footer";
import { SiteHeader } from "./site-header";

export function MarketingContactPage({
  content = getContactPageContent("es"),
}: {
  content?: ContactPageContent;
}) {
  const chrome = getContactChrome(content.locale);
  const contactHref = contactPath(content.locale);

  return (
    <div
      lang={content.locale}
      data-slot="marketing-contact-page"
      data-locale={content.locale}
      className="min-h-screen bg-background text-foreground antialiased"
    >
      <SiteHeader chrome={chrome} ctaHref="#inquiry-form" />
      <main>
        <section className="border-b border-border bg-muted/40 py-16 sm:py-20">
          <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
            <span className="inline-flex items-center rounded-md bg-accent px-3.5 py-1.5 text-xs font-semibold tracking-wide text-foreground">
              {content.badge}
            </span>
            <h1 className="mt-5 max-w-3xl text-4xl font-bold leading-tight tracking-tight text-foreground sm:text-5xl">
              {content.title}
            </h1>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted-foreground">
              {content.description}
            </p>
          </div>
        </section>

        <section className="py-16 sm:py-20">
          <div className="mx-auto grid w-full max-w-7xl items-start gap-10 px-4 sm:px-8 lg:grid-cols-12">
            <div className="rounded-xl border border-border bg-card p-6 shadow-sm sm:p-8 lg:col-span-8">
              <InquiryForm content={content} />
            </div>
            <aside className="grid gap-4 rounded-xl border border-border bg-muted/40 p-6 lg:col-span-4">
              <h2 className="text-xl font-bold text-foreground">
                {content.side.title}
              </h2>
              <ol className="grid gap-3 text-sm leading-relaxed text-muted-foreground">
                {content.side.points.map((point, index) => (
                  <li key={point} className="flex gap-3">
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                      {index + 1}
                    </span>
                    <span>{point}</span>
                  </li>
                ))}
              </ol>
              <p className="border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
                {content.side.note}
              </p>
            </aside>
          </div>
        </section>
      </main>
      <SiteFooter chrome={chrome} contactHref={contactHref} />
    </div>
  );
}
