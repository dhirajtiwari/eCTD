/**
 * Versioned health-authority eCTD standards catalog.
 * Reviewed against public FDA / EMA / ICH / PMDA / HC sources as of 2026-08-22.
 *
 * Dates are planning signals from official pages and should be re-verified
 * against primary notices before customer commitments.
 */

export type HaCode =
  | "FDA"
  | "EMA"
  | "PMDA"
  | "HC"
  | "MHRA"
  | "TGA"
  | "Swissmedic"
  | "ICH";

export type EctdVersionSupport = "required" | "optional" | "accepted" | "pilot" | "not_yet";

export interface HaStandardEntry {
  authority: HaCode;
  name: string;
  ectd322: EctdVersionSupport;
  ectd40: EctdVersionSupport;
  ectd40Notes: string;
  module1: string;
  validationPack: string;
  validationPackDate?: string;
  cvPackage?: string;
  implementationGuide?: string;
  gateway: string;
  pageSize: "US Letter" | "A4" | "region-specific";
  forwardCompatibility?: string;
  /** Latest AI-for-regulatory directive from this authority, if any (STD-02). */
  aiDirective?: string;
  primaryUrl: string;
  lastReviewed: string;
}

export const CATALOG_REVIEW_DATE = "2026-08-30";

export const ICH_ECTD_V4 = {
  name: "ICH eCTD v4.0",
  implementationGuidePackage:
    "v1.7 (endorsed June 2026; FDA date-support for prior IG began 2025-02-21)",
  controlledVocabularyPackage: "ICH eCTD v4.0 CV Package v1.0.3 (endorsed June 2026)",
  fileFormatSpec: "eCTD File Format Specifications v9.2",
  m8SupportPackageUpdate: "ICH M8 updated support package published 2026-07-30",
  url: "https://ich.org/page/ich-electronic-common-technical-document-ectd-v40",
};

