import type { IndustryPageContent } from "./content-types";

export function ProductShowcase({
  showcase,
}: {
  showcase: IndustryPageContent["showcase"];
}) {
  return (
    <div id="producto" className="scroll-mt-24">
      <section
        data-slot="product-showcase"
        className="border-t border-border bg-card py-20 sm:py-24"
      >
        <div className="mx-auto w-full max-w-7xl px-4 sm:px-8">
          <div className="mb-12 max-w-3xl">
            <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-primary">
              {showcase.eyebrow}
            </p>
            <h2 className="text-3xl font-bold leading-tight tracking-tight text-foreground sm:text-4xl lg:text-5xl">
              {showcase.title}
            </h2>
          </div>

          <div className="flex flex-col gap-10">
            {showcase.bands.map((band) => (
              <div
                key={band.index}
                className="grid items-center gap-10 border-t border-border pt-10 first:border-t-0 first:pt-0 lg:grid-cols-12"
              >
                <div className="flex flex-col gap-4 lg:col-span-5">
                  <span className="text-sm font-semibold text-primary">
                    {band.index}. {band.label}
                  </span>
                  <h3 className="text-2xl font-bold text-foreground sm:text-3xl">
                    {band.title}
                  </h3>
                  <p className="text-base leading-relaxed text-muted-foreground">
                    {band.body}
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2 text-xs font-semibold text-foreground">
                    {band.bullets.map((bullet) => (
                      <span
                        key={bullet}
                        className="rounded-md border border-border bg-background px-3 py-1.5"
                      >
                        {bullet}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-border bg-muted p-5 sm:p-8 lg:col-span-7">
                  <div className="rounded-xl border border-border bg-card p-5 shadow-sm sm:p-7">
                    <p className="mb-4 text-sm font-semibold text-foreground">
                      {band.panelTitle}
                    </p>
                    <div className="grid gap-4 sm:grid-cols-3">
                      {band.panelItems.map((item) => (
                        <div
                          key={item.label}
                          className="rounded-xl border border-border bg-background p-4"
                        >
                          <p className="mb-1.5 text-xs font-semibold text-primary">
                            {item.label}
                          </p>
                          <p className="text-sm font-medium text-foreground">
                            {item.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
