// Emergency contacts (ICE) — on-device only (localStorage). Sample contacts are
// shipped so the flow works out of the box; the user can edit/replace them.
// These are user/sample data, never AI-generated, and the app never sends anything
// on its own — it builds an SMS/WhatsApp deep link the user taps.

import { createLocalStore } from "./localStore";

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relation: string;
}

export const SEED_CONTACTS: EmergencyContact[] = [
  { id: "c1", name: "Riya (sister)", phone: "+919000000001", relation: "Family" },
  { id: "c2", name: "Amit (neighbor)", phone: "+919000000002", relation: "Neighbor" },
];

export const contactsStore = createLocalStore<EmergencyContact[]>(
  "lifebridge.contacts.v1",
  SEED_CONTACTS,
  { isValid: (v): v is EmergencyContact[] => Array.isArray(v) },
);

export interface AlertInput {
  summary: string;
  location: string;
  category?: string;
  profileLines?: string[];
}

/** Builds a plain-text alert for contacts. No fabrication: only what the user
 *  provided plus the app's fixed safety line. */
export function buildAlertText(input: AlertInput): string {
  const lines = ["LIFEBridge AI — EMERGENCY ALERT", `Situation: ${input.summary}`];
  if (input.category) lines.push(`Category: ${input.category}`);
  if (input.location) lines.push(`Location: ${input.location}`);
  for (const line of input.profileLines ?? []) lines.push(line);
  lines.push("Please help / call 112 if this is an emergency. (LIFEBridge AI is a decision-support prototype; it does not call anyone for you.)");
  return lines.join("\n");
}

const dial = (phone: string) => phone.replace(/[^\d+]/g, "");
const waDigits = (phone: string) => phone.replace(/\D/g, "");

export function smsLink(phone: string, text: string): string {
  return `sms:${dial(phone)}?body=${encodeURIComponent(text)}`;
}

export function waLink(phone: string, text: string): string {
  return `https://wa.me/${waDigits(phone)}?text=${encodeURIComponent(text)}`;
}