export const HA_STANDARDS: HaStandardEntry[] = [
  {
    authority: "ICH",
    name: "International Council for Harmonisation",
    ectd322: "accepted",
    ectd40: "accepted",
    ectd40Notes:
      "M8 eCTD v4.0 IG v1.7 + CV v1.0.3 + schema. Support package updated July 2026.",
    module1: "Regional — ICH covers Modules 2–5 common content",
    validationPack: "ICH eCTD v4.0 validation criteria (regional packs complement)",
    cvPackage: ICH_ECTD_V4.controlledVocabularyPackage,
    implementationGuide: ICH_ECTD_V4.implementationGuidePackage,
    gateway: "N/A (standard owner)",
    pageSize: "region-specific",
    primaryUrl: ICH_ECTD_V4.url,
    lastReviewed: CATALOG_REVIEW_DATE,
  },
  {
    authority: "FDA",
    name: "U.S. Food and Drug Administration (CDER/CBER)",
    ectd322: "accepted",
    ectd40: "optional",
    ectd40Notes:
      "New NDA/BLA/ANDA/IND/MF accepted in v4.0 since 2024-09-16. Forward compatibility with v3 sequences is NOT available. FDA will give advance notice before v4-only.",
    module1: "FDA Regional eCTD v4.0 Module 1 Implementation Guide (updated 2025-10-20)",
    validationPack:
      "Specifications for eCTD Validation Criteria (v3.2.2 PDF 4.5 dated 2025-10-20; v4.0 criteria published separately)",
    validationPackDate: "2025-10-20",
    cvPackage: "ICH CV Package v1.0.3 (FDA date-support for CV began 2025-02-21)",
    implementationGuide: "ICH IG Package v1.7 + FDA regional M1 IG",
    gateway: "FDA Electronic Submissions Gateway (ESG)",
    pageSize: "US Letter",
    forwardCompatibility:
      "Not available. Only new applications may start in v4.0; existing v3.2.2 lifecycles stay on v3 until FDA enables FC.",
    aiDirective:
      "Draft guidance 'Considerations for the Use of AI to Support Regulatory Decision-Making for Drug and Biological Products' (FDA-2024-D-4689, Jan 2025): 7-step risk-based credibility framework; model risk = influence x consequence. Verify finalization before filing.",
    primaryUrl:
      "https://www.fda.gov/drugs/electronic-regulatory-submission-and-review/electronic-common-technical-document-ectd",
    lastReviewed: CATALOG_REVIEW_DATE,
  },
  {
    authority: "EMA",
    name: "European Medicines Agency (CAP)",
    ectd322: "accepted",
    ectd40: "optional",
    ectd40Notes:
      "Optional new CAP MAA in v4.0 from 2025-12-22. EU Validation Criteria v1.1 (2026-03-13) applicable from 2026-07-15. Strongly recommended from Q1 2027; mandatory new CAP MAA from Q1 2028 (EMA eSubmission). MRP/DCP/NP rules still expanding.",
    module1: "EU Module 1 + eAF/PLM portal; SPOR/OMS identities required",
    validationPack: "EU eCTD v4.0 Validation Criteria v1.1 (final, March 2026)",
    validationPackDate: "2026-03-13",
    cvPackage: "EU eCTD v4.0 Controlled Vocabularies v3 (Nov 2025) + Genericode",
    implementationGuide: "EU eCTD v4.0 IG draft v1.2 (Oct 2024) + Practical Guidance v1 (Dec 2025)",
    gateway: "EMA eSubmission Gateway / Web Client (delivery file required)",
    pageSize: "A4",
    forwardCompatibility: "CAP forward-compatibility pilot running since March 2026 (technical challenges reported).",
    aiDirective:
      "Reflection paper on the use of AI in the medicinal product lifecycle (EMA/CHMP/CVMP/83833/2023, final Sep 2024): risk-based, human oversight, data governance, transparency. Plus EMA/HMA guiding principles on LLMs in regulatory science.",
    primaryUrl: "https://esubmission.ema.europa.eu/eCTD%20NMV/eCTD.html",
    lastReviewed: CATALOG_REVIEW_DATE,
  },
  {
    authority: "PMDA",
    name: "Japan Pharmaceuticals and Medical Devices Agency",
    ectd322: "accepted",
    ectd40: "required",
    ectd40Notes:
      "Industry/PMDA transition: eCTD v4.0 mandatory from 2026-04-01. Japan-specific Module 1 and JP CV required — US/EU M1 templates fail PMDA validation.",
    module1: "Japan eCTD v4.0 Module 1 IG (JP-specific sections and JP CV)",
    validationPack: "PMDA eCTD v4.0 validation (JP Implementation Guide)",
    cvPackage: "JP Controlled Vocabulary (PMDA)",
    implementationGuide: "ICH eCTD v4.0 IG for Japan (v1.5.0 cited in industry)",
    gateway: "PMDA gateway / regional electronic submission",
    pageSize: "A4",
    primaryUrl: "https://www.pmda.go.jp/",
    lastReviewed: CATALOG_REVIEW_DATE,
  },
  {
    authority: "HC",
    name: "Health Canada",
    ectd322: "required",
    ectd40: "pilot",
    ectd40Notes:
      "eCTD mandatory for many transaction types on v3.2.2. v4.0 Canadian Module 1 TIG historically drafted; treat as pilot/planning until HC notice confirms production acceptance.",
    module1: "Canadian Module 1 (distinct dossier-identifier conventions)",
    validationPack: "Health Canada eCTD validation rules (incl. identifier/folder match)",
    gateway: "CESG / HC electronic filing",
    pageSize: "US Letter",
    primaryUrl:
      "https://www.canada.ca/en/health-canada/services/drugs-health-products/drug-products/applications-submissions/guidance-documents/ectd.html",
    lastReviewed: CATALOG_REVIEW_DATE,
  },
  {
    authority: "MHRA",
    name: "UK Medicines and Healthcare products Regulatory Agency",
    ectd322: "required",
    ectd40: "pilot",
    ectd40Notes:
      "Post-Brexit UK Module 1 and process diverge from EMA. Do not treat as EMA-equivalent. v4.0 follow UK notices independently.",
    module1: "UK Module 1 (MHRA)",
    validationPack: "MHRA eCTD validation (UK)",
    gateway: "MHRA submissions portal",
    pageSize: "A4",
    aiDirective:
      "MHRA AI regulatory strategy + AI Airlock sandbox (2024-2025): pro-innovation, transparency and human-accountability expectations; UK diverges from EMA.",
    primaryUrl: "https://www.gov.uk/government/organisations/medicines-and-healthcare-products-regulatory-agency",
    lastReviewed: CATALOG_REVIEW_DATE,
  },
  {
    authority: "TGA",
    name: "Australian Therapeutic Goods Administration",
    ectd322: "accepted",
    ectd40: "pilot",
    ectd40Notes: "TGA published an ICH eCTD v4.0 implementation plan; technical pilots discussed for 2025–2026.",
    module1: "AU Module 1",
    validationPack: "TGA eCTD / e-submission validation",
    gateway: "TGA electronic submissions",
    pageSize: "A4",
    primaryUrl: "https://www.tga.gov.au/tga-implementation-ich-ectd-v40-specification",
    lastReviewed: CATALOG_REVIEW_DATE,
  },
  {
    authority: "Swissmedic",
    name: "Swiss Agency for Therapeutic Products",
    ectd322: "accepted",
    ectd40: "pilot",
    ectd40Notes:
      "Swiss IG package v1.1 (July 2026). Technical implementation targeted end-2026; go-live during 2027 after pilots. v3.2.2 remains during multi-year transition.",
    module1: "Swiss Module 1 (Swiss IG v1.1)",
    validationPack: "Swissmedic eCTD v4.0 Validation Criteria v1.1",
    cvPackage: "Swiss CV v1.1",
    implementationGuide: "Swiss Implementation Guide v1.1 (July 2026)",
    gateway: "Swissmedic eGov / eCTD channel",
    pageSize: "A4",
    primaryUrl: "https://www.swissmedic.ch/swissmedic/en/home/services/submissions/ectd-v4-0-2.html",
    lastReviewed: CATALOG_REVIEW_DATE,
  },
];

