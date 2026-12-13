/**
 * LIFEBridge AI — deterministic India emergency & relief directory.
 *
 * SINGLE SOURCE OF TRUTH for every phone number and resource label. The Gemini
 * model never produces these; the analyze route merges them by incidentCategory.
 * Change a number here, never in a component.
 */

import type {
  CrisisAnalysis,
  GeminiTriage,
  IncidentCategory,
  Location,
  VerifiedResource,
} from "@/types/crisis";

/** The canonical, hardcoded India directory. */
export const DIRECTORY: readonly VerifiedResource[] = [
  { label: "National Emergency", number: "112", kind: "emergency", note: "All emergencies — police, fire, ambulance" },
  { label: "Ambulance", number: "108", kind: "emergency", note: "Free ambulance service" },
  { label: "NDRF", number: "1078", kind: "helpline", note: "National Disaster Response Force" },
  { label: "State Disaster Control Room", number: "1070", kind: "helpline", note: "State disaster management" },
  { label: "Childline", number: "1098", kind: "helpline", note: "Children in need of care and protection" },
  { label: "Police", number: "100", kind: "emergency", note: "Police emergency" },
  { label: "Women Helpline", number: "1091", kind: "helpline", note: "Women in distress" },
] as const;

/** Deterministic lookup: which directory numbers each incident category routes to. */
const NUMBERS_BY_CATEGORY: Record<IncidentCategory, readonly string[]> = {
  FLOOD: ["112", "108", "1078", "1070", "1098"],
  ACCIDENT: ["112", "108", "100"],
  MEDICAL: ["112", "108"],
  FIRE: ["112", "100", "108"],
  ELECTRIC: ["112", "100"],
  STRUCTURAL: ["112", "108", "1078", "100"],
  MISSING_PERSON: ["112", "100", "1098"],
  FOOD_SHORTFAGE: ["112", "1070", "1078"],
  OTHER: ["112", "100", "1091"],
};

const NUMBER_BY_VALUE = new Map(DIRECTORY.map((r) => [r.number, r]));

export function getResourcesForCategory(category: IncidentCategory): VerifiedResource[] {
  const nums = NUMBERS_BY_CATEGORY[category] ?? ["112", "100"];
  return nums
    .map((n) => NUMBER_BY_VALUE.get(n))
    .filter((r): r is VerifiedResource => r !== undefined);
}

export function directoryNumbers(): Set<string> {
  return new Set(DIRECTORY.map((r) => r.number));
}

/**
 * The ONLY place triage output becomes a user-facing resource list.
 * Resources are derived solely from the hardcoded directory keyed by the model's
 * incidentCategory, so a model that hallucinates a phone number/address can never
 * leak one into the UI. Everything else in `triage` passes through untouched.
 */
export function mergeTriageWithDirectory(
  triage: GeminiTriage,
  location: Location | null,
  opts: { isDemo?: boolean; model?: string } = {},
): CrisisAnalysis {
  return {
    triage,
    resources: getResourcesForCategory(triage.incidentCategory),
    mapsUrl: buildMapsUrl(triage.incidentCategory, location),
    safetyDisclaimer: SAFETY_DISCLAIMER,
    model: opts.model ?? MODEL_ID,
    isDemo: opts.isDemo ?? false,
    location,
  };
}

export const SAFETY_DISCLAIMER =
  "AI Triage Estimate — Unverified field data. Confirm locally and call 112 in immediate life-threatening emergencies.";

export const MODEL_ID = "gemini-2.5-flash";

export function mapsQueryFor(category: IncidentCategory): string {
  switch (category) {
    case "MEDICAL":
      return "hospital";
    case "ACCIDENT":
      return "hospital";
    case "FIRE":
      return "fire station";
    case "ELECTRIC":
      return "power station";
    case "STRUCTURAL":
      return "relief shelter";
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
