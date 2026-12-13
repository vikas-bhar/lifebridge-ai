// logic.ts — pure, DOM-free business logic shared by the browser, the API route,
// and Node tests. No DOM, no React, no framework: fetch/Web Crypto/TextEncoder
// are available in all three runtimes.
//
// Contains: crisis classification (deterministic bilingual offline rule engine),
// JSON schema sanitizer/allowlist-clampier (HTML/script strip, urgency clamp,
// unknown resource-key rejection), verified helpline mapper (re-exported from
// emergencyDirectory), shareable report formatter, SMS URI builder, phone/file
// validators, and a Web Crypto SHA-256 helper.

import {
  buildMapsUrl,
  DIRECTORY,
  getResourcesForResourceCategories,
  getResourcesForCategory,
  mergeTriageWithDirectory,
  MODEL_ID,
  SAFETY_DISCLAIMER,
} from "./emergencyDirectory";
import type {
  ActionStep,
  DetectedLanguage,
  GeminiTriage,
  IncidentCategory,
  ResourceCategory,
  UrgencyLevel,
} from "../types/crisis";

// Re-export the verified directory + mapper so the pure logic layer owns them.
export {
  DIRECTORY,
  SAFETY_DISCLAIMER,
  MODEL_ID,
  buildMapsUrl,
  getResourcesForCategory,
  getResourcesForResourceCategories,
  mergeTriageWithDirectory,
};

// ---------------------------------------------------------------------------
// Constants (no magic numbers inline)
// ---------------------------------------------------------------------------
export const SPEC_MODEL = "gemini-4-hydrogen";
export const GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com";
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MIN_PHONE_DIGITS = 7;
export const MAX_PHONE_DIGITS = 15;

export const CATEGORIES: readonly IncidentCategory[] = [
  "FLOOD",
  "ACCIDENT",
  "MEDICAL",
  "FIRE",
  "ELECTRIC",
  "STRUCTURAL",
  "MISSING_PERSON",
  "FOOD_SHORTFAGE",
  "OTHER",
];

export const URGENCY_LEVELS: readonly UrgencyLevel[] = ["CRITICAL", "HIGH", "MODERATE", "LOW"];

export const RESOURCE_CATEGORIES: readonly ResourceCategory[] = [
  "general",
  "disaster",
  "medical",
  "childline",
  "highway",
  "women",
];

export const LANGUAGES: readonly DetectedLanguage[] = ["en", "hi", "hinglish", "unknown"];

export const LIMITS = {
  summary: 1200,
  risk: 300,
  actionStep: 300,
  maxRisks: 10,
  maxActionSteps: 12,
  text: 4000,
} as const;

const DEVANAGARI = /[\u0900-\u097F]/;
const HINGLISH = /\b(ka|hai|hain|pe|aur|kyun|kya|mujhe|mera|nahi|lagta|chalegi|chahiye)\b/i;

