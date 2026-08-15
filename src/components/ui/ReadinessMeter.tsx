import { cn, readinessTone } from "@/lib/utils";

export function ReadinessMeter({
  value,
  size = "md",
  showLabel = true,
  label,
}: {
  value: number;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  label?: string;
}) {
  const tone = readinessTone(value);
  const h = size === "sm" ? "h-1.5" : size === "lg" ? "h-2.5" : "h-2";

  return (
    <div className="w-full">
      {(showLabel || label) && (
        <div className="mb-1.5 flex items-baseline justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate">
            {label ?? "Checklist readiness"}
          </span>
          <span
            className={cn(
              "font-mono text-xs font-semibold tabular-nums",
              tone === "good" && "text-verified",
              tone === "warn" && "text-pending",
              tone === "bad" && "text-flagged"
            )}
          >
            {value}%
          </span>
        </div>
      )}
      <div className={cn("w-full overflow-hidden rounded-full bg-paper-deep", h)}>
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500",
            tone === "good" && "bg-verified",
            tone === "warn" && "bg-pending",
            tone === "bad" && "bg-flagged"
          )}
          style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
        />
      </div>
    </div>
  );
}

export function ModuleBars({
  modules,
}: {
  modules: { m1: number; m2: number; m3: number; m4: number; m5: number };
}) {
  const items = [
    { k: "M1", v: modules.m1 },
    { k: "M2", v: modules.m2 },
    { k: "M3", v: modules.m3 },
    { k: "M4", v: modules.m4 },
    { k: "M5", v: modules.m5 },
  ];
  return (
    <div className="grid grid-cols-5 gap-1.5">
      {items.map((m) => {
        const tone = readinessTone(m.v);
        return (
          <div key={m.k} className="flex flex-col items-center gap-1">
            <div className="relative h-10 w-full overflow-hidden rounded-md bg-paper-deep">
              <div
                className={cn(
                  "absolute bottom-0 left-0 right-0 transition-all",
                  tone === "good" && "bg-verified/80",
                  tone === "warn" && "bg-pending/80",
                  tone === "bad" && "bg-flagged/80"
                )}
                style={{ height: `${m.v}%` }}
              />
            </div>
            <span className="font-mono text-[10px] text-slate">{m.k}</span>
          </div>
        );
      })}
    </div>
  );
}
