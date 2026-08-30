import { cn } from "@/lib/utils";

export function Card({
  children,
  className,
  hover,
  padding = "md",
}: {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  padding?: "none" | "sm" | "md" | "lg";
}) {
  const p =
    padding === "none"
      ? ""
      : padding === "sm"
        ? "p-3"
        : padding === "lg"
          ? "p-6"
          : "p-4";
  return (
    <div
      className={cn(
        "rounded-[var(--radius)] border border-line bg-surface shadow-[var(--shadow-sm)]",
        hover && "transition-all hover:border-line-strong hover:shadow-[var(--shadow-md)]",
        p,
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  className,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-3 flex items-start justify-between gap-3", className)}>
      <div>
        <h3 className="font-display text-lg font-semibold tracking-tight text-ink">
          {title}
        </h3>
        {subtitle && (
          <p className="mt-0.5 text-meta text-slate">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  );
}