// ---------------------------------------------------------------------------
// Text sanitization — strips control chars, <script>/<style> blocks, and all
// remaining HTML tags; collapses whitespace; trims; caps length.
// ---------------------------------------------------------------------------
export function sanitizeText(input: unknown, maxLength: number = LIMITS.text): string {
  if (typeof input !== "string") return "";
  let s = input.replace(/[\u0000-\u001F\u007F]/g, " ");
  s = s.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ");
  s = s.replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ");
  s = s.replace(/<[^>]*>/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  return s.slice(0, Math.max(0, maxLength));
}

// ---------------------------------------------------------------------------
// Validators
// ---------------------------------------------------------------------------
export function validatePhone(phone: unknown): boolean {
  if (typeof phone !== "string") return false;
  const digits = phone.replace(/\D/g, "");
  return digits.length >= MIN_PHONE_DIGITS && digits.length <= MAX_PHONE_DIGITS;
}

export type FileValidation = { valid: true } | { valid: false; error: string };

const ALLOWED_MIME =
  /^(image\/png|image\/jpeg|image\/webp|audio\/webm|audio\/wav|audio\/mpeg|audio\/mp3)$/i;

export function validateFile(file: { type?: string; size?: number } | null | undefined): FileValidation {
  if (!file) return { valid: false, error: "No file provided." };
  if (typeof file.size === "number" && file.size > MAX_FILE_BYTES) {
    return { valid: false, error: "File is too large (max 5 MB)." };
  }
  if (file.type && !ALLOWED_MIME.test(file.type)) {
    return { valid: false, error: "Unsupported file type. Use PNG/JPEG/WEBP or audio." };
  }
  return { valid: true };
}

// ---------------------------------------------------------------------------
// Web Crypto SHA-256 (hex)
// ---------------------------------------------------------------------------
export async function hashSha256(input: string): Promise<string> {
  const c = globalThis.crypto as Crypto | undefined;
  if (!c?.subtle) throw new Error("Web Crypto SHA-256 is unavailable in this runtime.");
  const digest = await c.subtle.digest("SHA-256", new TextEncoder().encode(input));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

// ---------------------------------------------------------------------------
// Gemini JSON schema (plain schema, used by the REST call client + server)
// ---------------------------------------------------------------------------
export const TRIAGE_SCHEMA = {
  type: "OBJECT",
  additionalProperties: false,
  properties: {
    urgency: { type: "STRING", enum: [...URGENCY_LEVELS] },
    category: { type: "STRING", enum: [...CATEGORIES] },
    detected_language: { type: "STRING", enum: [...LANGUAGES] },
    summary: { type: "STRING", description: "Observed facts and context. No phone numbers or addresses." },
    risks: { type: "ARRAY", items: { type: "STRING" }, description: "Inferred hazards. No phone numbers." },
    action_steps: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { step: { type: "INTEGER" }, text: { type: "STRING" } },
        required: ["step", "text"],
      },
    },
    resource_categories: {
      type: "ARRAY",
      items: { type: "STRING", enum: [...RESOURCE_CATEGORIES] },
      description: "Verified helpline categories (keys only — never phone numbers).",
    },
  },
  required: ["urgency", "category", "detected_language", "summary", "risks", "action_steps", "resource_categories"],
} as const;

// ---------------------------------------------------------------------------
// Sanitize / clamp a model (or engine) payload against allowlists.
// ---------------------------------------------------------------------------
const DEFAULT_STEPS: ActionStep[] = [
  { step: 1, text: "Move to a safe location away from immediate danger." },
  { step: 2, text: "Call 112 and share your location and a clear description." },
  { step: 3, text: "Help anyone unable to move, without putting yourself at risk." },
  { step: 4, text: "Stay reachable and keep your phone charged." },
];

export function sanitizeTriage(raw: unknown): GeminiTriage {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const urgency = (URGENCY_LEVELS as readonly string[]).includes(r.urgency as string)
    ? (r.urgency as UrgencyLevel)
    : "HIGH";
  const category = (CATEGORIES as readonly string[]).includes(r.category as string)
    ? (r.category as IncidentCategory)
    : "OTHER";
  const detected_language = (LANGUAGES as readonly string[]).includes(r.detected_language as string)
    ? (r.detected_language as DetectedLanguage)
    : "unknown";

  const summary = sanitizeText(r.summary, LIMITS.summary) || "No summary provided.";

  const risks = Array.isArray(r.risks)
    ? r.risks
        .filter((x): x is string => typeof x === "string")
        .map((x) => sanitizeText(x, LIMITS.risk))
        .filter(Boolean)
        .slice(0, LIMITS.maxRisks)
    : [];

  const action_steps: ActionStep[] = Array.isArray(r.action_steps)
    ? r.action_steps
        .filter(
          (x): x is { step: number; text: string } =>
            !!x && typeof x === "object" && typeof (x as { text?: unknown }).text === "string",
        )
        .map((x, i) => ({
          step: Number.isFinite(x.step) ? x.step : i + 1,
          text: sanitizeText(x.text, LIMITS.actionStep),
        }))
        .filter((a) => a.text.length > 0)
        .slice(0, LIMITS.maxActionSteps)
    : [];

  const resource_categories = Array.isArray(r.resource_categories)
    ? Array.from(
        new Set(
          r.resource_categories.filter((c): c is ResourceCategory =>
            (RESOURCE_CATEGORIES as readonly string[]).includes(c),
          ),
        ),
      )
    : [];

  return {
    urgency,
    category,
    detected_language,
    summary,
    risks: risks.length ? risks : ["No specific risks assessed."],
    action_steps: action_steps.length ? action_steps : DEFAULT_STEPS,
    resource_categories: resource_categories.length ? resource_categories : ["general"],
  };
}

