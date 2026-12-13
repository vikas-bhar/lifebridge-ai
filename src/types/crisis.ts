/**
 * LIFEBridge AI — shared domain types.
 *
 * The Gemini JSON schema surface is deliberately free of any contact/resource
 * NUMBER fields: the model may only emit resource *categories* (keys), and every
 * phone number is merged in from the hardcoded directory (emergencyDirectory.ts).
 * This makes fabricated numbers structurally impossible.
 */

export type UrgencyLevel = "CRITICAL" | "HIGH" | "MODERATE" | "LOW";

export type IncidentCategory =
  | "FLOOD"
  | "ACCIDENT"
  | "MEDICAL"
  | "FIRE"
  | "ELECTRIC"
  | "STRUCTURAL"
  | "MISSING_PERSON"
  | "FOOD_SHORTFAGE"
  | "OTHER";

/** Verified helpline categories (keys, never numbers). Mapped in emergencyDirectory.ts. */
export type ResourceCategory =
  | "general"
  | "disaster"
  | "medical"
  | "childline"
  | "highway"
  | "women";

export type DetectedLanguage = "en" | "hi" | "hinglish" | "unknown";

export interface ActionStep {
  step: number;
  text: string;
}

/** Exactly what Gemini / the offline engine returns — no phone numbers or addresses. */
export interface GeminiTriage {
  urgency: UrgencyLevel;
  category: IncidentCategory;
  detected_language: DetectedLanguage;
  summary: string;
  risks: string[];
  action_steps: ActionStep[];
  resource_categories: ResourceCategory[];
}

export interface VerifiedResource {
  label: string;
  number: string;
  kind: "emergency" | "helpline" | "hospital" | "shelter";
  note?: string;
}

export interface Location {
  lat: number;
  lng: number;
}

export interface CrisisAnalysis {
  triage: GeminiTriage;
  /** Merged from the hardcoded directory ONLY — never from the model. */
  resources: VerifiedResource[];
  /** The requested resource keys (for display/debug; numbers come from `resources`). */
  resource_categories: ResourceCategory[];
  mapsUrl: string;
  safetyDisclaimer: string;
  model: string;
  isDemo: boolean;
  location: Location | null;
}