import * as React from "react";
import { cn } from "@/lib/utils";

const PAGE_CONTAINER_CLASS =
  "mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:p-6";

function PageContainer({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="page-container"
      className={cn(PAGE_CONTAINER_CLASS, className)}
      {...props}
    />
  );
}

function PageHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="page-header" className={cn("flex flex-wrap items-start justify-between gap-4", className)} {...props} />
  );
}

function PageTitle({ className, ...props }: React.ComponentProps<"h1">) {
  return <h1 data-slot="page-title" className={cn("text-2xl font-semibold leading-8 tracking-tight", className)} {...props} />;
}

function PageDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p data-slot="page-description" className={cn("mt-1 text-sm text-muted-foreground", className)} {...props} />;
}

function PageActions({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="page-actions"
      className={cn(
        "flex w-full flex-col-reverse gap-2 [&>*]:w-full sm:w-auto sm:flex-row sm:items-center sm:[&>*]:w-auto",
        className
      )}
      {...props}
    />
  );
}

function PageToolbar({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="page-toolbar"
      className={cn("flex flex-wrap items-center gap-2", className)}
      {...props}
    />
  );
}

type PageLayoutProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  subNav?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
};

/**
 * Shared authenticated-page contract: one responsive width/padding, one
 * heading/description/action header, optional local navigation, and a
 * responsive content stack used by Settings, Legal and app pages.
 */
function PageLayout({
  title,
  description,
  actions,
  subNav,
  children,
  className,
  contentClassName,
}: PageLayoutProps) {
  return (
    <div
      data-slot="page-layout"
      className={cn(PAGE_CONTAINER_CLASS, className)}
    >
      {subNav}
      <PageHeader
        data-slot="page-layout-header"
        className="border-b border-border pb-4"
      >
        <div className="min-w-0">
          <PageTitle>{title}</PageTitle>
          {description ? <PageDescription>{description}</PageDescription> : null}
        </div>
        {actions ? <PageActions>{actions}</PageActions> : null}
      </PageHeader>
      <div
        data-slot="page-layout-content"
        className={cn("grid min-w-0 gap-5", contentClassName)}
      >
        {children}
      </div>
    </div>
  );
}

function PageCard({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      data-slot="page-card"
      className={cn(
        "min-w-0 scroll-mt-20 rounded-xl border border-border bg-card p-5 text-card-foreground",
        className,
      )}
      {...props}
    />
  );
}

export {
  PageContainer,
  PageHeader,
  PageTitle,
  PageDescription,
  PageActions,
  PageToolbar,
  PageLayout,
  PageCard,
};