// ---------------------------------------------------------------------------
// Gemini REST call (works in browser + Node). Uses the x-goog-api-key header so
// the key is not placed in the URL. Returns the parsed JSON body text.
// ---------------------------------------------------------------------------
export async function callGeminiRest(opts: {
  apiKey: string;
  model: string;
  contents: unknown[];
  schema?: unknown;
  temperature?: number;
}): Promise<unknown> {
  const url = `${GEMINI_ENDPOINT}/v1beta/models/${encodeURIComponent(opts.model)}:generateContent`;
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": opts.apiKey,
    },
    body: JSON.stringify({
      contents: opts.contents,
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: opts.schema ?? TRIAGE_SCHEMA,
        temperature: opts.temperature ?? 0.2,
      },
    }),
  });
  if (!res.ok) {
    const err = new Error(`Gemini HTTP ${res.status}`);
    (err as Error & { status?: number }).status = res.status;
    throw err;
  }
  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!text) throw new Error("Empty Gemini response.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error("Gemini returned non-JSON output.");
  }
}

// ---------------------------------------------------------------------------
// Deterministic bilingual offline rule engine (EN / Hindi / Hinglish).
// Classifies category + language + urgency, maps to resource categories, and
// produces templated risks / action steps. Never emits phone numbers.
// ---------------------------------------------------------------------------
const CATEGORY_KEYWORDS: Record<IncidentCategory, { en: RegExp; hi: RegExp }> = {
  FLOOD: {
    en: /\b(flood|flooded|water|rain|rainy|shelter|rising water|roads blocked)\b/i,
    hi: /बारिश|पानी|नदी|बाढ़|पानी/,
  },
  ACCIDENT: {
    en: /\b(accident|crash|collision|truck|car|highway|nh-?\s?44|injur|transport)\b/i,
    hi: /हादसा|accident|ट्रैफिक|घायल|injured/,
  },
  MEDICAL: {
    en: /\b(hospital|ambulance|injur|medicine|dawai|patient|elderly|bleed)\b/i,
    hi: /मरीज|बीमार|दवा|बुजुग|हॉस्पिटल|एम्बुलेंस/,
  },
  FIRE: {
    en: /\b(fire|burn|smoke|flames)\b/i,
    hi: /आग|अग्नि|बुझा/,
  },
  ELECTRIC: {
    en: /\b(electric|electric? shock|wires?|current|power cut|electrocute)\b/i,
    hi: /बिजली|चार्ज|शॉक/,
  },
  STRUCTURAL: {
    en: /\b(collapse|collapsed|building|pillar|structural|structure)\b/i,
    hi: /इनबिल्डिंग|इमारत|संकट/,
  },
  MISSING_PERSON: {
    en: /\b(missing|lost|disappear|missing child|missing person)\b/i,
    hi: /गुम|खो गया|लुप्त/,
  },
  FOOD_SHORTFAGE: {
    en: /\b(food|ration|khana|hunger|starve|shortage of food)\b/i,
    hi: /खाना|भोजन|राशन|भूख/,
  },
  OTHER: { en: /$^/, hi: /$^/ },
};

