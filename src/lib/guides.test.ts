import { describe, expect, it } from "vitest";
import { getGuide, GUIDES } from "./guides";

describe("guides", () => {
  it("returns a guide for every category with steps and a note", () => {
    for (const g of Object.values(GUIDES)) {
      expect(g.steps.length).toBeGreaterThan(0);
      expect(g.note.length).toBeGreaterThan(0);
    }
  });

  it("falls back to the OTHER guide for unknown categories", () => {
    expect(getGuide("NOT_A_CAT" as never)).toBe(GUIDES.OTHER);
  });

  it("references 112 and generic guidance but not specific directory numbers", () => {
    const all = Object.values(GUIDES)
      .map((g) => g.steps.join(" ") + " " + g.note)
      .join("\n");
    expect(all).toContain("112");
    expect(all).not.toMatch(/\b(1078|1070|1098|1091)\b/);
  });
});
