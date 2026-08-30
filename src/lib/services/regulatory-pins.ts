/**
 * Controlled register of official documents Generate / validate / package run against.
 * Watch fetches HA listing pages and compares versions — no LLM.
 */
import { store } from "@/lib/store/memory-store";
import type {
  RegulatoryPin,
  RegulatoryPinDrift,
  RegulatoryPinSnapshot,
} from "@/lib/types";
import { recordAudit } from "./audit";

export function listRegulatoryPins(): RegulatoryPin[] {
  return store.regulatoryPins;
}

export function snapshotEffectivePins(): RegulatoryPinSnapshot[] {
  return store.regulatoryPins
    .filter((p) => p.status === "effective")
    .map((p) => ({
      pinId: p.id,
      title: p.title,
      officialVersion: p.officialVersion,
      issueDate: p.issueDate,
      internalApprovedAt: p.internalApprovedAt,
      internalApprovedBy: p.internalApprovedBy,
      checksumSha256: p.checksumSha256,
    }));
}

export function approvePin(
  pinId: string,
  actor: string,
  version?: string
): { ok: true; pin: RegulatoryPin } | { ok: false; error: string } {
  const pin = store.regulatoryPins.find((p) => p.id === pinId);
  if (!pin) return { ok: false, error: "Pin not found" };
  const approvedVersion = version?.trim() || pin.lastRemoteVersion || pin.officialVersion;
  pin.internalApprovedVersion = approvedVersion;
  pin.internalApprovedAt = new Date().toISOString().slice(0, 10);
  pin.internalApprovedBy = actor;
  pin.officialVersion = approvedVersion;
  pin.status = "effective";
  if (pin.drift === "newer-published") pin.drift = "current";
  recordAudit({
    actor,
    actorType: "human",
    action: "APPROVE",
    entity: "Guideline",
    entityId: pinId,
    detail: `Approved pin ${pin.id} at official version ${approvedVersion}`,
  });
  store.persist();
  return { ok: true, pin };
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ");
}

function versionTokens(text: string): string[] {
  const out: string[] = [];
  const re =
    /\b(?:v(?:ersion)?\s*)?(\d+\.\d+(?:\.\d+)?)|\bRevision\s+(\d+)\b/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    out.push(m[1] || `Revision ${m[2]}`);
  }
  return out;
}

function versionRank(v: string): number[] {
  return (v.match(/\d+/g) ?? []).map(Number);
}

function comparableVersion(v: string): boolean {
  const t = v.trim();
  return /^Revision\s+\d+$/i.test(t) || /^\d+\.\d+/.test(t);
}

function isNewerVersion(remote: string, pinned: string): boolean {
  if (!comparableVersion(pinned) || !comparableVersion(remote)) return false;
  const a = versionRank(remote);
  const b = versionRank(pinned);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d > 0) return true;
    if (d < 0) return false;
  }
  return false;
}

/** eCTD container versions that appear on every FDA listing page. */
const CONTAINER_VERSIONS = new Set(["3.2.2", "3.2", "4.0"]);

function detectRemoteVersion(plain: string, pin: RegulatoryPin): string | undefined {
  const needle = pin.watchTitleNeedle.toLowerCase();
  const idx = plain.toLowerCase().indexOf(needle);
  const pinnedNorm = pin.officialVersion.toLowerCase();
  if (idx < 0) return undefined;
  const around = plain.slice(Math.max(0, idx - 40), idx + 280);
  if (around.toLowerCase().includes(pinnedNorm)) return pin.officialVersion;
  if (plain.toLowerCase().includes(pinnedNorm)) return pin.officialVersion;
  const after = plain.slice(idx, idx + 160);
  const tokens = versionTokens(after).filter(
    (t) =>
      !CONTAINER_VERSIONS.has(t) &&
      t.toLowerCase() !== pinnedNorm &&
      !/^20\d{2}/.test(t)
  );
  return tokens.find((t) => isNewerVersion(t, pin.officialVersion));
}

async function fetchListing(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(8000),
      headers: {
        Accept: "text/html,application/xhtml+xml",
        "User-Agent": "eCTD-pin-watch/1.0 (internal regulatory library check)",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const text = await res.text();
    return stripHtml(text.slice(0, 400_000));
  } catch {
    return null;
  }
}

export async function watchOfficialPins(actor: string): Promise<{
  checked: number;
  drifted: number;
  unreachable: number;
  newChanges: number;
}> {
  const now = new Date().toISOString();
  const byUrl = new Map<string, RegulatoryPin[]>();
  for (const pin of store.regulatoryPins) {
    if (pin.status === "superseded") continue;
    const list = byUrl.get(pin.watchUrl) ?? [];
    list.push(pin);
    byUrl.set(pin.watchUrl, list);
  }

  let drifted = 0;
  let unreachable = 0;
  let newChanges = 0;

  for (const [url, pins] of byUrl) {
    const plain = await fetchListing(url);
    for (const pin of pins) {
      pin.lastCheckedAt = now;
      if (!plain) {
        pin.drift = "unreachable";
        unreachable += 1;
        continue;
      }
      const remote = detectRemoteVersion(plain, pin);
      pin.lastRemoteVersion = remote;
      let drift: RegulatoryPinDrift = "unchecked";
      if (!remote) {
        drift = "unchecked";
      } else if (
        remote.toLowerCase() === pin.officialVersion.toLowerCase() ||
        !isNewerVersion(remote, pin.officialVersion)
      ) {
        drift = "current";
      } else {
        drift = "newer-published";
        drifted += 1;
        const changeId = `gc-pin-${pin.id}-${remote.replace(/\s+/g, "")}`;
        if (!store.guidelineChanges.some((g) => g.id === changeId)) {
          store.guidelineChanges = [
            {
              id: changeId,
              title: `${pin.authority} ${pin.title} ${remote} published (pinned ${pin.officialVersion})`,
              authority: pin.authority,
              changeType: "revised",
              publishedAt: now.slice(0, 10),
              affectedSections: pin.ctdSections,
              affectedPrograms: store.programs.map((p) => p.id),
              impact: pin.feeds.includes("package") ? "high" : "medium",
              summary: `Watch of ${url} found ${remote} near “${pin.watchTitleNeedle}”. Pinned approved version remains ${pin.officialVersion} until a human promotes the pin. Do not auto-rewrite in-flight dossiers.`,
              pinId: pin.id,
            },
            ...store.guidelineChanges,
          ];
          newChanges += 1;
        }
      }
      pin.drift = drift;
    }
  }

  recordAudit({
    actor,
    actorType: "system",
    action: "VERIFY",
    entity: "Guideline",
    entityId: "pin-watch",
    detail: `Official pin watch: ${store.regulatoryPins.length} pins · ${drifted} newer · ${unreachable} unreachable · ${newChanges} change(s)`,
    modelVersion: "pin-watch@2026.08",
  });
  store.persist();
  return {
    checked: store.regulatoryPins.length,
    drifted,
    unreachable,
    newChanges,
  };
}
