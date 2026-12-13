/**
 * LIFEBridge AI — one-click demo scenarios.
 * The first two are the exact spec one-click buttons (EN flood + Hindi accident);
 * the rest cover missing-person, food-shortage, and a Hinglish highway scenario.
 */

export interface DemoPreset {
  id: string;
  label: string;
  language: "en" | "hi" | "hinglish";
  text: string;
  context: string;
}

export const DEMO_PRESETS: readonly DemoPreset[] = [
  {
    id: "flood-school",
    label: "Load Flood Example (EN)",
    language: "en",
    text: "Children are stuck near the school, roads are blocked and water levels are rising.",
    context: "Heavy rain; standing water on access roads; possible school lockdown.",
  },
  {
    id: "accident-hindi",
    label: "Load Accident Example (हिन्दी)",
    language: "hi",
    text: "हाईवे पर सड़क दुर्घटना हुई है, दो लोग घायल हैं और मदद की तुरंत जरूरत है।",
    context: "Highway collision; two injured; immediate help needed.",
  },
  {
    id: "highway-accident",
    label: "Highway Accident (Hinglish)",
    language: "hinglish",
    text: "NH-44 pe truck aur car ka accident hua hai, do log injured hain aur traffic jam hai, jaldi help chahiye.",
    context: "NH-44; two-vehicle collision; two injured; heavy traffic blocking the lane.",
  },
  {
    id: "whatsapp-panic",
    label: "Forwarded WhatsApp Panic (Hindi)",
    language: "hi",
    text: "सुबह से इलाके में बिजली और पानी नहीं है, बुजुर्गों की तबीयत बिगड़ रही है और दवाइयां खत्म हो रही हैं।",
    context: "Forwarded family panic message; power and water outage; elderly health worsening; medicines running out.",
  },
  {
    id: "missing-person",
    label: "Missing Child (English)",
    language: "en",
    text: "My 6-year-old child is missing from the market near the bus stand. She was last seen 20 minutes ago.",
    context: "A young child disappeared from a busy market; last seen 20 minutes ago.",
  },
  {
    id: "food-shortage",
    label: "Food Shortage (Hindi)",
    language: "hi",
    text: "इलाके में खाद्य सामग्री की कमी है, लोगों को खाना नहीं मिल रहा है।",
    context: "Community food shortage; residents are not getting rations.",
  },
];