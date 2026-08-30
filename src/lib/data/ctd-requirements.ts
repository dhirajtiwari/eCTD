/**
 * CTD content expectations per section (ICH M4 granularity).
 * Drives drafting content-conformance: required subsection topics a leaf's
 * narrative should cover, and whether the leaf is expected to carry content.
 * Keyword coverage is a heuristic completeness signal, not a semantic grader.
 */

import type { Region } from "@/lib/types";

export interface CtdSectionRequirement {
  /** Topics/subsections the section is expected to address (ICH M4). */
  requiredTopics: string[];
  /** Case-insensitive keywords that evidence each topic is covered. */
  topicKeywords: Record<string, string[]>;
  /** Minimum narrative characters expected for a substantive leaf. */
  minNarrativeChars: number;
  /** Whether tables/data are expected (numeric grounding matters more). */
  expectsData: boolean;
}

export const CTD_REQUIREMENTS: Record<string, CtdSectionRequirement> = {
  "3.2.P.8": {
    requiredTopics: [
      "stability summary and conclusion",
      "post-approval stability protocol and commitment",
      "stability data",
      "storage conditions (Q1A)",
      "primary batches / container-closure",
    ],
    topicKeywords: {
      "stability summary and conclusion": ["shelf life", "shelf-life", "conclusion", "storage condition"],
      "post-approval stability protocol and commitment": ["commitment", "post-approval", "protocol"],
      "stability data": ["batch", "long-term", "accelerated", "time point", "assay", "degradation"],
      "storage conditions (Q1A)": ["25", "60%", "40", "75%", "long-term", "accelerated"],
      "primary batches / container-closure": ["batch", "container", "hdpe", "packag"],
    },
    minNarrativeChars: 500,
    expectsData: true,
  },
  "3.2.P.5.1": {
    requiredTopics: ["specification", "acceptance criteria", "test methods"],
    topicKeywords: {
      specification: ["specification"],
      "acceptance criteria": ["acceptance criteria", "limit", "criteria"],
      "test methods": ["method", "assay", "test", "procedure"],
    },
    minNarrativeChars: 300,
    expectsData: true,
  },
  "3.2.S.4": {
    requiredTopics: ["specification", "analytical procedures", "batch analyses"],
    topicKeywords: {
      specification: ["specification"],
      "analytical procedures": ["analytical", "procedure", "method"],
      "batch analyses": ["batch", "lot", "analysis"],
    },
    minNarrativeChars: 300,
    expectsData: true,
  },
  "2.3": {
    requiredTopics: ["drug substance summary", "drug product summary", "quality conclusion"],
    topicKeywords: {
      "drug substance summary": ["drug substance", "3.2.s"],
      "drug product summary": ["drug product", "3.2.p"],
      "quality conclusion": ["conclusion", "overall", "acceptable"],
    },
    minNarrativeChars: 400,
    expectsData: false,
  },
  "2.5": {
    requiredTopics: [
      "product development rationale",
      "overview of biopharmaceutics",
      "overview of clinical pharmacology",
      "overview of efficacy",
      "overview of safety",
      "benefits and risks conclusions",
    ],
    topicKeywords: {
      "product development rationale": ["indication", "development", "rationale", "class"],
      "overview of biopharmaceutics": ["biopharm", "bioavailab", "food effect", "formulation"],
      "overview of clinical pharmacology": ["pharmacolog", "pk", "pd", "interaction"],
      "overview of efficacy": ["efficacy", "endpoint", "response", "pfs", "hazard"],
      "overview of safety": ["safety", "adverse", "tolerab", "teae"],
      "benefits and risks conclusions": ["benefit", "risk"],
    },
    minNarrativeChars: 500,
    expectsData: false,
  },
  "4.2.3": {
    requiredTopics: ["toxicology summary", "NOAEL / exposure", "safety margins"],
    topicKeywords: {
      "toxicology summary": ["toxic", "study"],
      "NOAEL / exposure": ["noael", "exposure", "dose"],
      "safety margins": ["margin", "safety"],
    },
    minNarrativeChars: 300,
    expectsData: true,
  },
  "5.3.5.1": {
    requiredTopics: ["synopsis", "study design", "efficacy results", "safety results"],
    topicKeywords: {
      synopsis: ["synopsis", "study identifier", "title"],
      "study design": ["randomi", "design", "arm", "double-blind", "placebo"],
      "efficacy results": ["efficacy", "primary endpoint", "response", "p ="],
      "safety results": ["adverse", "safety", "discontinuation"],
    },
    minNarrativeChars: 400,
    expectsData: true,
  },
  "5.3.5.3": {
    requiredTopics: ["integrated efficacy", "integrated safety"],
    topicKeywords: {
      "integrated efficacy": ["ise", "integrated", "efficacy", "pool"],
      "integrated safety": ["iss", "safety", "pool", "adverse"],
    },
    minNarrativeChars: 300,
    expectsData: true,
  },
  "1.2": {
    requiredTopics: [
      "application identification",
      "sequence contents",
      "virus-scan statement",
      "regulatory and technical contacts",
    ],
    topicKeywords: {
      "application identification": ["application", "sequence", "nda", "bla", "maa", "ind"],
      "sequence contents": ["module", "sequence", "contents", "enclosed"],
      "virus-scan statement": ["virus", "scan", "antivirus"],
      "regulatory and technical contacts": ["point of contact", "contact", "email"],
    },
    minNarrativeChars: 200,
    expectsData: false,
  },
  "1.14.1": {
    requiredTopics: ["product identification", "dosage form"],
    topicKeywords: {
      "product identification": ["proprietary", "established name", "invented name", "inn"],
      "dosage form": ["dosage", "strength", "tablet", "injection", "capsule"],
    },
    minNarrativeChars: 250,
    expectsData: false,
  },
  "2.4": {
    requiredTopics: ["nonclinical overview", "safety margins"],
    topicKeywords: {
      "nonclinical overview": ["nonclinical", "toxicology", "pharmacology"],
      "safety margins": ["noael", "margin", "exposure"],
    },
    minNarrativeChars: 300,
    expectsData: false,
  },
  "3.2.P.3.3": {
    requiredTopics: ["process description", "controls"],
    topicKeywords: {
      "process description": ["manufactur", "process", "batch"],
      controls: ["control", "in-process", "parameter"],
    },
    minNarrativeChars: 300,
    expectsData: false,
  },
};

