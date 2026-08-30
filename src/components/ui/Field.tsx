import { cn } from "@/lib/utils";

export function Field({
  label,
  hint,
  className,
  children,
}: {
  label: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1 block text-meta font-medium text-slate">{label}</span>
      {children}
      {hint && (
        <span className="mt-1 block text-meta text-slate-soft">{hint}</span>
      )}
    </label>
  );
}

export function Fieldset({
  legend,
  hint,
  className,
  children,
}: {
  legend: string;
  hint?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="mb-1 text-meta font-medium text-slate">{legend}</legend>
      {children}
      {hint && <p className="mt-1 text-meta text-slate-soft">{hint}</p>}
    </fieldset>
  );
}
