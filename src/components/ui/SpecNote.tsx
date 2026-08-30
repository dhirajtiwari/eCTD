import { cn } from "@/lib/utils";

/** Hides spec IDs / API paths from chrome; keeps them inspectable. */
export function SpecNote({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <details className={cn("mt-1 text-meta text-slate", className)}>
      <summary className="cursor-pointer select-none text-slate-soft hover:text-slate">
        Spec notes
      </summary>
      <div className="mt-1 font-mono text-meta leading-relaxed">{children}</div>
    </details>
  );
}
