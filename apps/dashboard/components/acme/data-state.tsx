import * as React from "react";
import { Inbox } from "lucide-react";
import { Skeleton } from "@/components/acme/skeleton";
import { Empty, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/acme/empty";
import {
  ErrorState,
  defaultErrorStateMessages,
  type ErrorStateMessages,
} from "@/components/acme/error-state";

export type DataStateMessages = ErrorStateMessages & {
  emptyTitle: string;
  emptyDescription: string;
};

export const defaultDataStateMessages: DataStateMessages = {
  ...defaultErrorStateMessages,
  emptyTitle: "Sin resultados",
  emptyDescription: "No hay datos para mostrar todavía.",
};

type DataStatus = "pending" | "error" | "success";

interface DataStateProps<T> {
  status: DataStatus;
  data?: T;
  isEmpty?: (data: T) => boolean;
  onRetry?: () => void;
  loading?: React.ReactNode;
  error?: React.ReactNode;
  empty?: React.ReactNode;
  messages?: Partial<DataStateMessages>;
  children: (data: T) => React.ReactNode;
}

function DefaultEmpty({ messages }: { messages?: Partial<DataStateMessages> }) {
  const t = { ...defaultDataStateMessages, ...messages };
  return (
    <Empty>
      <EmptyMedia variant="icon"><Inbox /></EmptyMedia>
      <EmptyTitle>{t.emptyTitle}</EmptyTitle>
      <EmptyDescription>{t.emptyDescription}</EmptyDescription>
    </Empty>
  );
}

function DataState<T>({
  status,
  data,
  isEmpty,
  onRetry,
  loading,
  error,
  empty,
  messages,
  children,
}: DataStateProps<T>) {
  if (status === "pending") {
    return (
      <div data-slot="data-state" data-status="pending">
        {loading ?? <Skeleton className="h-32 w-full" />}
      </div>
    );
  }
  if (status === "error") {
    return (
      <div data-slot="data-state" data-status="error">
        {error ?? <ErrorState onRetry={onRetry} messages={messages} />}
      </div>
    );
  }
  const emptyByDefault = Array.isArray(data) && data.length === 0;
  if (data == null || emptyByDefault || isEmpty?.(data)) {
    return (
      <div data-slot="data-state" data-status="empty">
        {empty ?? <DefaultEmpty messages={messages} />}
      </div>
    );
  }
  return (
    <div data-slot="data-state" data-status="success">
      {children(data)}
    </div>
  );
}

export { DataState };
