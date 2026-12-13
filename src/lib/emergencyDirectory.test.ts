import { describe, expect, it } from "vitest";
import {
  DIRECTORY,
  SAFETY_DISCLAIMER,
  buildMapsUrl,
  directoryNumbers,
  getResourcesForCategory,
  mergeTriageWithDirectory,
  MODEL_ID,
} from "@/lib/emergencyDirectory";
import type { GeminiTriage, Location } from "@/types/crisis";

const FAKE_NUMBER = "9999999999";
const ALL_CATEGORIES = [
  "FLOOD",
  "ACCIDENT",
  "MEDICAL",
  "FIRE",
  "ELECTRIC",
  "STRUCTURAL",
  "MISSING_PERSON",
  "FOOD_SHORTFAGE",
  "OTHER",
] as const;

function fakeTriage(overrides: Partial<GeminiTriage> = {}): GeminiTriage {
  return {
    incidentCategory: "FLOOD",
    urgencyLevel: "CRITICAL_P1",
    detectedLanguage: "en",
    observedFacts: [
      { text: `Water is rising near the school. Call ${FAKE_NUMBER} for help.`, source: "user_text" },
    ],
    potentialRisks: [{ hazard: "Electrocution", detail: "Standing water near live wires." }],
    actionPlan: [{ step: 1, text: `Move children to high ground. Do not call ${FAKE_NUMBER}.` }],
    missingIntel: [{ field: "exact landmark", why: "Responders need a meeting point." }],
    executiveSummary: `Flood spreading. A fake number ${FAKE_NUMBER} is mentioned here.`,
    ...overrides,
  };
}

describe("emergencyDirectory", () => {
  it("contains exactly the seven spec numbers with the right labels", () => {
    const numbers = DIRECTORY.map((r) => r.number).sort();
    expect(numbers).toEqual(["100", "1070", "1078", "108", "1091", "1098", "112"]);
    const labels = Object.fromEntries(DIRECTORY.map((r) => [r.number, r.label]));
    expect(labels["112"]).toBe("National Emergency");
    expect(labels["1078"]).toBe("NDRF");
    expect(labels["1091"]).toBe("Women Helpline");
  });

  it("routes 112 to every category", () => {
    for (const c of ALL_CATEGORIES) {
      expect(getResourcesForCategory(c).some((r) => r.number === "112")).toBe(true);
    }
  });

  it("routes category-specific numbers deterministically", () => {
    expect(getResourcesForCategory("FLOOD").map((r) => r.number)).toEqual(["112", "108", "1078", "1070", "1098"]);
    expect(getResourcesForCategory("ACCIDENT").map((r) => r.number)).toEqual(["112", "108", "100"]);
    expect(getResourcesForCategory("MEDICAL").map((r) => r.number)).toEqual(["112", "108"]);
    expect(getResourcesForCategory("FIRE")).toContainEqual(
      expect.objectContaining({ number: "100", label: "Police" }),
    );
    expect(getResourcesForCategory("ELECTRIC")).toContainEqual(
      expect.objectContaining({ number: "100" }),
    );
    expect(getResourcesForCategory("STRUCTURAL")).toContainEqual(
      expect.objectContaining({ number: "1078" }),
    );
    expect(getResourcesForCategory("MISSING_PERSON").map((r) => r.number)).toEqual(["112", "100", "1098"]);
    expect(getResourcesForCategory("FOOD_SHORTFAGE").map((r) => r.number)).toEqual(["112", "1070", "1078"]);
    expect(getResourcesForCategory("OTHER")).toContainEqual(
      expect.objectContaining({ number: "1091" }),
    );
  });

  it("never returns a number outside the hardcoded directory", () => {
    const allowed = directoryNumbers();
    for (const c of ALL_CATEGORIES) {
      for (const r of getResourcesForCategory(c)) {
        expect(allowed.has(r.number)).toBe(true);
      }
    }
  });

  it("builds a maps deep link, with and without GPS", () => {
    const noGps = buildMapsUrl("MEDICAL", null);
    expect(noGps).toContain("api=1");
    expect(noGps).toContain("query=hospital");
    expect(noGps).not.toContain("center=");

    const loc: Location = { lat: 28.6139, lng: 77.209 };
    const withGps = buildMapsUrl("MEDICAL", loc);
    expect(withGps).toContain("center=28.6139%2C77.209");
    expect(withGps).toContain("zoom=14");
  });

  it("merge produces only directory resources and never leaks model contacts", () => {
    const analysis = mergeTriageWithDirectory(fakeTriage(), null);
    const allowed = directoryNumbers();
    for (const r of analysis.resources) {
      expect(allowed.has(r.number)).toBe(true);
      expect(r.number).not.toBe(FAKE_NUMBER);
    }
    // The exact directory set for the category, nothing more.
    expect(analysis.resources.map((r) => r.number)).toEqual(getResourcesForCategory("FLOOD").map((r) => r.number));
    expect(analysis.safetyDisclaimer).toBe(SAFETY_DISCLAIMER);
    expect(analysis.model).toBe(MODEL_ID);
    expect(analysis.isDemo).toBe(false);
    expect(analysis.mapsUrl).toContain("query=relief+shelter");
  });

  it("merge honours a supplied location and demo flags", () => {
    const loc: Location = { lat: 19.076, lng: 72.8777 };
    const analysis = mergeTriageWithDirectory(fakeTriage({ incidentCategory: "MEDICAL" }), loc, {
      isDemo: true,
      model: "demo-fallback",
    });
    expect(analysis.mapsUrl).toContain("center=19.076%2C72.8777");
    expect(analysis.isDemo).toBe(true);
    expect(analysis.model).toBe("demo-fallback");
    expect(analysis.resources.map((r) => r.number)).toEqual(getResourcesForCategory("MEDICAL").map((r) => r.number));
  });
});