const REGIONAL_TOPICS: Partial<
  Record<string, Partial<Record<Region, CtdSectionRequirement>>>
> = {
  "1.14.1": {
    FDA: {
      requiredTopics: ["USPI / PLR structure"],
      topicKeywords: {
        "USPI / PLR structure": ["uspi", "highlights", "prescribing information", "plr"],
      },
      minNarrativeChars: 250,
      expectsData: false,
    },
    EMA: {
      requiredTopics: ["SmPC / QRD structure"],
      topicKeywords: {
        "SmPC / QRD structure": ["smpc", "qrd", "package leaflet", "pil"],
      },
      minNarrativeChars: 250,
      expectsData: false,
    },
    MHRA: {
      requiredTopics: ["UK product information"],
      topicKeywords: {
        "UK product information": ["smpc", "uk", "pil", "label"],
      },
      minNarrativeChars: 250,
      expectsData: false,
    },
  },
  "1.2": {
    FDA: {
      requiredTopics: ["FDA ESG / NDA identification"],
      topicKeywords: {
        "FDA ESG / NDA identification": ["nda", "bla", "esg", "fda", "505"],
      },
      minNarrativeChars: 200,
      expectsData: false,
    },
    EMA: {
      requiredTopics: ["EU application form"],
      topicKeywords: {
        "EU application form": ["eaf", "maa", "ema", "cap", "spor"],
      },
      minNarrativeChars: 200,
      expectsData: false,
    },
    PMDA: {
      requiredTopics: ["Japan Module 1 identification"],
      topicKeywords: {
        "Japan Module 1 identification": ["pmda", "jnda", "japan", "jp"],
      },
      minNarrativeChars: 200,
      expectsData: false,
    },
  },
};

export function requirementFor(
  section: string,
  regions?: Region[]
): CtdSectionRequirement | undefined {
  const base = CTD_REQUIREMENTS[section];
  if (!base) return undefined;
  if (!regions?.length) return base;

  const extraTopics: string[] = [];
  const extraKeywords: Record<string, string[]> = {};
  for (const region of regions) {
    const pack = REGIONAL_TOPICS[section]?.[region];
    if (!pack) continue;
    extraTopics.push(...pack.requiredTopics);
    Object.assign(extraKeywords, pack.topicKeywords);
  }
  if (!extraTopics.length) return base;
  return {
    ...base,
    requiredTopics: [...base.requiredTopics, ...extraTopics],
    topicKeywords: { ...base.topicKeywords, ...extraKeywords },
  };
}