export const PDF_TECHNICAL_BASELINE = {
  pdfVersion: "1.4–1.7",
  fonts: "Fully embedded",
  security: "None (no password/encryption)",
  searchableText: true,
  bookmarks: "Required/strongly expected for documents >5 pages; hierarchy mirrors TOC",
  hyperlinks: "Internal + inter-leaf must resolve after package assembly",
  pathLength: 150,
  leafTitleMax: 512,
  dynamicContent: "No JavaScript, multimedia, 3D",
  fdaPage: "US Letter",
  emaPage: "A4",
};

/** Keywords aligned to ICH eCTD v4.0 document-type style buckets (demo subset) */
export const ICH_V4_KEYWORD_BUCKETS = [
  "admin",
  "quality",
  "nonclinical",
  "clinical",
  "labeling",
  "correspondence",
  "study-report",
  "dataset",
] as const;

export function haForRegion(region: string): HaStandardEntry | undefined {
  return HA_STANDARDS.find((h) => h.authority === region);
}

export type PageSizeName = "US Letter" | "A4";

export interface PageGeometry {
  name: PageSizeName;
  width: number;
  height: number;
  widthIn: number;
  heightIn: number;
  widthMm: number;
  heightMm: number;
}

export const PAGE_GEOMETRY: Record<PageSizeName, PageGeometry> = {
  "US Letter": {
    name: "US Letter",
    width: 612,
    height: 792,
    widthIn: 8.5,
    heightIn: 11,
    widthMm: 215.9,
    heightMm: 279.4,
  },
  A4: {
    name: "A4",
    width: 595.28,
    height: 841.89,
    widthIn: 8.27,
    heightIn: 11.69,
    widthMm: 210,
    heightMm: 297,
  },
};

/** Lead-region page size for common CTD leaves (Modules 2–5 follow the first listed region). */
export function pageGeometryForProgram(program: {
  regions: string[];
}): PageGeometry {
  const lead = program.regions[0] ?? "FDA";
  const ha = haForRegion(lead);
  return ha?.pageSize === "A4" ? PAGE_GEOMETRY.A4 : PAGE_GEOMETRY["US Letter"];
}

export function catalogSummary() {
  return {
    reviewed: CATALOG_REVIEW_DATE,
    ich: ICH_ECTD_V4,
    pdf: PDF_TECHNICAL_BASELINE,
    authorities: HA_STANDARDS,
    disclaimer:
      "Catalog is a planning aid compiled from public HA/ICH pages. Re-verify against primary notices before filing strategy or customer SLAs.",
  };
}
