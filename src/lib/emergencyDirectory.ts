/**
 * LIFEBridge AI — deterministic India emergency directory.
 *
 * SINGLE SOURCE OF TRUTH for every phone number. The model never produces
 * numbers; it emits resource CATEGORY keys (general/disaster/medical/childline/
 * highway/women), which are mapped here to the six verified national helplines.
 * Change a number here, never in a component.
 */

import type {
  CrisisAnalysis,
  GeminiTriage,
  IncidentCategory,
  Location,
  ResourceCategory,
  VerifiedResource,
} from "@/types/crisis";

/** The six verified national helplines, keyed by category (keys, never numbers). */
export const RESOURCE_CATEGORY_NUMBERS: Record<ResourceCategory, string> = {
  general: "112",
  disaster: "1078",
  medical: "108",
  childline: "1098",
  highway: "1033",
  women: "181",
};

/** The canonical, hardcoded directory (the six spec numbers). */
export const DIRECTORY: readonly VerifiedResource[] = [
  { label: "National Emergency (112)", number: "112", kind: "emergency", note: "All emergencies — police, fire, ambulance (ERSS)" },
  { label: "Ambulance (108)", number: "108", kind: "emergency", note: "National Ambulance Service" },
  { label: "NDRF / Disaster (1078)", number: "1078", kind: "helpline", note: "National Disaster Response Force" },
  { label: "Childline (1098)", number: "1098", kind: "helpline", note: "Children in need of care and protection" },
  { label: "Highway Helpline (1033)", number: "1033", kind: "helpline", note: "National Highway Accident Helpline" },
  { label: "Women Helpline (181)", number: "181", kind: "helpline", note: "National Women Helpline" },
] as const;

const NUMBER_BY_VALUE = new Map(DIRECTORY.map((r) => [r.number, r]));

/** Incident category → resource categories it routes to. */
const RESOURCE_CATEGORIES_FOR_CATEGORY: Record<IncidentCategory, ResourceCategory[]> = {
  FLOOD: ["general", "disaster", "childline"],
  ACCIDENT: ["general", "medical", "highway"],
  MEDICAL: ["general", "medical"],
  FIRE: ["general", "disaster"],
  ELECTRIC: ["general"],
  STRUCTURAL: ["general", "disaster"],
  MISSING_PERSON: ["general", "childline"],
  FOOD_SHORTFAGE: ["general", "disaster"],
  OTHER: ["general"],
};

/** Deterministic map: resource categories → directory entries (deduped, order-stable). */
export function getResourcesForResourceCategories(cats: readonly ResourceCategory[]): VerifiedResource[] {
  const seen = new Set<string>();
  const out: VerifiedResource[] = [];
  for (const c of cats) {
    const entry = NUMBER_BY_VALUE.get(RESOURCE_CATEGORY_NUMBERS[c]);
    if (entry && !seen.has(entry.number)) {
      seen.add(entry.number);
      out.push(entry);
    }
  }
  return out;
}

/** Deterministic map: incident category → directory entries. */
export function getResourcesForCategory(category: IncidentCategory): VerifiedResource[] {
  return getResourcesForResourceCategories(RESOURCE_CATEGORIES_FOR_CATEGORY[category] ?? ["general"]);
}

export function directoryNumbers(): Set<string> {
  return new Set(DIRECTORY.map((r) => r.number));
}

export const SAFETY_DISCLAIMER =
  "AI Triage Estimate — Unverified field data. Confirm locally and call 112 in immediate life-threatening emergencies.";

export const MODEL_ID = "gemini-4-hydrogen";

/**
 * The ONLY place triage output becomes a user-facing resource list.
 * Resources derive solely from the hardcoded directory via the model's
 * resource_categories (or its category as fallback), so a model that
 * hallucinates a phone number can never leak one into the UI.
 */
export function mergeTriageWithDirectory(
  triage: GeminiTriage,
  location: Location | null,
  opts: { isDemo?: boolean; model?: string } = {},
): CrisisAnalysis {
  const resource_categories: ResourceCategory[] =
    triage.resource_categories && triage.resource_categories.length
      ? triage.resource_categories
      : RESOURCE_CATEGORIES_FOR_CATEGORY[triage.category] ?? ["general"];
  return {
    triage,
    resources: getResourcesForResourceCategories(resource_categories),
    resource_categories,
    mapsUrl: buildMapsUrl(triage.category, location),
    safetyDisclaimer: SAFETY_DISCLAIMER,
    model: opts.model ?? MODEL_ID,
    isDemo: opts.isDemo ?? false,
    location,
  };
}

export function mapsQueryFor(category: IncidentCategory): string {
  switch (category) {
    case "MEDICAL":
    case "ACCIDENT":
      return "hospital";
    case "FIRE":
      return "fire station";
    case "ELECTRIC":
      return "power station";
    case "STRUCTURAL":
    case "FLOOD":
      return "relief shelter";
    default:
      return "nearest hospital relief centre";
  }
}

/** Google Maps universal-search deep link; optionally centred on GPS coordinates. */
export function buildMapsUrl(category: IncidentCategory, location?: Location | null): string {
  const query = mapsQueryFor(category);
  const params = new URLSearchParams();
  params.set("api", "1");
  params.set("query", query);
  if (location && Number.isFinite(location.lat) && Number.isFinite(location.lng)) {
    params.set("center", `${location.lat},${location.lng}`);
    params.set("zoom", "14");
  }
  return `https://www.google.com/maps/search/?${params.toString()}`;
}