const CATEGORY_RISKS: Record<IncidentCategory, string[]> = {
  FLOOD: ["Rising water may cut off escape routes.", "Electrocution risk from standing water near live wires."],
  ACCIDENT: ["Traffic may block emergency access.", "Additional injuries from a secondary collision."],
  MEDICAL: ["The condition may worsen without timely care.", "Delayed treatment can increase risk."],
  FIRE: ["Smoke inhalation and rapid spread are dangerous.", "Structural collapse risk in a burning building."],
  ELECTRIC: ["Live wires can cause electrocution.", "Power may be off across the area."],
  STRUCTURAL: ["Partial collapse may endanger those nearby.", "Aftershocks or further instability possible."],
  MISSING_PERSON: ["The person may be in a dangerous location.", "Time-sensitive: early search improves outcomes."],
  FOOD_SHORTFAGE: ["Vulnerable people may go without food or medicine.", "Conditions may worsen without resupply."],
  OTHER: ["Situation may escalate without assessment.", "Unknown hazards may be present."],
};

const CATEGORY_STEPS: Record<IncidentCategory, string[]> = {
  FLOOD: [
    "Move to higher, stable ground and away from moving water.",
    "Call 112 (or 1078 for disaster) and share your location.",
    "Do not walk or drive through floodwater.",
    "Help others safely and stay reachable for responders.",
  ],
  ACCIDENT: [
    "Ensure the scene is safe; do not move badly injured people unless in danger.",
    "Call 112 (or 108 for an ambulance, 1033 for the highway) with location.",
    "Apply first aid only if trained; keep victims warm and still.",
    "Warn other traffic and wait for responders.",
  ],
  MEDICAL: [
    "Call 112 or 108 for an ambulance and share the location.",
    "Start first aid/CPR if trained and it is needed.",
    "Keep the person calm and still; do not give food/water if unconscious.",
    "Stay with the person and be ready to guide responders.",
  ],
  FIRE: [
    "Evacuate by the safest route; stay low if there is smoke.",
    "Call 112 and alert others; do not re-enter.",
    "Stop, drop, and roll if clothing catches fire.",
    "Meet responders at a safe assembly point.",
  ],
  ELECTRIC: [
    "Do not touch the person or any wire if they are still in contact with power.",
    "Call 112 and cut power only if safe to do so.",
    "Move the person away only after the power is isolated.",
    "Call for medical help for shocks/burns.",
  ],
  STRUCTURAL: [
    "Move away from the structure and to open, stable ground.",
    "Call 112 and 1078; share the location and what collapsed.",
    "Do not re-enter a damaged structure.",
    "Check for injuries and help only if safe.",
  ],
  MISSING_PERSON: [
    "Call 112 and 1098 (Childline) if a child; share the last-seen place and time.",
    "Describe the person clearly and note recent locations.",
    "Organize a safe search and avoid dangerous areas.",
    "Keep communication open and stay reachable.",
  ],
  FOOD_SHORTFAGE: [
    "Contact 112 or 1078 (disaster) for assistance/relief.",
    "Prioritize vulnerable people (children, elderly, sick).",
    "Use safe, available food/water and avoid unsafe supplies.",
    "Share your location with local responders if possible.",
  ],
  OTHER: [
    "Call 112 and share your location and a clear description.",
    "Move to a safe location away from immediate danger.",
    "Help others only if it does not put you at risk.",
    "Stay reachable and keep your phone charged.",
  ],
};

