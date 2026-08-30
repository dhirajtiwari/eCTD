/**
 * Seed register of official documents this product is allowed to run against.
 * Runtime checksums and watch state live on the store copies.
 */
import fs from "fs";
import path from "path";
import { createHash } from "crypto";
import type { RegulatoryPin } from "@/lib/types";

const APPROVED_AT = "2026-08-22";
const APPROVED_BY = "Elena Voss";

function pin(
  row: Omit<
    RegulatoryPin,
    "internalApprovedVersion" | "internalApprovedAt" | "internalApprovedBy" | "status"
  > & { status?: RegulatoryPin["status"] }
): RegulatoryPin {
  return {
    status: "effective",
    internalApprovedVersion: row.officialVersion,
    internalApprovedAt: APPROVED_AT,
    internalApprovedBy: APPROVED_BY,
    ...row,
  };
}

export const REGULATORY_PIN_SEED: RegulatoryPin[] = [
  pin({
    id: "pin-fda-745a-r8",
    title:
      "Providing Regulatory Submissions in Electronic Format — Certain Human Pharmaceutical Product Applications (eCTD Specifications)",
    authority: "FDA",
    kind: "guidance",
    officialVersion: "Revision 8",
    issueDate: "2024-09-01",
    supportBegins: "2017-05-05",
    mandatoryFrom: "2017-05-05",
    sourceUrl: "https://www.fda.gov/media/135373/download",
    watchUrl:
      "https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/electronic-common-technical-document-ectd",
    watchTitleNeedle: "eCTD Guidance",
    localFile: "data/guidance/fda-745a-ectd-specifications-r8.pdf",
    guidanceSourceId: "gdn-fda-745a-r8",
    ctdSections: ["1.2"],
    feeds: ["generate", "package", "validate"],
  }),
  pin({
    id: "pin-fda-pdf-spec",
    title: "Portable Document Format (PDF) Specifications",
    authority: "FDA",
    kind: "technical-spec",
    officialVersion: "4.1",
    issueDate: "2016-09-14",
    supportBegins: "2017-05-05",
    sourceUrl: "https://www.fda.gov/media/76797/download",
    watchUrl:
      "https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v322-and-regional-m1",
    watchTitleNeedle: "Portable Document Format (PDF) Specifications",
    localFile: "data/guidance/fda-portable-document-format-specifications.pdf",
    guidanceSourceId: "gdn-fda-pdf-spec",
    ctdSections: ["All"],
    feeds: ["pdf-check", "package", "generate"],
  }),
  pin({
    id: "pin-fda-file-formats",
    title: "Specifications for File Format Types Using eCTD Specifications",
    authority: "FDA",
    kind: "technical-spec",
    officialVersion: "9.3",
    issueDate: "2025-08-20",
    supportBegins: "2017-05-05",
    sourceUrl: "https://www.fda.gov/media/85816/download",
    watchUrl:
      "https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v322-and-regional-m1",
    watchTitleNeedle: "Specifications for File Format Types Using eCTD Specifications",
    ctdSections: ["All"],
    feeds: ["package", "validate"],
  }),
  pin({
    id: "pin-fda-tcg-v40",
    title: "eCTD v4.0 Technical Conformance Guide",
    authority: "FDA",
    kind: "technical-spec",
    officialVersion: "1.5",
    issueDate: "2026-06-01",
    supportBegins: "2024-09-16",
    sourceUrl: "https://www.fda.gov/media/179700/download",
    watchUrl:
      "https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v40-and-regional-m1",
    watchTitleNeedle: "Technical Conformance Guide",
    localFile: "data/guidance/fda-ectd-v40-tcg.pdf",
    guidanceSourceId: "gdn-fda-tcg-v40",
    ctdSections: ["All", "1.2"],
    feeds: ["generate", "package", "validate"],
  }),
  pin({
    id: "pin-fda-validation-v40",
    title: "Specifications for eCTD v4.0 Validation Criteria",
    authority: "FDA",
    kind: "technical-spec",
    officialVersion: "published",
    issueDate: "2026-06-01",
    supportBegins: "2024-09-16",
    sourceUrl: "https://www.fda.gov/media/179723/download",
    watchUrl:
      "https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/ectd-submission-standards-ectd-v40-and-regional-m1",
    watchTitleNeedle: "Validation Criteria",
    localFile: "data/guidance/fda-ectd-v40-validation-criteria.pdf",
    ctdSections: ["All"],
    feeds: ["validate", "package"],
  }),
  pin({
    id: "pin-ich-ectd-v40-ig",
    title: "ICH eCTD v4.0 Implementation Guide",
    authority: "ICH",
    kind: "technical-spec",
    officialVersion: "1.7",
    issueDate: "2026-06-01",
    sourceUrl:
      "https://ich.org/page/ich-electronic-common-technical-document-ectd-v40",
    watchUrl:
      "https://ich.org/page/ich-electronic-common-technical-document-ectd-v40",
    watchTitleNeedle: "Implementation Guide",
    ctdSections: ["All"],
    feeds: ["package", "validate", "generate"],
  }),
  pin({
    id: "pin-ich-ectd-v40-cv",
    title: "ICH eCTD v4.0 Controlled Vocabulary Package",
    authority: "ICH",
    kind: "cv",
    officialVersion: "1.0.3",
    issueDate: "2026-06-01",
    sourceUrl:
      "https://ich.org/page/ich-electronic-common-technical-document-ectd-v40",
    watchUrl:
      "https://ich.org/page/ich-electronic-common-technical-document-ectd-v40",
    watchTitleNeedle: "Controlled Vocabulary",
    ctdSections: ["All"],
    feeds: ["package", "validate"],
  }),
  pin({
    id: "pin-ich-q1a",
    title: "ICH Q1A(R2) Stability Testing of New Drug Substances and Products",
    authority: "ICH",
    kind: "ich-guideline",
    officialVersion: "Q1A(R2)",
    issueDate: "2003-02-06",
    sourceUrl: "https://www.ich.org/page/quality-guidelines",
    watchUrl: "https://www.ich.org/page/quality-guidelines",
    watchTitleNeedle: "Q1A",
    guidanceSourceId: "gdn-ich-q1a",
    ctdSections: ["3.2.P.8"],
    feeds: ["generate"],
  }),
  pin({
    id: "pin-ich-m4q",
    title: "ICH M4Q — Quality (3.2.P.8 working extract)",
    authority: "ICH",
    kind: "ich-guideline",
    officialVersion: "M4Q(R1)",
    issueDate: "2002-09-12",
    sourceUrl: "https://www.ich.org/page/multidisciplinary-guidelines",
    watchUrl: "https://www.ich.org/page/multidisciplinary-guidelines",
    watchTitleNeedle: "M4Q",
    guidanceSourceId: "gdn-ich-m4q-p8",
    ctdSections: ["3.2.P.8", "2.3"],
    feeds: ["generate"],
  }),
  pin({
    id: "pin-ich-m4e",
    title: "ICH M4E — Clinical Overview (2.5 working extract)",
    authority: "ICH",
    kind: "ich-guideline",
    officialVersion: "M4E(R2)",
    issueDate: "2016-06-15",
    sourceUrl: "https://www.ich.org/page/multidisciplinary-guidelines",
    watchUrl: "https://www.ich.org/page/multidisciplinary-guidelines",
    watchTitleNeedle: "M4E",
    guidanceSourceId: "gdn-ich-m4e-25",
    ctdSections: ["2.5"],
    feeds: ["generate"],
  }),
  pin({
    id: "pin-ich-e3",
    title: "ICH E3 Structure and Content of Clinical Study Reports",
    authority: "ICH",
    kind: "ich-guideline",
    officialVersion: "E3",
    issueDate: "1995-11-30",
    sourceUrl: "https://www.ich.org/page/efficacy-guidelines",
    watchUrl: "https://www.ich.org/page/efficacy-guidelines",
    watchTitleNeedle: "E3",
    guidanceSourceId: "gdn-ich-e3",
    ctdSections: ["5.3.5.1", "2.5"],
    feeds: ["generate"],
  }),
  pin({
    id: "pin-cfr-31450",
    title: "21 CFR 314.50 Content and format of an NDA",
    authority: "FDA",
    kind: "guidance",
    officialVersion: "21 CFR 314.50",
    issueDate: "2016-01-01",
    sourceUrl:
      "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-D/part-314/subpart-B/section-314.50",
    watchUrl:
      "https://www.ecfr.gov/current/title-21/chapter-I/subchapter-D/part-314/subpart-B/section-314.50",
    watchTitleNeedle: "314.50",
    guidanceSourceId: "gdn-fda-21cfr-31450",
    ctdSections: ["1.2", "2.5", "3.2.P.8"],
    feeds: ["generate"],
  }),
];

