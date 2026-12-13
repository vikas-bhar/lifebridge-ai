// LIFEBridge AI — plain-language labels and light-theme urgency styles.
// Single source of truth for category/urgency text so cards, history, and the
// result screen never drift apart.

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
  CRITICAL_P1: "Critical · P1",
  HIGH_P2: "High · P2",
  MODERATE_P3: "Moderate · P3",
};

export const LANGUAGE_LABEL: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  hinglish: "Hinglish",
  unknown: "Unknown",
};

/** Compact pill styles for tags/history (light theme). */
export function urgencyPillClasses(urgency: string): string {
  switch (urgency) {
    case "CRITICAL_P1":
      return "bg-rose-100 text-rose-800 ring-rose-200";
    case "HIGH_P2":
      return "bg-amber-100 text-amber-900 ring-amber-200";
    default:
      return "bg-slate-100 text-slate-700 ring-slate-200";
  }
}

/** Strong banner styles for the result hero. */
export function urgencyBannerClasses(urgency: string): string {
  switch (urgency) {
    case "CRITICAL_P1":
      return "border-rose-300 bg-rose-600 text-white";
    case "HIGH_P2":
      return "border-amber-300 bg-amber-500 text-slate-950";
    default:
      return "border-slate-300 bg-slate-100 text-slate-800";
  }
}