const CATEGORY_LABEL: Record<IncidentCategory, string> = {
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

const URGENCY_FOR_CATEGORY: Record<IncidentCategory, UrgencyLevel> = {
  FLOOD: "CRITICAL",
  ACCIDENT: "CRITICAL",
  MEDICAL: "HIGH",
  FIRE: "CRITICAL",
  ELECTRIC: "CRITICAL",
  STRUCTURAL: "CRITICAL",
  MISSING_PERSON: "CRITICAL",
  FOOD_SHORTFAGE: "HIGH",
  OTHER: "HIGH",
};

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

const WOMEN_RE = /\b(women|woman|violence|assault|acid|domestic|harass)\b|औरत|हिंसा|अस्सल|मिथा/i;

export function detectLanguage(text: string): DetectedLanguage {
  if (DEVANAGARI.test(text)) return "hi";
  if (HINGLISH.test(text)) return "hinglish";
  return "en";
}

export function classifyCategory(text: string): IncidentCategory {
  for (const cat of CATEGORIES) {
    if (cat === "OTHER") continue;
    const kws = CATEGORY_KEYWORDS[cat];
    if (kws.en.test(text) || kws.hi.test(text)) return cat;
  }
  return "OTHER";
}

export function offlineTriage(input: { text?: string; language?: DetectedLanguage }): GeminiTriage {
  const text = sanitizeText(input.text ?? "", LIMITS.text);
  const category = classifyCategory(text);
  const detected_language = input.language ?? detectLanguage(text);
  const resource_categories = RESOURCE_CATEGORIES_FOR_CATEGORY[category];
  const cats: ResourceCategory[] =
    WOMEN_RE.test(text) && !resource_categories.includes("women")
      ? [...resource_categories, "women"]
      : resource_categories;
  const steps: ActionStep[] = CATEGORY_STEPS[category].map((t, i) => ({ step: i + 1, text: t }));
  return {
    urgency: URGENCY_FOR_CATEGORY[category],
    category,
    detected_language,
    summary: `Offline triage: ${CATEGORY_LABEL[category]}. Reported in ${
      detected_language === "hi" ? "Hindi" : detected_language === "hinglish" ? "Hinglish" : "English"
    }. Unverified deterministic guidance — confirm locally and call 112 if immediate danger.`,
    risks: CATEGORY_RISKS[category],
    action_steps: steps,
    resource_categories: cats,
  };
}

// ---------------------------------------------------------------------------
// Shareable plain-text report + SMS URI
// ---------------------------------------------------------------------------
export interface ReportInput {
  triage: GeminiTriage;
  resources: Array<{ label: string; number: string; note?: string }>;
  mapsUrl?: string;
  safetyDisclaimer?: string;
  model?: string;
  isDemo?: boolean;
}

export function buildReport(input: ReportInput): string {
  const { triage, resources, mapsUrl, safetyDisclaimer, model, isDemo } = input;
  const lines: string[] = [];
  lines.push("LIFEBridge AI — Incident Report");
  lines.push(`Timestamp: ${new Date().toISOString()}`);
  lines.push(`Category: ${CATEGORY_LABEL[triage.category] ?? triage.category}`);
  lines.push(`Urgency: ${triage.urgency}`);
  lines.push(`Language: ${triage.detected_language}`);
  lines.push(`Mode: ${isDemo ? "DEMO (offline)" : `Live (${model ?? "gemini"})`}`);
  lines.push("");
  lines.push(`Summary: ${triage.summary}`);
  if (triage.risks.length) {
    lines.push("");
    lines.push("Potential risks:");
    triage.risks.forEach((r) => lines.push(`- ${r}`));
  }
  if (triage.action_steps.length) {
    lines.push("");
    lines.push("Action steps:");
    triage.action_steps.forEach((s) => lines.push(`${s.step}. ${s.text}`));
  }
  if (resources.length) {
    lines.push("");
    lines.push("Verified helplines (directory, not AI-generated):");
    resources.forEach((r) => lines.push(`- ${r.label}: ${r.number}${r.note ? ` — ${r.note}` : ""}`));
  }
  if (mapsUrl) {
    lines.push("");
    lines.push(`Locate help: ${mapsUrl}`);
  }
  lines.push("");
  lines.push(
    safetyDisclaimer ??
      "AI Triage Estimate — Unverified field data. Confirm locally and call 112 in immediate life-threatening emergencies.",
  );
  return lines.join("\n");
}

export function buildSmsUri(recipient: string, body: string): string {
  const to = recipient ? String(recipient).replace(/[^\d+]/g, "") : "";
  return `sms:${to}?body=${encodeURIComponent(body)}`;
}