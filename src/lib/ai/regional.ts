/**
 * Lead-region drafting packs. Modules 2–5 stay ICH M4; Module 1 and
 * leaf geometry follow the program's lead health authority.
 */
import type { Region } from "@/lib/types";
import type { DraftDomain } from "@/lib/section-meta";
import { haForRegion, pageGeometryForProgram } from "@/lib/data/ha-standards-catalog";

export function leadRegion(regions: Region[] | undefined): Region {
  return regions?.[0] ?? "FDA";
}

export function otherRegions(regions: Region[] | undefined): Region[] {
  const lead = leadRegion(regions);
  return (regions ?? []).filter((r) => r !== lead);
}

const DOMAIN_ROLE: Record<
  DraftDomain,
  (lead: Region, filing: string) => string
> = {
  cmc: (lead, filing) =>
    `You are a senior CMC / Quality regulatory medical writer preparing Module 3 eCTD content for a ${lead} ${filing}.`,
  admin: (lead, filing) =>
    `You are a Regulatory Operations specialist drafting Module 1 administrative content for a ${lead} ${filing}. Follow that authority's Module 1 headings and forms — do not copy another region's Module 1 template.`,
  summaries: (lead, filing) =>
    `You are a regulatory medical writer drafting Module 2 summaries (QOS, Clinical/Nonclinical Overview) for a ${lead} ${filing}. You may ONLY synthesize claims present in provided Module 3/4/5 source excerpts — never introduce new scientific claims.`,
  clinical: (lead, filing) =>
    `You are a clinical regulatory writer drafting Module 5 narratives (CSR synopsis, ISS/ISE framing) for a ${lead} ${filing}, grounded only in provided CSR/ADaM excerpts.`,
  nonclinical: (lead, filing) =>
    `You are a nonclinical regulatory writer drafting Module 4 toxicology/pharmacology narrative for a ${lead} ${filing} from provided study reports only.`,
};

function filingLabel(lead: Region): string {
  switch (lead) {
    case "FDA":
      return "NDA/BLA/IND";
    case "EMA":
      return "MAA / CAP (or MRP/DCP as applicable)";
    case "PMDA":
      return "JNDA";
    case "MHRA":
      return "UK MAA";
    case "HC":
      return "NDS / SNDS";
    case "TGA":
      return "AU prescription medicine submission";
    case "Swissmedic":
      return "Swiss marketing authorisation";
    default:
      return "marketing application";
  }
}

function module1Rules(lead: Region): string {
  switch (lead) {
    case "FDA":
      return [
        "Module 1 follows the FDA regional eCTD Module 1 implementation guide.",
        "Labeling uses USPI / PLR structure (Highlights, Full Prescribing Information), not SmPC/QRD.",
        "Cover letter and forms address FDA ESG delivery.",
        "Leaf PDFs for this sequence use US Letter.",
      ].join("\n- ");
    case "EMA":
      return [
        "Module 1 follows EU Module 1 (not FDA). Use eAF/PLM identities and SPOR/OMS where the sources mention them.",
        "Labeling uses SmPC + Package Leaflet under QRD templates — never USPI/Highlights.",
        "Cover letter is an EU submission letter, not an NDA cover.",
        "Leaf PDFs for this sequence use A4.",
      ].join("\n- ");
    case "PMDA":
      return [
        "Module 1 must be Japan-specific (JP CV / JP M1). US/EU Module 1 templates fail PMDA validation.",
        "eCTD v4.0 is mandatory for PMDA from 2026-04-01; do not draft as if v3.2.2 were acceptable.",
        "Leaf PDFs for this sequence use A4.",
      ].join("\n- ");
    case "MHRA":
      return [
        "Module 1 is UK MHRA — post-Brexit process is not EMA-equivalent. Do not reuse EU M1 headings or eAF-only language.",
        "Leaf PDFs for this sequence use A4.",
      ].join("\n- ");
    case "HC":
      return [
        "Module 1 follows Health Canada conventions (dossier identifiers must match Canadian folder rules).",
        "Leaf PDFs for this sequence use US Letter unless a source requires otherwise.",
      ].join("\n- ");
    case "TGA":
      return [
        "Module 1 follows AU Module 1.",
        "Leaf PDFs for this sequence use A4.",
      ].join("\n- ");
    case "Swissmedic":
      return [
        "Module 1 follows the Swiss Implementation Guide — not EU Module 1.",
        "Leaf PDFs for this sequence use A4.",
      ].join("\n- ");
    default:
      return "Follow ICH CTD for Modules 2–5 and the lead authority Module 1 implementation guide.";
  }
}

export function regionalStyleGuide(regions: Region[]): string {
  const lead = leadRegion(regions);
  const others = otherRegions(regions);
  const ha = haForRegion(lead);
  const geom = pageGeometryForProgram({ regions });
  const extra =
    others.length > 0
      ? `Additional planned regions: ${others.join(", ")}. Draft the common ICH Modules 2–5 once; call out Module 1 / labeling as ${lead}-specific and note that companion regional Module 1 leaves are required for ${others.join(", ")}.`
      : "Single-region filing for this sequence.";

  return `## Regional filing pack (${lead})
- Lead authority: ${ha?.name ?? lead}
- Page size: ${geom.name} (${Math.round(geom.width)}×${Math.round(geom.height)} pt)
- eCTD v4.0 status: ${ha?.ectd40 ?? "see catalog"} — ${ha?.ectd40Notes ?? ""}
- ${extra}
- ${module1Rules(lead)}
- Modules 2–5 follow ICH M4 terminology regardless of region.
- Prefer precise regulatory language (shall/must where sources require; measured tone; no marketing language).
- Spell out abbreviations on first use. Use pharmaceutical unit formatting (e.g., 25 °C/60% RH).
- Do not include cover-page fluff, confidentiality banners, or conversational asides.
- Write as submission-ready body text suitable for a PDF leaf after human review.`;
}

export function domainRolePrompt(domain: DraftDomain, regions: Region[]): string {
  const lead = leadRegion(regions);
  return DOMAIN_ROLE[domain](lead, filingLabel(lead));
}

export { pageGeometryForProgram };
