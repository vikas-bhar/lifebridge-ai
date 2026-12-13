import { describe, expect, it } from "vitest";
import { DEMO_PRESETS } from "@/lib/demoPresets";

const EN_FLOOD = "Children are stuck near the school, roads are blocked and water levels are rising.";
const HI_ACCIDENT = "हाईवे पर सड़क दुर्घटना हुई है, दो लोग घायल हैं और मदद की तुरंत जरूरत है।";

describe("demoPresets (spec one-click buttons)", () => {
  it("has the two exact spec buttons plus extras, with unique ids", () => {
    expect(DEMO_PRESETS.length).toBeGreaterThanOrEqual(2);
    const byId = Object.fromEntries(DEMO_PRESETS.map((p) => [p.id, p]));
    expect(byId["flood-school"]?.text).toBe(EN_FLOOD);
    expect(byId["flood-school"]?.label).toBe("Load Flood Example (EN)");
    expect(byId["accident-hindi"]?.text).toBe(HI_ACCIDENT);
    expect(byId["accident-hindi"]?.label).toBe("Load Accident Example (हिन्दी)");
    const ids = DEMO_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("assigns the expected languages and non-empty contexts", () => {
    const langs = DEMO_PRESETS.map((p) => p.language);
    expect(langs.slice(0, 2)).toEqual(["en", "hi"]);
    for (const p of DEMO_PRESETS) {
      expect(p.context.trim().length).toBeGreaterThan(0);
      expect(["en", "hi", "hinglish"]).toContain(p.language);
    }
  });
});