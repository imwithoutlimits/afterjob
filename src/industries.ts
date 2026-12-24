/**
 * Server-side industry registry (multi-industry port, Option A).
 * The full catalog (seeds, templates, issue words) lives client-side in
 * js/industries.js; the server only needs the validated id set and the
 * vocabulary used in AI prompts, so a client cannot invent an industry
 * or inject prompt vocabulary through the industry field.
 */
export const INDUSTRY_IDS = [
  "hvac", "plumbing", "electrical", "roofing", "solar", "landscaping",
  "pest", "cleaning", "painting", "dental", "medspa", "chiro", "salon",
  "auto", "vet", "fitness", "restaurant", "other",
] as const;

export type IndustryId = (typeof INDUSTRY_IDS)[number];

export function isIndustryId(v: unknown): v is IndustryId {
  return typeof v === "string" && (INDUSTRY_IDS as readonly string[]).includes(v);
}

const NOUNS: Record<string, { noun: string; jobNoun: string; label: string }> = {
  hvac: { noun: "customer", jobNoun: "job", label: "HVAC company" },
  plumbing: { noun: "customer", jobNoun: "job", label: "plumbing company" },
  electrical: { noun: "customer", jobNoun: "job", label: "electrical contractor" },
  roofing: { noun: "customer", jobNoun: "project", label: "roofing company" },
  solar: { noun: "customer", jobNoun: "project", label: "solar installer" },
  landscaping: { noun: "customer", jobNoun: "service", label: "landscaping company" },
  pest: { noun: "customer", jobNoun: "treatment", label: "pest control company" },
  cleaning: { noun: "customer", jobNoun: "cleaning", label: "cleaning company" },
  painting: { noun: "customer", jobNoun: "project", label: "painting company" },
  dental: { noun: "patient", jobNoun: "visit", label: "dental practice" },
  medspa: { noun: "client", jobNoun: "appointment", label: "med spa" },
  chiro: { noun: "patient", jobNoun: "visit", label: "chiropractic clinic" },
  salon: { noun: "client", jobNoun: "appointment", label: "salon" },
  auto: { noun: "customer", jobNoun: "visit", label: "auto repair shop" },
  vet: { noun: "client", jobNoun: "visit", label: "veterinary clinic" },
  fitness: { noun: "member", jobNoun: "session", label: "fitness studio" },
  restaurant: { noun: "guest", jobNoun: "visit", label: "restaurant" },
  other: { noun: "customer", jobNoun: "job", label: "local service business" },
};

export function industryVocab(id: unknown) {
  return NOUNS[isIndustryId(id) ? id : "other"];
}
