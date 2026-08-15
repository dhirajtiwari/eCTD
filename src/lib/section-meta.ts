/** CTD section metadata for multi-domain drafting and TOC titles */

export type DraftDomain =
  | "cmc"
  | "admin"
  | "summaries"
  | "clinical"
  | "nonclinical";

const SECTION_TITLES: Record<string, string> = {
  "1.1": "Forms",
  "1.2": "Cover Letters",
  "1.14.1": "Draft Labeling",
  "2.3": "Quality Overall Summary",
  "2.5": "Clinical Overview",
  "3.2.S": "Drug Substance",
  "3.2.S.4": "Control of Drug Substance",
  "3.2.P.3.3": "Description of Manufacturing Process",
  "3.2.P.5.1": "Specifications",
  "3.2.P.8": "Stability",
  "4.2.3": "Toxicology",
  "5.3.5.1": "Study Reports — Controlled Clinical",
  "5.3.5.3": "ISS / ISE",
};

export function sectionTitle(sectionId: string): string {
  return SECTION_TITLES[sectionId] ?? sectionId;
}

export function inferDomain(sectionId: string): DraftDomain {
  if (sectionId.startsWith("1.")) return "admin";
  if (sectionId.startsWith("2.")) return "summaries";
  if (sectionId.startsWith("3.")) return "cmc";
  if (sectionId.startsWith("4.")) return "nonclinical";
  if (sectionId.startsWith("5.")) return "clinical";
  return "cmc";
}

export function domainLabel(domain: DraftDomain): string {
  const map: Record<DraftDomain, string> = {
    cmc: "Module 3 · CMC Agent",
    admin: "Module 1 · Admin Agent",
    summaries: "Module 2 · Summaries Agent",
    clinical: "Module 5 · Clinical Agent",
    nonclinical: "Module 4 · Nonclinical Agent",
  };
  return map[domain];
}

export function sectionModule(sectionId: string): 1 | 2 | 3 | 4 | 5 {
  const n = Number(sectionId.split(".")[0]);
  if (n >= 1 && n <= 5) return n as 1 | 2 | 3 | 4 | 5;
  return 3;
}
