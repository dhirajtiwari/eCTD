import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "verified";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-ink text-white hover:bg-ink-elevated border border-transparent shadow-sm",
  secondary:
    "bg-surface text-ink border border-line hover:bg-surface-2 hover:border-line-strong",
  ghost: "bg-transparent text-slate hover:bg-surface-2 hover:text-ink border border-transparent",
  danger: "bg-flagged text-white hover:bg-flagged/90 border border-transparent",
  verified: "bg-verified text-white hover:bg-verified/90 border border-transparent",
};

const sizes: Record<Size, string> = {
  sm: "h-7 px-2.5 text-xs gap-1.5 rounded-[var(--radius-xs)]",
  md: "h-8.5 px-3 text-[13px] gap-1.5 rounded-[var(--radius-sm)]",
  lg: "h-10 px-4 text-sm gap-2 rounded-[var(--radius)]",
};

export function Button({
  children,
  className,
  variant = "secondary",
  size = "md",
  disabled,
  type = "button",
  onClick,
  title,
}: {
  children: React.ReactNode;
  className?: string;
  variant?: Variant;
  size?: Size;
  disabled?: boolean;
  type?: "button" | "submit";
  onClick?: () => void;
  title?: string;
}) {
  return (
    <button
      type={type}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-colors disabled:pointer-events-none disabled:opacity-45",
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </button>
  );
}
