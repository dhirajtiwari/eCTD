"use client";

import { useEffect } from "react";
import { cn } from "@/lib/utils";

export function ToastBar({
  message,
  tone = "info",
  onDismiss,
}: {
  message: string;
  tone?: "info" | "success" | "error" | "warning";
  onDismiss?: () => void;
}) {
  const styles = {
    info: "border-accent/20 bg-accent-soft/50 text-accent",
    success: "border-verified/20 bg-verified-soft/50 text-verified",
    error: "border-flagged/20 bg-flagged-soft/50 text-flagged",
    warning: "border-pending/20 bg-pending-soft/50 text-pending",
  };

  useEffect(() => {
    if (!onDismiss) return;
    const t = window.setTimeout(onDismiss, 5600);
    return () => window.clearTimeout(t);
  }, [message, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn("border-b px-4 py-2 text-center text-meta", styles[tone])}
    >
      {message}
    </div>
  );
}
