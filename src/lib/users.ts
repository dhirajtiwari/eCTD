import type { ReviewTier } from "./types";

export interface AppUser {
  id: string;
  name: string;
  role: string;
  initials: string;
  org: string;
  defaultTier?: ReviewTier;
}

export const USERS: AppUser[] = [
  {
    id: "u-priya",
    name: "Priya Shah",
    role: "Regulatory Medical Writer",
    initials: "PS",
    org: "Aether Bio",
    defaultTier: "author",
  },
  {
    id: "u-daniel",
    name: "Daniel Okonkwo",
    role: "CMC Author",
    initials: "DO",
    org: "Aether Bio",
    defaultTier: "scientific",
  },
  {
    id: "u-mei",
    name: "Mei Okada",
    role: "Publishing Specialist",
    initials: "MO",
    org: "Aether Bio",
  },
  {
    id: "u-sarah",
    name: "Sarah Chen",
    role: "Regulatory Lead",
    initials: "SC",
    org: "Aether Bio",
    defaultTier: "regulatory_lead",
  },
  {
    id: "u-arjun",
    name: "Arjun Mehta",
    role: "QA / Compliance",
    initials: "AM",
    org: "Aether Bio",
    defaultTier: "signatory",
  },
  {
    id: "u-elena",
    name: "Elena Voss",
    role: "Regulatory Intelligence",
    initials: "EV",
    org: "Aether Bio",
  },
];

export const currentUser = USERS[0];

export const SIGNATURE_MEANINGS = [
  "I have authored this content and confirm accuracy against sources",
  "I have reviewed and approve for package inclusion",
  "I approve as QA for submission readiness",
  "I am the final signatory authorizing inclusion in the eCTD sequence",
] as const;

export function assigneeForTier(tier: ReviewTier): string {
  switch (tier) {
    case "author":
      return "Priya Shah";
    case "qc":
      return "QC Reviewer Queue";
    case "scientific":
      return "Daniel Okonkwo";
    case "regulatory_lead":
      return "Sarah Chen";
    case "qa":
      return "Arjun Mehta";
    case "signatory":
      return "Arjun Mehta (Signatory)";
    default:
      return "Review Queue";
  }
}