export function fileSha256(relPath: string): string | undefined {
  try {
    const abs = path.isAbsolute(relPath)
      ? relPath
      : path.join(process.cwd(), relPath);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) return undefined;
    return createHash("sha256").update(fs.readFileSync(abs)).digest("hex");
  } catch {
    return undefined;
  }
}

export function attachPinChecksums(pins: RegulatoryPin[]): RegulatoryPin[] {
  return pins.map((p) => {
    const sum = p.localFile ? fileSha256(p.localFile) : p.checksumSha256;
    return sum ? { ...p, checksumSha256: sum } : p;
  });
}

/** Refresh catalog identity; keep watch + approval state from a hydrated store. */
export function mergeRegulatoryPins(existing: RegulatoryPin[]): RegulatoryPin[] {
  const seeded = attachPinChecksums(REGULATORY_PIN_SEED.map((p) => ({ ...p })));
  const byId = new Map(existing.map((p) => [p.id, p]));
  const out: RegulatoryPin[] = [];
  for (const seed of seeded) {
    const prev = byId.get(seed.id);
    if (!prev) {
      out.push(seed);
      continue;
    }
    out.push({
      ...seed,
      status: prev.status === "superseded" ? prev.status : seed.status,
      internalApprovedAt: prev.internalApprovedAt ?? seed.internalApprovedAt,
      internalApprovedBy: prev.internalApprovedBy ?? seed.internalApprovedBy,
      internalApprovedVersion:
        prev.internalApprovedVersion || seed.internalApprovedVersion,
      lastCheckedAt: prev.lastCheckedAt,
      lastRemoteVersion: prev.lastRemoteVersion,
      drift: prev.drift ?? "unchecked",
      checksumSha256: seed.checksumSha256 ?? prev.checksumSha256,
    });
    byId.delete(seed.id);
  }
  for (const leftover of byId.values()) out.push(leftover);
  return out;
}
