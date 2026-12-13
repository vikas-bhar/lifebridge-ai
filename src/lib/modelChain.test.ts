import { describe, expect, it } from "vitest";
import { buildModelAttempts, DEFAULT_MODEL, isModelUnavailable } from "@/lib/modelChain";

describe("modelChain (spec model first, then fallbacks)", () => {
  it("prefers gemini-4-hydrogen then falls back to newer models, de-duplicated", () => {
    expect(DEFAULT_MODEL).toBe("gemini-4-hydrogen");
    expect(buildModelAttempts()).toEqual([
      "gemini-4-hydrogen",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-3.5-flash-lite",
    ]);
  });

  it("lets an explicit GEMINI_MODEL override lead, without duplicating", () => {
    expect(buildModelAttempts("gemini-3.5-flash")).toEqual([
      "gemini-3.5-flash",
      "gemini-4-hydrogen",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-3.5-flash-lite",
    ]);
    expect(buildModelAttempts(DEFAULT_MODEL)).toEqual([
      "gemini-4-hydrogen",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-3.5-flash-lite",
    ]);
  });

  it("detects model-unavailable errors but not auth/network errors", () => {
    expect(isModelUnavailable(new Error("models/gemini-4-hydrogen is no longer available to new users"))).toBe(true);
    expect(isModelUnavailable({ message: "404 NOT_FOUND: model not found for api" })).toBe(true);
    expect(isModelUnavailable({ message: "401 UNAUTHORIZED: invalid API key" })).toBe(false);
    expect(isModelUnavailable({ message: "TypeError: fetch failed" })).toBe(false);
  });
});