export type Region = "FDA" | "EMA" | "HC" | "PMDA" | "MHRA" | "TGA" | "Swissmedic";

export type SectionStatus =
  | "not_started"
  | "drafting"
  | "flagged"
  | "in_review"
  | "approved"
  | "final"
  | "published";

export type Confidence = "high" | "medium" | "low" | "abstain";

export type ObligationType = "must" | "shall" | "should" | "may";

export type LifecycleOp = "new" | "replace" | "append" | "delete";

export type ReviewTier =
  | "author"
  | "qc"
  | "scientific"
  | "regulatory_lead"
  | "qa"
  | "signatory";

export interface ProvenanceRef {
  id: string;
  ctdSection: string;
  sourceDoc: string;
  sourceId: string;
  page?: number;
  pageEnd?: number;
  paragraph?: string;
  datasetId?: string;
  confidence: Confidence;
  /** Exact contiguous text from the source document */
  snippet?: string;
  /** Draft claim / phrase this citation supports */
  claimText?: string;
  /** Character offsets into the source full text (for highlight) */
  charStart?: number;
  charEnd?: number;
  /** Draft block that owns this citation */
  blockId?: string;
  /** How well the quote matched source text (0–1) */
  matchScore?: number;
}

export interface SourcePage {
  page: number;
  text: string;
  /** Absolute offset of this page's first char in fullText */
  charOffset: number;
}

export interface Program {
  id: string;
  code: string;
  name: string;
  molecule: string;
  indication: string;
  pathway: string;
  regions: Region[];
  submissionType: string;
  sequence: string;
  ectdVersion: "3.2.2" | "4.0";
  owner: string;
  dueDate: string;
  readiness: number; // checklist-derived 0-100
  status: "on_track" | "at_risk" | "blocked" | "submitted";
  gaps: number;
  flags: number;
  openReviews: number;
  moduleReadiness: {
    m1: number;
    m2: number;
    m3: number;
    m4: number;
    m5: number;
  };
  blockers: string[];
  lastActivity: string;
  studyId?: string;
  plannedSubmitDate?: string;
  createdBy?: string;
  focusModule?: 1 | 2 | 3 | 4 | 5;
}

export type SopAlignment =
  | "stricter"
  | "equal"
  | "looser"
  | "unchecked"
  | "conflict";

export interface SopDocument {
  id: string;
  code: string;
  title: string;
  version: string;
  effectiveDate: string;
  ownerFunction: string;
  status: "draft" | "effective" | "superseded" | "in_review";
  ctdSections: string[];
  body: string;
  alignment: SopAlignment;
  linkedGuidelines: string[];
  lastAlignmentCheck?: string;
  alignmentNotes?: string;
  fileName?: string;
  supersedesId?: string;
}

export interface SopAlignmentFinding {
  id: string;
  sopId: string;
  guidelineTitle: string;
  status: "aligned" | "conflict" | "sop_stale" | "guideline_new";
  detail: string;
  checkedAt: string;
  routedToReview: boolean;
  resolvedAt?: string;
  resolution?: "pending" | "sop_revised" | "acknowledged";
}

export interface SopVersionPin {
  sopId: string;
  code: string;
  version: string;
  alignment: SopAlignment;
}

export interface DossierDocument {
  id: string;
  programId: string;
  title: string;
  type: string;
  version: string;
  uploadedAt: string;
  uploadedBy: string;
  excerpt: string;
  ctdSections: string[];
  fileName?: string;
}

export interface TocLeaf {
  id: string;
  section: string;
  title: string;
  module: 1 | 2 | 3 | 4 | 5;
  status: SectionStatus;
  owner: string;
  dueDate: string;
  lifecycle: LifecycleOp;
  readiness: "complete" | "partial" | "gap" | "na";
  confidence?: Confidence;
  flags: number;
  wordCount?: number;
  lastEdited?: string;
}

export interface RequirementUnit {
  id: string;
  text: string;
  obligation: ObligationType;
  ctdSection: string;
  regionalM1?: string;
  submissionTypes: string[];
  source: string;
  sourceParagraph: string;
  authority: Region | "ICH" | "Internal";
  confidence: number;
  status: "published" | "review_queue" | "superseded";
  drugClasses?: string[];
}

export interface GuidelineChange {
  id: string;
  title: string;
  authority: string;
  changeType: "revised" | "new" | "superseded" | "withdrawn";
  publishedAt: string;
  affectedSections: string[];
  affectedPrograms: string[];
  impact: "high" | "medium" | "low";
  summary: string;
  pinId?: string;
}

/** Controlled pin of an official FDA/ICH document this product is allowed to run against. */
export type RegulatoryPinStatus = "effective" | "superseded" | "draft" | "watch";
export type RegulatoryPinDrift =
  | "current"
  | "newer-published"
  | "unreachable"
  | "unchecked";
