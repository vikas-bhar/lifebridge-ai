/**
 * LIFEBridge AI — Gemini model selection with availability fallback.
 *
 * The spec model is gemini-4-hydrogen. We try it first and fall back to
 * currently-available models only when the primary is reported unavailable.
 * An explicit GEMINI_MODEL override wins.
 */

export const SPEC_MODEL = "gemini-4-hydrogen";
export const DEFAULT_MODEL = SPEC_MODEL;

const FALLBACK_MODELS = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3.5-flash-lite"];

/** Ordered, de-duplicated model attempts: env override, spec model, then fallbacks. */
export function buildModelAttempts(preferred?: string | null): string[] {
  const list = [preferred, DEFAULT_MODEL, ...FALLBACK_MODELS].filter((m): m is string => !!m);
  return list.filter((m, i, a) => a.indexOf(m) === i);
}

/** True when the error indicates the *model* is unavailable/not found (not auth/network). */
export function isModelUnavailable(err: unknown): boolean {
  const msg = (err as { message?: string } | null)?.message || String(err || "");
  return /not available|no longer available|not supported|not recognized|does not exist|not found for api/i.test(msg);
}