import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import Home from "./page";
import { TriageDashboard } from "@/components/TriageDashboard";
import { mergeTriageWithDirectory } from "@/lib/emergencyDirectory";
import type { CrisisAnalysis, GeminiTriage } from "@/types/crisis";

const fixtureTriage: GeminiTriage = {
  incidentCategory: "FLOOD",
  urgencyLevel: "CRITICAL_P1",
  detectedLanguage: "en",
  observedFacts: [{ text: "Water rising near the school", source: "user_text" }],
  potentialRisks: [{ hazard: "Electrocution", detail: "Water near live wires" }],
  actionPlan: [
    { step: 1, text: "Move to high ground away from the water" },
    { step: 2, text: "Call 112 and share the location" },
  ],
  missingIntel: [{ field: "exact landmark", why: "Responders need a meeting point" }],
  executiveSummary: "Flood spreading near the school; children may be stranded.",
};

function makeAnalysis(): CrisisAnalysis {
  return mergeTriageWithDirectory(fixtureTriage, { lat: 28.6139, lng: 77.209 });
}

describe("LIFEBridge UI — construction smoke", () => {
  it("renders the command-center page (header, input panel, empty state)", () => {
    const html = renderToString(<Home />);
    expect(html).toContain("LIFEBridge");
    expect(html).toContain("Analyze crisis");
    expect(html).toContain("Call 112 first in immediate danger");
    expect(html).toContain("No analysis yet");
    expect(html).toContain("Flooded School"); // demo pills render
  });

  it("renders the real triage dashboard: disclaimer, evidence, checklist, resources, share", () => {
    const html = renderToString(<TriageDashboard analysis={makeAnalysis()} />);
    expect(html).toContain("AI Triage Estimate"); // amber safety disclaimer
    expect(html).toContain("Confirmed / Observed Facts");
    expect(html).toContain("Potential Secondary Risks");
    expect(html).toContain("Action Planner");
    expect(html).toContain("Still needed for responders");
    expect(html).toContain("Verified helplines");
    expect(html).toContain("112"); // hardcoded directory number surfaced
    expect(html).toContain("Read steps aloud");
    expect(html).toContain("Share via WhatsApp");
    expect(html).toContain("Copy for WhatsApp / Authorities");
    // The report card includes the hardcoded resources, never model-generated ones.
    expect(html).toContain("NDRF");
  });
});
