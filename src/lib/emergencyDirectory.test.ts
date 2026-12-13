import { describe, expect, it } from "vitest";
import {
  DIRECTORY,
  MODEL_ID,
  SAFETY_DISCLAIMER,
  buildMapsUrl,
  directoryNumbers,
  getResourcesForResourceCategories,
  getResourcesForCategory,
  mergeTriageWithDirectory,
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
  "FOOD_SHORTFALL",
  "OTHER",
] as const;

const SPEC_NUMBERS = ["112", "108", "1078", "1098", "1033", "181"];

function fakeTriage(overrides: Partial<GeminiTriage> = {}): GeminiTriage {
  return {
    urgency: "CRITICAL",
    category: "FLOOD",
    detected_language: "en",
    summary: `Water is rising near the school. A fake number ${FAKE_NUMBER} appears only in the user text here.`,
    risks: ["Electrocution from standing water near live wires."],
    action_steps: [{ step: 1, text: "Move children to high ground. Do not call the fake number." }],
    resource_categories: ["general", "disaster", "childline"],
    ...overrides,
  };
}

describe("emergencyDirectory (six verified helplines)", () => {
  it("contains exactly the six spec numbers", () => {
    expect(DIRECTORY.map((r) => r.number).sort()).toEqual([...SPEC_NUMBERS].sort());
    expect(DIRECTORY).toHaveLength(6);
  });

  it("labels the key national numbers correctly", () => {
    const byNumber = Object.fromEntries(DIRECTORY.map((r) => [r.number, r]));
    expect(byNumber["112"].label).toContain("National Emergency");
    expect(byNumber["1078"].label).toContain("Disaster");
    expect(byNumber["1098"].label).toContain("Childline");
    expect(byNumber["1033"].label).toContain("Highway");
    expect(byNumber["181"].label).toContain("Women");
    expect(byNumber["108"].label).toContain("Ambulance");
  });

  it("maps resource categories to their single verified number", () => {
    expect(getResourcesForResourceCategories(["general"]).map((r) => r.number)).toEqual(["112"]);
    expect(getResourcesForResourceCategories(["disaster"]).map((r) => r.number)).toEqual(["1078"]);
    expect(getResourcesForResourceCategories(["medical"]).map((r) => r.number)).toEqual(["108"]);
    expect(getResourcesForResourceCategories(["childline"]).map((r) => r.number)).toEqual(["1098"]);
    expect(getResourcesForResourceCategories(["highway"]).map((r) => r.number)).toEqual(["1033"]);
    expect(getResourcesForResourceCategories(["women"]).map((r) => r.number)).toEqual(["181"]);
  });

  it("routes categories deterministically to the spec numbers", () => {
    expect(getResourcesForCategory("FLOOD").map((r) => r.number)).toEqual(["112", "1078", "1098"]);
    expect(getResourcesForCategory("ACCIDENT").map((r) => r.number)).toEqual(["112", "108", "1033"]);
    expect(getResourcesForCategory("MEDICAL").map((r) => r.number)).toEqual(["112", "108"]);
    expect(getResourcesForCategory("MISSING_PERSON").map((r) => r.number)).toEqual(["112", "1098"]);
    expect(getResourcesForCategory("OTHER")).toEqual([getResourcesForResourceCategories(["general"])][0]);
  });

  it("never returns a number outside the hardcoded directory and all are 3-4 digits", () => {
    const allowed = directoryNumbers();
    for (const c of ALL_CATEGORIES) {
      for (const r of getResourcesForCategory(c)) {
        expect(allowed.has(r.number)).toBe(true);
        expect(r.number).toMatch(/^\d{3,4}$/);
        expect(r.number).not.toBe(FAKE_NUMBER);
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
    expect(analysis.resources.map((r) => r.number)).toEqual(["112", "1078", "1098"]);
    expect(analysis.resource_categories).toEqual(["general", "disaster", "childline"]);
    expect(analysis.safetyDisclaimer).toBe(SAFETY_DISCLAIMER);
    expect(analysis.model).toBe(MODEL_ID);
    expect(analysis.isDemo).toBe(false);
    expect(analysis.mapsUrl).toContain("query=relief+shelter");
  });

  it("merge honours a supplied location, demo flags, and falls back to category", () => {
    const loc: Location = { lat: 19.076, lng: 72.8777 };
    const analysis = mergeTriageWithDirectory(fakeTriage({ resource_categories: [] }), loc, {
      isDemo: true,
      model: "demo-fallback",
    });
    expect(analysis.mapsUrl).toContain("center=19.076%2C72.8777");
    expect(analysis.isDemo).toBe(true);
    expect(analysis.model).toBe("demo-fallback");
    // empty resource_categories -> falls back to the incident category mapping
    expect(analysis.resources.map((r) => r.number)).toEqual(["112", "1078", "1098"]);
  });
});