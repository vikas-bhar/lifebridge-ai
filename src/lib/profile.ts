// Medical / emergency profile — on-device only (localStorage). Shown to
// responders and included in contact alerts. Never AI-generated.

import { createLocalStore } from "./localStore";

export interface MedicalProfile {
  bloodType: string;
  allergies: string;
  conditions: string;
  medications: string;
  notes: string;
}

export const DEFAULT_PROFILE: MedicalProfile = {
  bloodType: "",
  allergies: "",
  conditions: "",
  medications: "",
  notes: "",
};

export const profileStore = createLocalStore<MedicalProfile>(
  "lifebridge.profile.v1",
  DEFAULT_PROFILE,
  { isValid: (v): v is MedicalProfile => !!v && typeof v === "object" },
);

/** Non-empty lines for responders / alerts. */
export function respondersLines(p: MedicalProfile): string[] {
  const lines: string[] = [];
  if (p.bloodType) lines.push(`Blood type: ${p.bloodType}`);
  if (p.allergies) lines.push(`Allergies: ${p.allergies}`);
  if (p.conditions) lines.push(`Conditions: ${p.conditions}`);
  if (p.medications) lines.push(`Medications: ${p.medications}`);
  if (p.notes) lines.push(`Notes: ${p.notes}`);
  return lines;
}
