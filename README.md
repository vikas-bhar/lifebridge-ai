# LIFEBridge AI — From Crisis to Action

A hackathon-winning, multimodal crisis-triage prototype: messy real-world inputs (text, photos/WhatsApp
screenshots, and live voice notes in English/Hindi/Hinglish) become a structured, verifiable triage
dashboard, a step-by-step life-safety action plan, and a copy-pasteable dispatch report — with
**hardcoded, verified emergency numbers** and a hard separation between observed facts and inferred risks.

> **Safety first:** LIFEBridge AI is a decision-support prototype, not an emergency service. In immediate
> danger, call **112** directly. The AI is unverified field guidance.

![LIFEBridge landing](docs/screenshots/home.png)
![Flood triage dashboard](docs/screenshots/dashboard-flood.png)
![Hindi (Hinglish) triage dashboard](docs/screenshots/dashboard-hindi.png)

---

## Problem

During a crisis, people send fragmented, multilingual, multimodal messages ("NH-44 pe truck aur car ka
accident hua hai…", forwarded WhatsApp panic, photos of flooded streets). Responders and bystanders need
fast, structured guidance, but LLMs tend to hallucinate phone numbers and addresses. LIFEBridge solves both
halves: **structure the chaos** and **never invent a contact**.

## Challenge → feature map

| Challenge requirement | How LIFEBridge delivers it |
|---|---|
| 1. Smart Input (text, images, voice, screenshots) | Textarea, drag-&drop image/screenshot with preview, `MediaRecorder` voice note (native Hindi/Hinglish speech → Gemini, no separate STT), GPS toggle. |
| 2. AI Analysis (Gemini, classify urgency) | Gemini 2.5 Flash with a strict JSON `responseSchema` → incident category, **urgency (P1/P2/P3)**, detected language, observed facts, inferred risks. |
| 3. Action Planner | Numbered, checkable 4-step life-safety planner (with hands-free text-to-speech readout). |
| 4. Resource Connection (verified services/NGOs/shelters) | Hardcoded India helpline directory keyed by category + a Google Maps deep link for nearest hospitals/relief shelters (optionally centred on GPS). **No fabricated contacts.** |
| 5. Smart Reporting | Plain-text dispatch report: **Copy** for authorities/WhatsApp and **Share via WhatsApp** (`wa.me`). |
| 6. Multilingual (Hindi + English) | Native multilingual input; language detected and shown; TTS reads steps in `hi-IN`/`en-IN`. |
| Extra scenarios (missing persons, food shortages) | Categories **Missing person** and **Food shortage** with their own verified helpline routing. |
| *Do not fabricate contacts / treat AI as fact* | Schema has no contact fields; resources come only from the hardcoded directory; amber disclaimer on every screen; fact vs. inference separated; demo mode clearly labeled. |

## Architecture

```
Browser (Next.js App Router, React 19)
├─ InputPanel (client)
│  ├─ textarea (EN / HI / Hinglish)
│  ├─ drag-drop / picker image or WhatsApp screenshot (preview + remove)
│  ├─ MediaRecorder voice note (audio blob → Gemini, no separate STT)
│  ├─ Share GPS toggle (navigator.geolocation)
│  └─ one-click demo presets (auto-run, incl. missing child & food shortage)
│        │  multipart/form-data (text, image?, audio?, lat?, lng?)
│        ▼
│  POST /api/analyze  (route handler)
│     ├─ inline base64 parts for image/audio
│     ├─ Gemini 2.5 Flash  (responseMimeType=application/json + strict responseSchema)
│     │     ↳ returns TRIAGE ONLY: category, urgency, language, observedFacts,
│     │       potentialRisks, actionPlan, missingIntel, executiveSummary
│     │     ↳ schema contains NO phone/address/NGO fields → fabrication is structurally impossible
│     └─ mergeTriageWithDirectory(triage, location)
│           ↳ resources = hardcoded directory keyed by incidentCategory
│           ↳ mapsUrl = Google Maps deep link (optionally centred on GPS)
│           ↳ safetyDisclaimer + model/isDemo metadata
│        ▼
│  TriageDashboard (client)
│     ├─ urgency banner (P1/P2/P3) + language + category
│     ├─ executive summary + speechSynthesis readout
│     ├─ 2-column evidence grid (Observed Facts | Potential Risks)
│     ├─ checklist action planner
│     ├─ missing-intel box
│     ├─ verified helplines (tel:) + maps button
│     └─ copy-for-authorities / share-via-WhatsApp report card
```

## Anti-hallucination safety design (the differentiator)

1. **Zero fabricated contacts.** The Gemini `responseSchema` has **no field** for phone numbers, addresses,
   or NGO names. The resource panel is populated exclusively by `mergeTriageWithDirectory` from the hardcoded
   `DIRECTORY` in `src/lib/emergencyDirectory.ts`, keyed by the model's `incidentCategory`. A model that
   hallucinates a number can never leak it into the UI — proven by `src/lib/emergencyDirectory.test.ts`,
   which feeds a fake number and asserts every output resource belongs to the directory. Also verified at
   runtime: a fake number typed in the input never appears in the resource list.
2. **Fact vs. inference separation.** The schema forces `observedFacts` (what was seen/heard) and
   `potentialRisks` (AI-inferred hazards) into distinct arrays.
3. **Human-in-the-loop.** Every screen carries the amber disclaimer:
   *"AI Triage Estimate — Unverified field data. Confirm locally and call 112 in immediate life-threatening emergencies."*
4. **Deterministic directory.** All numbers live in one source of truth (`DIRECTORY`). Nothing is generated
   at render time.
5. **Honest mode labeling.** Demo output is labeled `DEMO MODE`; real Gemini output shows the model ID. No
   unverified result is presented as confirmed fact.

## Categories & demos

Nine incident categories: Flood, Road accident, Medical, Fire, Electrical, Structural collapse,
**Missing person**, **Food shortage**, Other. Five one-click demos (each auto-runs and shows the full
dashboard): Flooded School (English), Highway Accident (Hinglish), Forwarded WhatsApp Panic (Hindi),
Missing Child (English), Food Shortage (Hindi).

## Stack

- Next.js 16 (App Router) · React 19 · TypeScript
- Tailwind CSS 4
- `@google/genai` (Gemini 2.5 Flash)
- `lucide-react` icons
- Browser APIs: `MediaRecorder`, `navigator.geolocation`, `speechSynthesis`, `navigator.clipboard`
- Vitest for pure-logic + UI construction smoke tests

## Setup

```bash
npm install
# optional: add your Gemini API key for live model analyses
echo "GEMINI_API_KEY=your_key_here" > .env.local
npm run dev
# open http://localhost:3000
```

- **No `GEMINI_API_KEY`?** The app runs in a clearly labeled **demo mode** with a deterministic keyword
  triage, so judges can exercise the full UI immediately — resources still come only from the hardcoded
  directory (no invented contacts).
- **With `GEMINI_API_KEY`**, analyses are routed to Gemini 2.5 Flash and merged with the verified directory.

## Scripts

```bash
npm run dev        # dev server
npm run build      # production build (typecheck + build)
npm start          # serve production build
npm test           # Vitest acceptance tests (logic + UI smoke)
npm run lint       # ESLint
```

## Demo script for judges (2 minutes)

1. Land on the command center; click **Flooded School (English)** → dashboard appears instantly (Demo Mode).
2. Show the urgency badge (CRITICAL P1), language (English), observed facts vs. potential risks, the
   checkable action planner, and the **Verified helplines** (112/108/1078/1070/1098) with the maps link.
3. Click **Forwarded WhatsApp Panic (Hindi)** → show Hindi input, detected language, and the same safe
   resource merging.
4. (Optional, with a key) type a custom Hinglish report and Analyze to show the live Gemini path.

## Files

- `src/types/crisis.ts` — interfaces for the Gemini schema, verified resources, presets, analysis.
- `src/lib/emergencyDirectory.ts` — hardcoded India directory + category routing + maps deep links + merge.
- `src/lib/modelChain.ts` — ordered Gemini model attempts (spec model → fallbacks) + availability detector.
- `src/lib/demoPresets.ts` — five realistic one-click scenarios (first three verbatim from spec).
- `src/app/api/analyze/route.ts` — FormData → base64 parts → Gemini (strict schema, with model fallback) → directory merge (+ labeled demo fallback).
- `src/components/InputPanel.tsx` — multimodal command center (text, drag-drop image, voice, GPS, one-click demos).
- `src/components/TriageDashboard.tsx` — triage view, checklist, TTS, resources, share card.
- `src/app/page.tsx` — responsive command-center layout.
- `src/app/page.test.tsx` — UI construction smoke tests (real page + dashboard trees).
- `public/manifest.webmanifest` — web app manifest (standalone display, icons, theme color).
- `public/sw.js` — service worker: precached shell, offline navigation fallback, static-asset caching; never caches `/api/*`.
- `public/icons/*.png` — generated 192/512/maskable/apple-touch icons.
- `src/components/PwaRegister.tsx` — registers `/sw.js` in production builds.
- `src/components/PwaInstall.tsx` — "Install LIFEBridge" prompt via `beforeinstallprompt`.
- `scripts/gen-icons.mjs` — dependency-free PNG icon generator (`node scripts/gen-icons.mjs`).
- `README.md` — this file.

## Verification

- `npm test` — **15 tests**: directory completeness (7 numbers), 112 in every category, deterministic
  category routing (incl. missing person / food shortage), no-fabrication (merge never leaks model
  contacts), maps URL building, verbatim presets, model fallback ordering/availability, and 2 UI construction smoke tests.
- `npm run build` — production build/typecheck (static `/` + dynamic `/api/analyze`).
- `npm run lint` — ESLint clean.
- End-to-end against the production server: homepage 200; demo analyze returns correct category/urgency/
  resources; a fake phone number in the input never leaks into resources.
- PWA assets: `/manifest.webmanifest` → `application/manifest+json`; `/sw.js` → `application/javascript`;
  all icons → `image/png`. In a browser the service worker registers and is **active** at `/`, the manifest
  parses (standalone, 192/512/maskable icons), and `beforeinstallprompt` fires.

## PWA

- **Installable:** web manifest + 192/512/maskable icons + an in-app install prompt (Chromium/Edge);
  iOS uses Share → Add to Home Screen, Firefox uses the browser's install UI.
- **Offline shell:** `/sw.js` precaches the app shell (HTML/JS/CSS/icons); the dashboard and UI load offline.
- **Live data only:** `/api/analyze` is a POST and is never cached, so triage always uses the current model/directory.

## Submission checklist

- [x] Working web application (Next.js app, builds and runs).
- [x] Meaningful Gemini API integration (`@google/genai`, strict JSON schema; `gemini-2.5-flash` primary with automatic fallback to currently-available models, `GEMINI_MODEL` override).
- [x] README explaining the solution and functionality (this file, with screenshots).
- [x] Screenshots (`docs/screenshots/`).
- [ ] Public GitHub repository — commit this repo and push to a **public** GitHub repo (see below).
- [ ] (Optional) short demo video — record `npm run dev` while running the demo script above.

## Publish to a public GitHub repo

This repo is initialized with git but has no remote. To make it public:

```bash
cd lifebridge-ai
git add -A
git commit -m "LIFEBridge AI: multimodal crisis triage with verified resources"   # if not already committed
# Option A — GitHub CLI (install: brew install gh)
gh auth login
gh repo create lifebridge-ai --public --source=. --remote=origin --push
# Option B — create an empty public repo on github.com, then:
git remote add origin https://github.com/<your-username>/lifebridge-ai.git
git push -u origin main
```

> Note: do **not** commit `.env.local` (it contains `GEMINI_API_KEY`); it is git-ignored. Only
> `.env.example` is included.
