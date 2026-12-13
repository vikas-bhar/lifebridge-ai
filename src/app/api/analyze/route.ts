import { NextResponse } from "next/server";
import {
  callGeminiRest,
  MAX_FILE_BYTES,
  mergeTriageWithDirectory,
  offlineTriage,
  sanitizeText,
  sanitizeTriage,
  TRIAGE_SCHEMA,
} from "@/lib/logic";
import { buildModelAttempts, isModelUnavailable } from "@/lib/modelChain";

const IMAGE_MIME = /^(image\/png|image\/jpeg|image\/webp)$/i;
const AUDIO_MIME = /^(audio\/webm|audio\/wav|audio\/mpeg|audio\/mp3)$/i;
const TEXT_MAX = 8000;
const MAX_LAT = 90;
const MAX_LNG = 180;

function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

type UploadResult = { status: number; message: string } | null;

/** Validate an upload: size -> 413, MIME -> 415. Returns null when acceptable. */
function validateUpload(file: File | null, kind: "image" | "audio"): UploadResult {
  if (!file) return null;
  if (file.size > MAX_FILE_BYTES) {
    return { status: 413, message: `${kind} file is too large (max 5 MB).` };
  }
  const re = kind === "image" ? IMAGE_MIME : AUDIO_MIME;
  if (!re.test(file.type)) {
    return { status: 415, message: `Unsupported ${kind} type. Use PNG/JPEG/WEBP or audio.` };
  }
  return null;
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest("Expected multipart/form-data.", 415);
  }

  const rawText = (form.get("text") as string | null) ?? "";
  const image = form.get("image") as File | null;
  const audio = form.get("audio") as File | null;
  const latRaw = form.get("lat") as string | null;
  const lngRaw = form.get("lng") as string | null;

  // Text length cap (413) + sanitization before anything else touches the model.
  if (rawText.length > TEXT_MAX) {
    return badRequest(`Description too long (max ${TEXT_MAX} characters).`, 413);
  }
  const text = sanitizeText(rawText, TEXT_MAX);

  // Upload validation: 413 for size, 415 for MIME.
  const uploadError = validateUpload(image, "image") ?? validateUpload(audio, "audio");
  if (uploadError) return badRequest(uploadError.message, uploadError.status);

  // GPS range validation (400 when coordinates are supplied but invalid).
  let location: { lat: number; lng: number } | null = null;
  if (latRaw !== null && lngRaw !== null && latRaw !== "" && lngRaw !== "") {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > MAX_LAT || Math.abs(lng) > MAX_LNG) {
      return badRequest("Invalid coordinates.", 400);
    }
    location = { lat, lng };
  }

  const apiKey =
    request.headers.get("x-lifebridge-api-key")?.trim() || process.env.GEMINI_API_KEY;
  if (!apiKey) {
    // Deterministic offline fallback so the full UI works with no key/network.
    return NextResponse.json(
      mergeTriageWithDirectory(offlineTriage({ text }), location, { isDemo: true, model: "demo-fallback" }),
    );
  }

  const parts: unknown[] = [];
  if (text.trim()) parts.push({ text: text.trim() });
  if (image && image.size > 0) {
    parts.push({ inlineData: { mimeType: image.type, data: Buffer.from(await image.arrayBuffer()).toString("base64") } });
  }
  if (audio && audio.size > 0) {
    parts.push({ inlineData: { mimeType: audio.type, data: Buffer.from(await audio.arrayBuffer()).toString("base64") } });
  }
  if (parts.length === 0) return badRequest("Provide text, an image, or an audio recording.");

  const attempts = buildModelAttempts(process.env.GEMINI_MODEL);
  let lastErr: unknown = null;
  for (const model of attempts) {
    try {
      const parsed = await callGeminiRest({ apiKey, model, contents: parts, schema: TRIAGE_SCHEMA });
      // SAFETY: sanitize/allowlist-clamp the model output, then merge directory-only resources.
      return NextResponse.json(mergeTriageWithDirectory(sanitizeTriage(parsed), location, { model }));
    } catch (err) {
      lastErr = err;
      if (!isModelUnavailable(err)) {
        console.error("LIFEBridge analyze error:", err);
        return badRequest("Analysis failed. Check GEMINI_API_KEY and network, then retry.", 502);
      }
      // model unavailable -> try the next candidate
    }
  }
  console.error("LIFEBridge: all Gemini models unavailable:", lastErr);
  return badRequest(
    "Live Gemini model is unavailable for every configured model. Set GEMINI_MODEL or run without a key for Demo Mode.",
    502,
  );
}