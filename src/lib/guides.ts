// Offline quick guides per incident category — static, deterministic content that
// works with no network (bundled with the app / PWA). These are general safety
// guidance, NOT fabricated contacts or verified facts: they say to call 112 /
// follow the dispatcher and local authorities. No specific facility numbers or
// addresses are invented.

import type { IncidentCategory } from "@/types/crisis";

export interface Guide {
  title: string;
  steps: string[];
  note: string;
}

export const GUIDES: Record<IncidentCategory, Guide> = {
  FLOOD: {
    title: "Flood / rising water",
    steps: [
      "Move to higher ground immediately; avoid walking or driving through moving water.",
      "Call 112 and tell the control room your location and what is happening.",
      "Do not touch electrical switches or wires if you are wet or near water.",
      "Help children, older adults, and anyone with disabilities to safety first.",
      "Wait for responders; do not return to flooded areas until officials say it is safe.",
    ],
    note: "General guidance. Always follow local authorities and the dispatcher.",
  },
  ACCIDENT: {
    title: "Road accident",
    steps: [
      "Check for danger (traffic, fire, fuel leak) before helping; do not move a seriously injured person unless in immediate danger.",
      "Call 112; do not move the vehicle unless it blocks the road dangerously.",
      "If trained, control bleeding with pressure and keep the person warm and still.",
      "Warn other drivers; use hazard lights/reflectors if safe.",
      "Stay with the injured until help arrives.",
    ],
    note: "General guidance. Do not move an injured person unless they are in immediate danger.",
  },
  MEDICAL: {
    title: "Medical emergency",
    steps: [
      "Call 112 (or your local emergency number) right away and follow the dispatcher's instructions.",
      "Start CPR if the person is unresponsive and not breathing normally and you are trained.",
      "Do not give food or drink to an unconscious or drowsy person.",
      "Gather medical info (blood type, allergies, conditions, medications) if you have it.",
      "Stay with the person and keep the line open.",
    ],
    note: "General guidance. Follow the dispatcher; this is not medical advice.",
  },
  FIRE: {
    title: "Fire",
    steps: [
      "Call 112; get out of the building and stay out.",
      "Stay low under smoke; cover nose and mouth if possible.",
      "Do not use elevators; use stairs.",
      "Close doors behind you to slow the fire; do not re-enter.",
      "Meet responders at the agreed point.",
    ],
    note: "General guidance. Life safety first; do not fight a large fire yourself.",
  },
  ELECTRIC: {
    title: "Electrical hazard",
    steps: [
      "Do not touch a person in contact with a live wire; switch off power at the source if safe.",
      "Call 112 / the power provider.",
      "Keep others away; do not touch damaged cables.",
      "If the person is clear and unconscious, start first aid/CPR if trained.",
      "Wait for qualified responders.",
    ],
    note: "General guidance. Do not approach downed or live wires.",
  },
  STRUCTURAL: {
    title: "Structural collapse",
    steps: [
      "Get to safety; do not enter a collapsing structure.",
      "Call 112 and give the location and what you saw.",
      "Do not move someone unless they are in immediate danger (e.g., fire).",
      "Watch for secondary hazards (dust, gas, further collapse).",
      "Follow responder directions.",
    ],
    note: "General guidance. Do not attempt rescues without training and protection.",
  },
  MISSING_PERSON: {
    title: "Missing person",
    steps: [
      "Call 112 / the police and give the last known location, description, and time last seen.",
      "Share recent photos and any details you have.",
      "Search safe nearby areas with a group; do not put yourself in danger.",
      "Keep the phone on and answer calls from responders.",
      "Report updates to the police as you learn them.",
    ],
    note: "General guidance. For a child or vulnerable person, call immediately.",
  },
  FOOD_SHORTFAGE: {
    title: "Food / supply shortage",
    steps: [
      "Contact local authorities or your state control room (112) and ask about relief distribution.",
      "Help vulnerable neighbors (elderly, children, pregnant) get supplies.",
      "Store water and non-perishables safely; avoid crowding.",
      "Share verified information only; do not spread rumors.",
      "Check on people with medical needs for medication/food.",
    ],
    note: "General guidance. Use official channels for relief info.",
  },
  OTHER: {
    title: "Other emergency",
    steps: [
      "Call 112 (or your local emergency number) and follow the dispatcher.",
      "Make the area safe if you can do so without risk.",
      "Help only if you are trained and it is safe to do so.",
      "Stay on the line and give clear location and details.",
      "Keep others away from the hazard.",
    ],
    note: "General guidance. When in doubt, call 112.",
  },
};

export function getGuide(category: IncidentCategory): Guide {
  return GUIDES[category] ?? GUIDES.OTHER;
}
