import { describe, expect, it } from "vitest";
import { buildModelAttempts, DEFAULT_MODEL, isModelUnavailable } from "@/lib/modelChain";

describe("modelChain", () => {
  it("prefers the spec model then falls back to newer models, de-duplicated", () => {
    expect(buildModelAttempts()).toEqual([
      DEFAULT_MODEL,
      "gemini-2.5-flash-lite",
      "gemini-3.5-flash-lite",
    ]);
  });

  it("lets an explicit GEMINI_MODEL override lead, without duplicating", () => {
    expect(buildModelAttempts("gemini-3.5-flash")).toEqual([
      "gemini-3.5-flash",
      DEFAULT_MODEL,
      "gemini-2.5-flash-lite",
      "gemini-3.5-flash-lite",
    ]);
    // override equal to the default should not repeat
    expect(buildModelAttempts(DEFAULT_MODEL)).toEqual([
      DEFAULT_MODEL,
      "gemini-2.5-flash-lite",
      "gemini-3.5-flash-lite",
    ]);
  });

  it("detects model-unavailable errors but not auth/network errors", () => {
    expect(isModelUnavailable(new Error("models/gemini-2.5-flash is no longer available to new users"))).toBe(true);
    expect(isModelUnavailable({ message: "404 NOT_FOUND: model not found for api" })).toBe(true);
    expect(isModelUnavailable({ message: "401 UNAUTHORIZED: invalid API key" })).toBe(false);
    expect(isModelUnavailable({ message: "TypeError: fetch failed" })).toBe(false);
  });
});
