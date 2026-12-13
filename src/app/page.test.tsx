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

const fixtureProfile = {
  bloodType: "O+",
  allergies: "",
  conditions: "",
  medications: "",
  notes: "",
};

function makeAnalysis(): CrisisAnalysis {
  return mergeTriageWithDirectory(fixtureTriage, { lat: 28.6139, lng: 77.209 });
}

describe("LIFEBridge UI — construction smoke", () => {
  it("renders the new onboarding shell: nav, empty state, example, primary CTA, SOS", () => {
    const html = renderToString(<Home />);
    expect(html).toContain("LIFEBridge");
    expect(html).toContain("New Report");
    expect(html).toContain("History");
    expect(html).toContain("Settings");
    expect(html).toContain("Describe the situation");
    expect(html).toContain("Get my action plan");
    expect(html).toContain("Flooded School"); // example chip
    expect(html).toContain("Call 112");
    expect(html).toContain("No account or API key needed");
    expect(html).toContain("SOS"); // floating emergency button
  });

  it("renders the real triage dashboard: disclaimer, evidence, checklist, resources, offline guide, responders, SOS", () => {
    const html = renderToString(
      <TriageDashboard
        analysis={makeAnalysis()}
        onSave={() => {}}
        profile={fixtureProfile}
        onOpenSos={() => {}}
      />,
    );
    expect(html).toContain("AI Triage Estimate"); // amber safety disclaimer
    expect(html).toContain("Confirmed / Observed Facts");
    expect(html).toContain("Potential Secondary Risks");
    expect(html).toContain("Action Planner");
    expect(html).toContain("Still needed for responders");
    expect(html).toContain("Verified helplines");
    expect(html).toContain("112"); // hardcoded directory number surfaced
    expect(html).toContain("NDRF");
    expect(html).toContain("Read steps aloud");
    expect(html).toContain("Save report");
    expect(html).toContain("Report and share");
    expect(html).toContain("Copy for WhatsApp / Authorities");
    expect(html).toContain("Share via WhatsApp");
    // Emergency-app additions
    expect(html).toContain("Offline quick guide");
    expect(html).toContain("For responders");
    expect(html).toContain("Blood type: O+");
    expect(html).toContain("SOS");
  });
});
