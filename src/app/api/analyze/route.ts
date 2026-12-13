import { NextResponse } from "next/server";
import { GoogleGenAI, Type } from "@google/genai";
import { mergeTriageWithDirectory } from "@/lib/emergencyDirectory";
import { buildModelAttempts, isModelUnavailable } from "@/lib/modelChain";
import type { DetectedLanguage, GeminiTriage, IncidentCategory, UrgencyLevel } from "@/types/crisis";

const CATEGORIES: IncidentCategory[] = ["FLOOD", "ACCIDENT", "MEDICAL", "FIRE", "ELECTRIC", "STRUCTURAL", "MISSING_PERSON", "FOOD_SHORTFAGE", "OTHER"];
const URGENCY: UrgencyLevel[] = ["CRITICAL_P1", "HIGH_P2", "MODERATE_P3"];
const LANGUAGES: DetectedLanguage[] = ["en", "hi", "hinglish", "unknown"];
const SOURCES = ["user_text", "image", "audio"] as const;

/**
 * The model is constrained to triage only. There are deliberately NO fields for
 * phone numbers, addresses, or NGO names, so fabrication is structurally
 * impossible; resources are added afterwards from the hardcoded directory.
 */
const TRIAGE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    incidentCategory: { type: Type.STRING, enum: CATEGORIES },
    urgencyLevel: { type: Type.STRING, enum: URGENCY },
    detectedLanguage: { type: Type.STRING, enum: LANGUAGES },
    observedFacts: {
      type: Type.ARRAY,
      description: "Directly observed/heard evidence only. No speculation.",
      items: {
        type: Type.OBJECT,
        properties: {
          text: { type: Type.STRING },
          source: { type: Type.STRING, enum: [...SOURCES] },
        },
        required: ["text", "source"],
      },
    },
    potentialRisks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          hazard: { type: Type.STRING },
          detail: { type: Type.STRING },
        },
        required: ["hazard", "detail"],
      },
    },
    actionPlan: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          step: { type: Type.INTEGER },
          text: { type: Type.STRING },
        },
        required: ["step", "text"],
      },
    },
    missingIntel: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          field: { type: Type.STRING },
          why: { type: Type.STRING },
        },
        required: ["field", "why"],
      },
    },
    executiveSummary: { type: Type.STRING },
  },
  required: [
    "incidentCategory",
    "urgencyLevel",
    "detectedLanguage",
    "observedFacts",
    "potentialRisks",
    "actionPlan",
    "missingIntel",
    "executiveSummary",
  ],
};

function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

function isTriage(value: unknown): value is GeminiTriage {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  return (
    CATEGORIES.includes(v.incidentCategory as IncidentCategory) &&
    URGENCY.includes(v.urgencyLevel as UrgencyLevel) &&
    LANGUAGES.includes(v.detectedLanguage as DetectedLanguage) &&
    Array.isArray(v.observedFacts) &&
    Array.isArray(v.potentialRisks) &&
    Array.isArray(v.actionPlan) &&
    Array.isArray(v.missingIntel) &&
    typeof v.executiveSummary === "string"
  );
}

