import { describe, expect, it } from "vitest";
import { respondersLines, DEFAULT_PROFILE } from "./profile";

describe("profile", () => {
  it("returns only non-empty responders lines", () => {
    const lines = respondersLines({
      bloodType: "O+",
      allergies: "penicillin",
      conditions: "",
      medications: "",
      notes: "",
    });
    expect(lines).toEqual(["Blood type: O+", "Allergies: penicillin"]);
  });

  it("returns empty lines for a blank profile", () => {
    expect(respondersLines(DEFAULT_PROFILE)).toEqual([]);
  });
});