export type RegulatoryPinKind =
  | "guidance"
  | "technical-spec"
  | "schema"
  | "cv"
  | "ich-guideline";

export interface RegulatoryPin {
  id: string;
  title: string;
  authority: Region | "ICH" | "Internal";
  kind: RegulatoryPinKind;
  officialVersion: string;
  issueDate: string;
  supportBegins?: string;
  mandatoryFrom?: string;
  sourceUrl: string;
  watchUrl: string;
  /** Phrase on the watch page used to locate the version cell. */
  watchTitleNeedle: string;
  checksumSha256?: string;
  localFile?: string;
  guidanceSourceId?: string;
  status: RegulatoryPinStatus;
  internalApprovedVersion: string;
  internalApprovedAt?: string;
  internalApprovedBy?: string;
  ctdSections: string[];
  feeds: ("generate" | "validate" | "package" | "pdf-check")[];
  lastCheckedAt?: string;
  lastRemoteVersion?: string;
  drift?: RegulatoryPinDrift;
}

/** Immutable copy attached to a Generate event or assembled package. */
export interface RegulatoryPinSnapshot {
  pinId: string;
  title: string;
  officialVersion: string;
  issueDate: string;
  internalApprovedAt?: string;
  internalApprovedBy?: string;
  checksumSha256?: string;
}

export interface DraftBlock {
  id: string;
  type: "narrative" | "table" | "flag" | "heading";
  content: string;
  provenance?: ProvenanceRef[];
  confidence?: Confidence;
  isAi: boolean;
  flagged?: boolean;
  flagReason?: string;
}

/** Traceability edge: draft block claim → source span */
export interface CitationLink {
  id: string;
  blockId: string;
  blockType: DraftBlock["type"];
  draftSnippet: string;
  provenance: ProvenanceRef;
  sourceTitle: string;
  resolved: boolean;
}

export interface ReviewComment {
  id: string;
  reviewId: string;
  author: string;
  text: string;
  createdAt: string;
  resolved?: boolean;
}

export interface ReviewItem {
  id: string;
  programId: string;
  programCode: string;
  section: string;
  title: string;
  tier: ReviewTier;
  assignee: string;
  status: "pending" | "in_progress" | "approved" | "rejected" | "escalated";
  dueDate: string;
  flags: number;
  aiGenerated: boolean;
  confidence: Confidence;
  submittedBy: string;
  submittedAt: string;
  comments?: ReviewComment[];
  signatureMeaning?: string;
  signedAt?: string;
  signedBy?: string;
}

export interface PackageLeafFile {
  section: string;
  title: string;
  module: number;
  lifecycle: LifecycleOp;
  status: SectionStatus;
  file: string;
  checksum: string;
  keyword?: string;
}

export interface EctdPackage {
  application: string;
  programId: string;
  sequence: string;
  ectdVersion: "3.2.2" | "4.0";
  regions: Region[];
  assembledAt: string;
  backbone: string;
  backboneXml: string;
  leaves: PackageLeafFile[];
  validationBlocked: boolean;
  treePreview: string;
  stfXml?: string;
  /** Wired inter-leaf edges with relative package hrefs */
  hyperlinkIndex?: HyperlinkEdge[];
  dossierTocPath?: string;
  /** Official document pins in force when this sequence was assembled. */
  regulatoryPinsUsed?: RegulatoryPinSnapshot[];
  manifest: {
    fileCount: number;
    errorCount: number;
    warningCount: number;
    readyForGateway: boolean;
  };
}

export interface ValidationIssue {
  id: string;
  severity: "error" | "warning" | "info";
  code: string;
  message: string;
  leaf?: string;
  agency: Region;
  category: "xml" | "pdf" | "lifecycle" | "hyperlink" | "naming" | "stf" | "granularity" | "cv";
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  actorType: "human" | "agent" | "system";
  action: string;
  entity: string;
  entityId: string;
  detail: string;
  modelVersion?: string;
  sources?: string[];
  programId?: string;
}

export interface SourceDocument {
  id: string;
  title: string;
  type: string;
  version: string;
  pages: number;
  system: string;
  effectiveDate: string;
  /** Short preview used in lists and prompts */
  excerpt: string;
  /** Full text for highlighting (defaults to joined pages or excerpt) */
  fullText?: string;
  /** Page-segmented content for page navigation + overlay */
  pagesContent?: SourcePage[];
  /**
   * Owning dossier. Product evidence must not leak across programs.
   * Omit for shared company SOPs / generic templates / HA guidance.
   */
  programId?: string;
  /** CTD sections this source may constrain or evidence. */
  ctdSections?: string[];
  /** Issuing body when this is Corpus B (guidance). */
  authority?: Region | "ICH" | "Internal";
}

export interface AgentActivity {
  id: string;
  agent: string;
  status: "running" | "waiting_human" | "complete" | "abstained" | "failed";
  section: string;
  message: string;
  startedAt: string;
}

