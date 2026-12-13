/**
 * LIFEBridge AI — client-only Gemini API key storage.
 *
 * SECURITY CONTRACT
 * - Storage is sessionStorage ONLY: the key lives for this tab and is dropped
 *   when the tab closes. It is never written to localStorage, a cookie, or a
 *   server (the browser sends it as the x-lifebridge-api-key header on the
 *   /api/analyze call, where the route compares it against its own config).
 * - Every access is wrapped in try/catch: private mode, disabled storage, or a
 *   sandboxed iframe degrades to "no key" instead of throwing.
 * - The key itself is never logged, rendered, or echoed. UI only ever sees
 *   whether a key is stored plus its length via maskStoredApiKey().
 *
 * This module must stay client-only: it touches `window` lazily, so importing
 * it during SSR is safe and simply reports "no key".
 */

const STORAGE_KEY="***";

/** sessionStorage when usable, otherwise null (SSR / private mode / blocked). */
function getStorage(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    // Accessing the property can itself throw in locked-down contexts.
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/** Returns the stored key trimmed, or "" when absent/unavailable. Never logs it. */
export function getStoredApiKey(): string {
  const storage = getStorage();
  if (!storage) return "";
  try {
    return (storage.getItem(STORAGE_KEY) ?? "").trim();
  } catch {
    return "";
  }
}

/** Stores the key for this tab only. Returns false when storage is unavailable. */
export function setStoredApiKey(key: string): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    const trimmed = String(key ?? "").trim();
    if (trimmed) storage.setItem(STORAGE_KEY, trimmed);
    else storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** Removes the key for this tab. Returns false when storage is unavailable. */
export function clearStoredApiKey(): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/** True when a non-empty key is stored in this tab's sessionStorage. */
export function hasStoredApiKey(): boolean {
  return getStoredApiKey().length > 0;
}

/**
 * Masked, length-only status string for Settings. Never returns the key:
 * e.g. "•••••••• (30 characters)" or "No API key saved".
 */
export function maskStoredApiKey(): string {
  const key = getStoredApiKey();
  if (!key) return "No API key saved";
  return `•••••••• (${key.length} characters)`;
}