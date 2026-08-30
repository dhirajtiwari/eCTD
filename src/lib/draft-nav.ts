import type { SectionStatus } from "./types";

export function pickDraftSection(
  leaves: { section: string; status: SectionStatus }[]
): string {
  const pick =
    leaves.find((l) => l.status === "drafting" || l.status === "flagged") ??
    leaves.find((l) => l.status === "not_started") ??
    leaves[0];
  return pick?.section ?? "3.2.P.8";
}

export function draftHref(programId: string, section: string): string {
  return `/drafting/${encodeURIComponent(section)}?programId=${encodeURIComponent(programId)}`;
}

export const TIER_HELP: Record<string, string> = {
  author: "The writer who generated or edited this leaf.",
  qc: "First quality check — completeness, citations, house style.",
  scientific: "Domain expert (CMC / clinical / nonclinical) verifies claims.",
  regulatory_lead: "Program lead confirms the leaf is ready for QA.",
  qa: "GxP compliance review before the legal signature.",
  signatory: "Meaning-bound e-sign. This is what makes the leaf final.",
};

export const SIGNATURE_MEANING_HELP: Record<string, string> = {
  "I have authored this content and confirm accuracy against sources":
    "Use when you wrote or substantially edited the leaf and checked every claim against the data room.",
  "I have reviewed and approve for package inclusion":
    "Use at a review tier: you are not the author, but you accept the leaf into the sequence.",
  "I approve as QA for submission readiness":
    "QA-only. Confirms Part 11 / Annex 11 process was followed for this leaf.",
  "I am the final signatory authorizing inclusion in the eCTD sequence":
    "Signatory-only. This transition is what sets status to final. Demo MFA is a checkbox, not an IdP.",
};