/** Deterministic keyword triage used only when no GEMINI_API_KEY is configured. Clearly labeled demo. */
function demoTriage(text: string): GeminiTriage {
  const t = text.toLowerCase();
  let category: IncidentCategory = "OTHER";
  if (/flood|paani|barish|बारिश|नदी|water|rain|मिट्टी|shelter/i.test(t)) category = "FLOOD";
  else if (/accident|crash|ट्रैफिक|truck|car|nh-?44|highway|injur/i.test(t)) category = "ACCIDENT";
  else if (/injur|hospital|ambulance|dawai|बुजुर्ग|elderly|patient|medicine|बीमार/i.test(t)) category = "MEDICAL";
  else if (/fire|aghn|आग|burn/i.test(t)) category = "FIRE";
  else if (/electric|current|shock|bijli|बिजली|wire/i.test(t)) category = "ELECTRIC";
  else if (/collapse|building|structur|pillar|िना/i.test(t)) category = "STRUCTURAL";
  else if (/missing|lost|गुम|खो गया|disappear|missing child/i.test(t)) category = "MISSING_PERSON";
  else if (/food|ration|khana|भोजन|खाना|hunger|starve|कम खाना/i.test(t)) category = "FOOD_SHORTFAGE";

  let language: DetectedLanguage = "en";
  if (/[\u0900-\u097F]/.test(text)) language = "hi";
  else if (/\b(ka|hai|hain|pe|aur|kyun|kya|mujhe|mera)\b/i.test(text)) language = "hinglish";

  return {
    incidentCategory: category,
    urgencyLevel: category === "OTHER" ? "HIGH_P2" : "CRITICAL_P1",
    detectedLanguage: language,
    observedFacts: [{ text: text.trim() || "(no text provided)", source: "user_text" }],
    potentialRisks: [
      { hazard: "Secondary hazards not assessed", detail: "Demo mode: confirm field conditions locally." },
    ],
    actionPlan: [
      { step: 1, text: "Move to a safe location away from immediate danger." },
      { step: 2, text: "Call 112 and share your location and a clear description." },
      { step: 3, text: "Help anyone unable to move, without putting yourself at risk." },
      { step: 4, text: "Keep your phone charged and stay reachable for responders." },
    ],
    missingIntel: [
      { field: "exact location/landmark", why: "Responders need a meeting point." },
      { field: "number of people injured or trapped", why: "Determines rescue and medical urgency." },
    ],
    executiveSummary: `Demo triage for a ${category.toLowerCase()} situation. Unverified — confirm locally and call 112 if immediate danger.`,
  };
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest("Expected multipart/form-data.", 415);
  }

  const text = (form.get("text") as string | null) ?? "";
  const image = form.get("image") as File | null;
  const audio = form.get("audio") as File | null;
  const latRaw = form.get("lat") as string | null;
  const lngRaw = form.get("lng") as string | null;

  const location =
    latRaw && lngRaw && Number.isFinite(Number(latRaw)) && Number.isFinite(Number(lngRaw))
      ? { lat: Number(latRaw), lng: Number(lngRaw) }
      : null;

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    // Labeled demo fallback so judges can exercise the full UI without a key.
    return NextResponse.json(
      mergeTriageWithDirectory(demoTriage(text), location, { isDemo: true, model: "demo-fallback" }),
    );
  }

  const parts: Array<Record<string, unknown>> = [];
  if (text.trim()) parts.push({ text: text.trim() });
  if (image && image.size > 0) {
    const buf = Buffer.from(await image.arrayBuffer());
    parts.push({ inlineData: { mimeType: image.type || "application/octet-stream", data: buf.toString("base64") } });
  }
  if (audio && audio.size > 0) {
    const buf = Buffer.from(await audio.arrayBuffer());
    parts.push({ inlineData: { mimeType: audio.type || "audio/webm", data: buf.toString("base64") } });
  }
  if (parts.length === 0) return badRequest("Provide text, an image, or an audio recording.");

  const attempts = buildModelAttempts(process.env.GEMINI_MODEL);
  let lastErr: unknown = null;
  for (const model of attempts) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const resp = await ai.models.generateContent({
        model,
        contents: parts,
        config: {
          responseMimeType: "application/json",
          responseSchema: TRIAGE_SCHEMA,
          temperature: 0.2,
        },
      });
      const raw =
        resp.text ??
        resp.candidates?.[0]?.content?.parts?.[0]?.text ??
        "";
      let parsed: unknown;
      try {
        parsed = JSON.parse(raw);
      } catch {
        return badRequest("Model returned non-JSON output.", 502);
      }
      if (!isTriage(parsed)) return badRequest("Model output did not match the triage schema.", 502);
      // SAFETY: resources come only from the hardcoded directory keyed by category.
      return NextResponse.json(mergeTriageWithDirectory(parsed, location, { model }));
    } catch (err) {
      lastErr = err;
      if (!isModelUnavailable(err)) {
        console.error("LIFEBridge analyze error:", err);
        return NextResponse.json({ error: "Analysis failed. Check GEMINI_API_KEY and network, then retry." }, { status: 502 });
      }
      // model unavailable -> try the next candidate
    }
  }
  console.error("LIFEBridge: all Gemini models unavailable:", lastErr);
  return NextResponse.json(
    { error: "Live Gemini model is unavailable for every configured model. Set GEMINI_MODEL (e.g. gemini-3.5-flash-lite) or run without a key for Demo Mode." },
    { status: 502 },
  );
}


