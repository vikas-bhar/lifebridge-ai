import { mergeTriageWithDirectory } from "@/lib/emergencyDirectory";
import type { CrisisAnalysis, GeminiTriage } from "@/types/crisis";
import type { MedicalProfile } from "@/lib/profile";
import type { EmergencyContact } from "@/lib/contacts";
import type { SavedReport } from "@/lib/history";

export const fixtureTriage: GeminiTriage = {
  urgency: "CRITICAL",
  category: "FLOOD",
  detected_language: "en",
  summary: "Flood spreading near the school; children may be stranded.",
  risks: ["Water near live wires", "Escape routes may be cut off"],
  action_steps: [
    { step: 1, text: "Move to high ground away from the water" },
    { step: 2, text: "Call 112 and share the location" },
  ],
  resource_categories: ["general", "disaster"],
};

export function makeAnalysis(): CrisisAnalysis {
  return mergeTriageWithDirectory(fixtureTriage, { lat: 28.6139, lng: 77.209 });
}

export function makeProfile(): MedicalProfile {
  return { bloodType: "O+", allergies: "", conditions: "", medications: "", notes: "" };
}

export function makeContact(overrides: Partial<EmergencyContact> = {}): EmergencyContact {
  return { id: "1", name: "Sam", phone: "9000000001", relation: "Family", ...overrides };
}

export function makeReport(): SavedReport {
  return { id: "r1", analysis: makeAnalysis(), savedAt: "2026-12-01T00:00:00.000Z" };
}