export interface Commitment {
  id: string;
  programId: string;
  type: "PMR" | "PMC" | "REMS" | "Annual Report" | "IR Response";
  title: string;
  dueDate: string;
  status: "open" | "overdue" | "completed";
  linkedRequirement?: string;
}

/** GAP-10 — Health-authority correspondence as a first-class object (IR/CRL/advice). */
export interface Correspondence {
  id: string;
  programId: string;
  authority: "FDA" | "EMA" | "PMDA" | "HC" | "MHRA" | "TGA" | "Swissmedic";
  type: "Information Request" | "Complete Response Letter" | "Advice Letter" | "Meeting Minutes";
  reference: string;
  subject: string;
  receivedAt: string;
  responseDueAt?: string;
  status: "received" | "in-progress" | "responded" | "closed";
  /** Section(s) the correspondence touches. */
  linkedSections?: string[];
  /** Commitment created from / linked to this correspondence (M2-34). */
  linkedCommitmentId?: string;
}

/** GAP-05 / FDA AI credibility — structured generation event */
export interface GenerationEvent {
  id: string;
  timestamp: string;
  programId: string;
  sectionId: string;
  domain: string;
  modelId: string;
  modelVersion: string;
  couId: string;
  riskClass: "High" | "Medium" | "Low";
  instruction?: string;
  retrievalSourceIds: string[];
  blockCount: number;
  abstentions: string[];
  criticPassed: boolean;
  criticFindings: number;
  humanGateRequired: true;
  rawOutputSummary: string;
  /** Word count of the generated draft (GAP-28 baseline). */
  generatedWordCount?: number;
  /** Percent change from last generate after a human save (GAP-28). */
  humanEditDeltaPct?: number;
  /** M1-17 — SOP versions effective at generate time */
  sopVersionsUsed?: SopVersionPin[];
  /** Official document pins in force when this draft was produced. */
  regulatoryPinsUsed?: RegulatoryPinSnapshot[];
  /** FDA-AI-1 — COU credibility state captured at generate time (AI-06). */
  credibilitySnapshot?: CredibilitySnapshot;
}

/** GAP-27 — Context of Use registry entry */
export interface CouRegistryEntry {
  id: string;
  modelId: string;
  modelVersion: string;
  displayName: string;
  riskClass: "High" | "Medium" | "Low";
  contextOfUse: string;
  status: "Validated" | "Revalidation due" | "Retired" | "Sandbox";
  lastValidated: string;
  regressionSuiteId: string;
  allowedDomains: string[];
  humanApprovalRequired: true;
  /**
   * FDA-AI-1 (Docket FDA-2024-D-4689) risk-based credibility fields.
   * `riskClass` above is derived from influence × consequence via deriveModelRisk().
   */
  questionOfInterest?: string;
  modelInfluence?: RiskLevel;
  decisionConsequence?: RiskLevel;
  credibilityPlan?: CredibilityStep[];
  /** Step 7 — ongoing monitoring / maintenance for adequacy over the lifecycle. */
  lifecycleMonitoring?: string;
  /** EMA-AI-1 — human oversight description for this context of use. */
  humanOversight?: string;
}

export type RiskLevel = "High" | "Medium" | "Low";

/** FDA-AI-1 — one of the 7 credibility-assessment steps for a Context of Use. */
export interface CredibilityStep {
  step: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  name: string;
  status: "complete" | "in-progress" | "not-started";
  note?: string;
  evidenceRef?: string;
}

/** FDA-AI-1 — COU credibility state snapshotted onto a generation event. */
export interface CredibilitySnapshot {
  couId: string;
  modelInfluence: RiskLevel;
  decisionConsequence: RiskLevel;
  derivedRisk: RiskLevel;
  stepsComplete: number;
  totalSteps: number;
  adequacyDetermined: boolean;
}

export interface LeafKeywordAssignment {
  section: string;
  keyword: string;
  cvPackage: string;
  cvVersion: string;
  assignedAt: string;
  assignedBy: string;
}

export interface HyperlinkEdge {
  id: string;
  fromSection: string;
  toSection: string;
  anchor: string;
  status: "ok" | "broken" | "unverified";
  message: string;
  /** Package-relative href after wiring (e.g. ../m3/32p8-stability.pdf#anchor) */
  relativeHref?: string;
}

export interface SequenceRecord {
  programId: string;
  sequence: string;
  submittedAt?: string;
  status: "draft" | "assembled" | "exported" | "submitted";
  ectdVersion: "3.2.2" | "4.0";
  leafCount: number;
  note: string;
}

export interface CumulativeLeafView {
  section: string;
  title: string;
  module: number;
  currentOp: LifecycleOp;
  currentStatus: SectionStatus;
  asAgencySees: "present" | "replaced" | "deleted" | "not_in_sequence";
  priorSequences: string[];
}
