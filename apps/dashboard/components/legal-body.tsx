import Link from "next/link";
import ReactMarkdown, { type Components } from "react-markdown";

const components: Components = {
  h2: ({ children }) => <h2 className="section-title">{children}</h2>,
  a: ({ href, children }) => {
    if (href && href.startsWith("/")) {
      return <Link href={href}>{children}</Link>;
    }
    return <a href={href}>{children}</a>;
  },
};

function renderMarkdown(markdown: string) {
  return (
    <ReactMarkdown components={components} skipHtml>
      {markdown}
    </ReactMarkdown>
  );
}

export function LegalBody({ body }: { body: string }) {
  const match = /^## English\s*$/m.exec(body);
  if (!match || match.index === undefined) {
    return <>{renderMarkdown(body)}</>;
  }
  const spanish = body.slice(0, match.index).trim();
  const english = body.slice(match.index).trim();
  return (
    <>
      {renderMarkdown(spanish)}
      <div lang="en">{renderMarkdown(english)}</div>
    </>
  );
}
