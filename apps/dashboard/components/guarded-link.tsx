"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ComponentProps } from "react";
import { useUnsavedChanges } from "./unsaved-changes-provider";

type LinkProps = ComponentProps<typeof Link>;

function withPrefix(value: string, prefix: string): string {
  if (!value) return "";
  return value.startsWith(prefix) ? value : `${prefix}${value}`;
}

function hrefToPath(href: LinkProps["href"]): string {
  if (typeof href === "string") return href;
  const pathname = href.pathname ?? "";
  let search = withPrefix(href.search ?? "", "?");
  if (!search && href.query && typeof href.query === "object") {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(href.query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const item of value) params.append(key, String(item));
      } else {
        params.append(key, String(value));
      }
    }
    const serialized = params.toString();
    if (serialized) search = `?${serialized}`;
  }
  const hash = withPrefix(href.hash ?? "", "#");
  return `${pathname}${search}${hash}`;
}

/**
 * Next Link wrapper that uses the official `onNavigate` hook (Next 15.3+) to
 * cancel soft navigation while a registered form has unsaved changes.
 */
export function GuardedLink({
  href,
  scroll,
  replace,
  onNavigate,
  ...rest
}: LinkProps) {
  const router = useRouter();
  const { confirmDiscard, hasUnsavedChanges } = useUnsavedChanges();

  return (
    <Link
      href={href}
      scroll={scroll}
      replace={replace}
      {...rest}
      onNavigate={(event) => {
        onNavigate?.(event);
        if ((event as { defaultPrevented?: boolean }).defaultPrevented) return;
        if (!hasUnsavedChanges()) return;
        event.preventDefault();
        const target = hrefToPath(href);
        confirmDiscard(
          () => {
            if (replace) router.replace(target, { scroll: scroll ?? true });
            else router.push(target, { scroll: scroll ?? true });
          },
          { target },
        );
      }}
    />
  );
}
