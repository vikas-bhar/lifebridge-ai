// LIFEBridge AI — plain-language labels and urgency styles (light theme).
// Single source of truth for category/urgency/language/resource text so cards,
// history, and the result screen never drift apart.

import type { UrgencyLevel } from "@/types/crisis";

export const CATEGORY_LABEL: Record<string, string> = {
  FLOOD: "Flood",
  ACCIDENT: "Road accident",
  MEDICAL: "Medical",
  FIRE: "Fire",
  ELECTRIC: "Electrical",
  STRUCTURAL: "Structural collapse",
  MISSING_PERSON: "Missing person",
  FOOD_SHORTFAGE: "Food shortage",
  OTHER: "Other / unclassified",
};

export const URGENCY_LABEL: Record<string, string> = {
  CRITICAL: "Critical",
  HIGH: "High",
  MODERATE: "Moderate",
  LOW: "Low",
};

export const LANGUAGE_LABEL: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  hinglish: "Hinglish",
  unknown: "Unknown",
};

export const RESOURCE_CATEGORY_LABEL: Record<string, string> = {
  general: "Emergency (112)",
  disaster: "Disaster (1078)",
  medical: "Ambulance (108)",
  childline: "Childline (1098)",
  highway: "Highway (1033)",
  women: "Women (181)",
};

export function isUrgencyLevel(u: string): u is UrgencyLevel {
  return u === "CRITICAL" || u === "HIGH" || u === "MODERATE" || u === "LOW";
}

/** Compact pill styles for tags/history (light theme). */
export function urgencyPillClasses(urgency: string): string {
  switch (urgency) {
    case "CRITICAL":
      return "bg-rose-100 text-rose-800 ring-rose-200";
    case "HIGH":
      return "bg-amber-100 text-amber-900 ring-amber-200";
    default:
      return "bg-slate-100 text-slate-700 ring-slate-200";
  }
}

/** Strong banner styles for the result hero. */
export function urgencyBannerClasses(urgency: string): string {
  switch (urgency) {
    case "CRITICAL":
      return "border-rose-300 bg-rose-600 text-white";
    case "HIGH":
      return "border-amber-300 bg-amber-500 text-slate-950";
    default:
      return "border-slate-300 bg-slate-100 text-slate-800";
  }
}