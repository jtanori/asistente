import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";

const legacyComponents: Components = {
  h2: ({ children }) => <h2 className="section-title">{children}</h2>,
  a: ({ href, children }) => {
    if (href && href.startsWith("/")) {
      return <Link href={href}>{children}</Link>;
    }
    return <a href={href}>{children}</a>;
  },
};

const acmeLinkClassName =
  "break-words font-medium text-primary underline underline-offset-2 hover:text-primary-hover";

const acmeComponents: Components = {
  h1: ({ children }) => (
    <h3 className="break-words text-lg font-semibold tracking-tight text-foreground">
      {children}
    </h3>
  ),
  h2: ({ children }) => (
    <h3 className="break-words text-lg font-semibold tracking-tight text-foreground">
      {children}
    </h3>
  ),
  h3: ({ children }) => (
    <h4 className="break-words text-base font-semibold tracking-tight text-foreground">
      {children}
    </h4>
  ),
  h4: ({ children }) => (
    <h5 className="break-words text-sm font-semibold tracking-tight text-foreground">
      {children}
    </h5>
  ),
  h5: ({ children }) => (
    <h6 className="break-words text-sm font-semibold tracking-tight text-foreground">
      {children}
    </h6>
  ),
  h6: ({ children }) => (
    <p className="break-words text-sm font-semibold text-foreground">{children}</p>
  ),
  p: ({ children }) => (
    <p className="break-words text-sm leading-relaxed text-foreground">{children}</p>
  ),
  a: ({ href, children }) => {
    if (href && href.startsWith("/")) {
      return (
        <Link href={href} className={acmeLinkClassName}>
          {children}
        </Link>
      );
    }
    return (
      <a href={href} className={acmeLinkClassName}>
        {children}
      </a>
    );
  },
  ul: ({ children }) => (
    <ul className="grid list-disc gap-1.5 pl-5 text-sm leading-relaxed text-foreground">
      {children}
    </ul>
  ),
  ol: ({ children }) => (
    <ol className="grid list-decimal gap-1.5 pl-5 text-sm leading-relaxed text-foreground">
      {children}
    </ol>
  ),
  li: ({ children }) => <li className="break-words">{children}</li>,
  strong: ({ children }) => (
    <strong className="font-semibold text-foreground">{children}</strong>
  ),
  blockquote: ({ children }) => (
    <blockquote className="break-words border-l-2 border-border pl-3 text-sm italic text-muted-foreground">
      {children}
    </blockquote>
  ),
  hr: () => <hr className="border-border" />,
  code: ({ children }) => (
    <code className="rounded-sm bg-muted px-1 py-0.5 text-xs text-foreground">
      {children}
    </code>
  ),
};

function renderMarkdown(markdown: string, variant: "legacy" | "acme") {
  return (
    <ReactMarkdown
      components={variant === "acme" ? acmeComponents : legacyComponents}
      skipHtml
    >
      {markdown}
    </ReactMarkdown>
  );
}

export function LegalBody({
  body,
  variant = "legacy",
}: {
  body: string;
  variant?: "legacy" | "acme";
}) {
  const match = /^## English\s*$/m.exec(body);
  if (!match || match.index === undefined) {
    if (variant === "acme") {
      return <div className="grid gap-3">{renderMarkdown(body, variant)}</div>;
    }
    return <>{renderMarkdown(body, variant)}</>;
  }
  const spanish = body.slice(0, match.index).trim();
  const english = body.slice(match.index).trim();
  return (
    <>
      {variant === "acme" ? (
        <div className="grid gap-3">{renderMarkdown(spanish, variant)}</div>
      ) : (
        renderMarkdown(spanish, variant)
      )}
      <div lang="en" className={variant === "acme" ? "grid gap-3" : undefined}>
        {renderMarkdown(english, variant)}
      </div>
    </>
  );
}
