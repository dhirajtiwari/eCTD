import { z } from "zod";

/**
 * OpenAI structured outputs require every property key to appear in `required`.
 * Prefer `.nullable()` over `.optional()` for optional-ish fields.
 */

export const ProvenanceSchema = z.object({
  sourceId: z
    .string()
    .describe("Must be an ID from the provided source list only"),
  page: z
    .number()
    .int()
    .nullable()
    .describe("Page number if known, else null"),
  paragraph: z
    .string()
    .nullable()
    .describe("Paragraph or section marker if known, else null"),
  datasetId: z
    .string()
    .nullable()
    .describe("Dataset ID for numeric claims if applicable, else null"),
  /** Exact contiguous quote copied from the source excerpt (required for traceability) */
  quote: z
    .string()
    .describe(
      "Verbatim contiguous snippet copied from the source text that supports the claim (min ~20 chars when possible)"
    ),
  claimSupported: z
    .string()
    .describe("Short phrase from the draft paragraph this citation supports"),
  confidence: z.enum(["high", "medium", "low"]),
});

export const DraftParagraphSchema = z.object({
  markdown: z
    .string()
    .describe(
      "Well-structured CTD narrative in Markdown (##/### headings, bullets, **emphasis**). No invented numbers."
    ),
  confidence: z.enum(["high", "medium", "low"]),
  provenance: z
    .array(ProvenanceSchema)
    .min(1)
    .describe("At least one citation for every substantive claim"),
});

export const AbstentionSchema = z.object({
  reason: z.string(),
  claimAttempted: z
    .string()
    .nullable()
    .describe("The claim that was withheld, or null"),
});

export const SpecialistDraftSchema = z.object({
  sectionHeading: z
    .string()
    .describe("CTD section number and official title, e.g. '3.2.P.8 Stability'"),
  executiveLead: z
    .string()
    .nullable()
    .describe("Optional one-sentence scope statement, or null"),
  paragraphs: z
    .array(DraftParagraphSchema)
    .min(1)
    .max(16)
    .describe("Ordered narrative blocks for the submission leaf"),
  includeProgrammaticTable: z
    .boolean()
    .describe(
      "True if a validated numeric/stability/spec table should be inserted from the data pipeline (never invent table cells)"
    ),
  tableCaption: z
    .string()
    .nullable()
    .describe("Caption if includeProgrammaticTable is true, else null"),
  abstentions: z
    .array(AbstentionSchema)
    .describe(
      "Claims that cannot be supported from sources — do not write them in paragraphs"
    ),
  formattingNotes: z
    .string()
    .nullable()
    .describe(
      "Brief note on ICH and regional (FDA/EMA/PMDA/MHRA/HC) style choices and requirement IDs applied, or null"
    ),
});

export type SpecialistDraftLLM = z.infer<typeof SpecialistDraftSchema>;

export const CriticLLMSchema = z.object({
  overallConfidence: z.enum(["high", "medium", "low", "abstain"]),
  passed: z.boolean(),
  findings: z.array(
    z.object({
      severity: z.enum(["pass", "warn", "fail"]),
      message: z.string(),
      relatedSourceIds: z
        .array(z.string())
        .nullable()
        .describe("Related source IDs or null"),
    })
  ),
  unsupportedClaims: z
    .array(z.string())
    .describe("Any claims in the draft not supported by sources"),
  recommendedEdits: z
    .array(z.string())
    .nullable()
    .describe("Suggested edits or null"),
});

export type CriticLLM = z.infer<typeof CriticLLMSchema>;
