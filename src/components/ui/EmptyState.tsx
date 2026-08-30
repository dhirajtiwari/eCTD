import { cn } from "@/lib/utils";
import { Button } from "./Button";

export function EmptyState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-dashed border-line bg-surface-2/40 px-4 py-8 text-center",
        className
      )}
    >
      <p className="font-display text-lg font-semibold text-ink">{title}</p>
      {children && <p className="mt-1 text-body text-slate">{children}</p>}
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  );
}

export function ErrorBanner({
  children,
  onRetry,
}: {
  children: React.ReactNode;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-flagged/30 bg-flagged-soft/50 px-4 py-3 text-body text-flagged"
    >
      <span>{children}</span>
      {onRetry && (
        <Button size="sm" variant="ghost" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  );
}
