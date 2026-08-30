import { clsx, type ClassValue } from "clsx";
import type { Confidence, SectionStatus } from "./types";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function statusLabel(status: SectionStatus): string {
  const map: Record<SectionStatus, string> = {
    not_started: "Not started",
    drafting: "Drafting",
    flagged: "Flagged",
    in_review: "In review",
    approved: "Approved",
    final: "Final",
    published: "Published",
  };
  return map[status];
}

export function confidenceLabel(c: Confidence): string {
  return c === "abstain" ? "Abstain" : c.charAt(0).toUpperCase() + c.slice(1);
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export function readinessTone(value: number): "good" | "warn" | "bad" {
  if (value >= 80) return "good";
  if (value >= 55) return "warn";
  return "bad";
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}
