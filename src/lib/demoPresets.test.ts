import { describe, expect, it } from "vitest";
import { DEMO_PRESETS } from "@/lib/demoPresets";

describe("demoPresets", () => {
  it("has five one-click presets, with the first three verbatim from the spec", () => {
    expect(DEMO_PRESETS).toHaveLength(5);
    const byId = Object.fromEntries(DEMO_PRESETS.map((p) => [p.id, p]));
    expect(byId["flood-school"]?.text).toBe(
      "Children are stuck near the school, roads are blocked and water levels are rising.",
    );
    expect(byId["highway-accident"]?.text).toBe(
      "NH-44 pe truck aur car ka accident hua hai, do log injured hain aur traffic jam hai, jaldi help chahiye.",
    );
    expect(byId["whatsapp-panic"]?.text).toBe(
      "सुबह से इलाके में बिजली और पानी नहीं है, बुजुर्गों की तबीयत बिगड़ रही है और दवाइयां खत्म हो रही हैं।",
    );
    expect(byId["missing-person"]?.text).toBe(
      "My 6-year-old child is missing from the market near the bus stand. She was last seen 20 minutes ago.",
    );
    expect(byId["food-shortage"]?.text).toBe(
      "इलाके में खाद्य सामग्री की कमी है, लोगों को खाना नहीं मिल रहा है।",
    );
  });

  it("assigns the expected languages and unique ids", () => {
    const langs = DEMO_PRESETS.map((p) => p.language);
    expect(langs).toEqual(["en", "hinglish", "hi", "en", "hi"]);
    const ids = DEMO_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("every preset has non-empty context", () => {
    for (const p of DEMO_PRESETS) {
      expect(p.context.trim().length).toBeGreaterThan(0);
    }
  });
});
