import { cn } from "@/lib/utils";

export function DataTable({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className="relative overflow-x-auto">
      <table className={cn("w-full text-left text-body", className)}>
        {children}
      </table>
    </div>
  );
}

export function THead({ children }: { children: React.ReactNode }) {
  return (
    <thead className="sticky top-0 z-[1] bg-surface-2/95 backdrop-blur-sm shadow-[0_1px_0_var(--line)]">
      {children}
    </thead>
  );
}

export function Th({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "px-4 py-3 text-left text-meta font-medium tracking-wide text-slate",
        className
      )}
    >
      {children}
    </th>
  );
}

export function Td({
  children,
  className,
  colSpan,
  title,
}: {
  children?: React.ReactNode;
  className?: string;
  colSpan?: number;
  title?: string;
}) {
  return (
    <td
      colSpan={colSpan}
      title={title}
      className={cn("px-4 py-3 text-body align-middle", className)}
    >
      {children}
    </td>
  );
}

export function Tr({
  children,
  className,
  onClick,
  title,
  "aria-expanded": ariaExpanded,
  "aria-label": ariaLabel,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  title?: string;
  "aria-expanded"?: boolean;
  "aria-label"?: string;
}) {
  const clickable = typeof onClick === "function";
  return (
    <tr
      title={title}
      aria-label={ariaLabel}
      aria-expanded={ariaExpanded}
      onClick={onClick}
      tabIndex={clickable ? 0 : undefined}
      onKeyDown={
        clickable
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        "border-b border-line/80 last:border-0",
        clickable &&
          "cursor-pointer hover:bg-surface-2/60 focus:outline-none focus-visible:bg-surface-2",
        className
      )}
    >
      {children}
    </tr>
  );
}
