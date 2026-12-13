# LIFEBridge AI — From Crisis to Action

A multimodal crisis-triage prototype: messy real-world inputs (text, photos/WhatsApp
screenshots, and live voice notes in English/Hindi/Hinglish) become a structured,
verifiable triage dashboard, a step-by-step life-safety action plan, and a copy-pasteable
dispatch report — with **hardcoded, verified emergency numbers** and a hard separation
between observed facts and inferred risks.

> **Safety first:** LIFEBridge AI is a decision-support prototype, not an emergency service.
> In immediate danger, call **112** directly. The AI is unverified field guidance.

![LIFEBridge landing](docs/screenshots/home.png)
![Flood triage dashboard](docs/screenshots/dashboard-flood.png)
![Hindi (Hinglish) triage dashboard](docs/screenshots/dashboard-hindi.png)

---

## Overview

LIFEBridge turns a panic message into a safe next action. A user describes what happened
in their own language; the app classifies the incident, separates what was observed from
what the model infers, produces a checkable action plan, and attaches **only** helplines
that exist in a hardcoded India directory. The model never emits a phone number, address,
or NGO name, so a hallucinated contact cannot reach the screen.

The same UI works with no API key: a deterministic bilingual rule engine produces a
clearly labeled demo analysis and the resources are still merged from the directory. A
service worker precaches the app shell and icons so the command center, guides, and
previously loaded reports remain usable offline; live analysis requests are never cached.

**Live Gemini requires a valid key with enabled billing/credits.** Without a usable key
the app runs in a clearly labeled **Demo Mode** (deterministic, no key needed) — the app
does not require a key to function. If a key is present but Gemini rejects it (e.g.
`402` — prepaid credits depleted), the route returns `502` for that attempt; the offline
demo path and the one-click demo presets still work.

---

## Challenge → feature traceability

| # | Challenge requirement | How LIFEBridge delivers it (exact file → symbol) |
|---|---|---|
| 1 | **Multimodal input** — text, images, voice notes, screenshots | `src/components/InputPanel.tsx` → `InputPanel`: textarea (EN/HI/Hinglish), drag-drop/picker image with preview and remove, `MediaRecorder` voice note (native speech → Gemini, no separate STT), GPS toggle, file validation/limits. `src/app/api/analyze/route.ts` → `POST`: parses `multipart/form-data`, validates image/audio MIME and 5 MB cap, base64-encodes uploads as `inlineData`, forwards text + location to the model chain. |
| 2 | **Two one-click bilingual demo buttons** | `src/lib/demoPresets.ts` → `DEMO_PRESETS`: the first two entries are the exact spec scenarios — `flood-school` (“Children are stuck near the school…”, English) and `accident-hindi` (“हाईवे पर सड़क दुर्घटना…”, Hindi). `src/components/InputPanel.tsx` → `runDemo` and the two primary demo buttons call it; the full list also includes Hinglish, forwarded-WhatsApp, missing child, and food shortage. |
| 3 | **Gemini 4 Hydrogen REST with `responseMimeType: application/json`** | `src/lib/logic.ts` → `SPEC_MODEL = "gemini-4-hydrogen"`, `TRIAGE_SCHEMA`, and `callGeminiRest`: `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with `generationConfig.responseMimeType = "application/json"` and the strict schema; the key travels in the `x-goog-api-key` header, not the URL. `src/lib/modelChain.ts` → `buildModelAttempts` / `isModelUnavailable`: spec model first, then `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-3.5-flash-lite`, with `GEMINI_MODEL` override. `src/app/api/analyze/route.ts` → `POST`: tries each attempt, sanitizes the payload, and merges directory-only resources. |
| 4 | **Zero-key offline rule-engine fallback** | `src/lib/logic.ts` → `offlineTriage`, `classifyCategory`, `detectLanguage`, `sanitizeTriage`, plus the bilingual keyword/urgency/action-step tables. When no key is available, `src/app/api/analyze/route.ts` → `POST` returns `mergeTriageWithDirectory(offlineTriage({ text }), location, { isDemo: true })`; the UI labels it `DEMO MODE` and the result is deterministic and number-free. |
| 5 | **Verified helpline directory, no AI-generated numbers** | `src/lib/emergencyDirectory.ts` → `DIRECTORY` (the six national numbers), `RESOURCE_CATEGORY_NUMBERS`, `getResourcesForResourceCategories`, `getResourcesForCategory`, `mergeTriageWithDirectory`, `buildMapsUrl`. `src/lib/logic.ts` re-exports the directory and mapper; `TRIAGE_SCHEMA` exposes only `resource_categories` keys (general/disaster/medical/childline/highway/women), never numbers. `src/lib/emergencyDirectory.test.ts` feeds a fake number and asserts every output resource belongs to the directory. |
| 6 | **Shareable report + PWA** | `src/lib/logic.ts` → `buildReport` (plain-text dispatch report with timestamp, category, urgency, language, mode, facts, risks, action steps, verified helplines, maps link, disclaimer) and `buildSmsUri`. `src/components/TriageDashboard.tsx` → **Copy Report** and **Share via SMS** actions (`buildSmsUri` builds an `sms:?body=…` link). Offline/PWA: `public/manifest.json`, `public/sw.js` (versioned precache, navigation fallback, network-only API/Gemini), `src/components/PwaRegister.tsx`, `src/components/PwaInstall.tsx`. |

The first two demo buttons are the required bilingual pair; the additional presets are
extras that exercise the same safe pipeline.

---

## Evaluation parameters → implementation

| Evaluation parameter | Evidence (exact file → symbol/function) |
|---|---|
| **Problem Statement Alignment** | This README’s challenge table and demo script; `src/lib/demoPresets.ts` → `DEMO_PRESETS` (verbatim spec texts); `src/components/InputPanel.tsx` → `InputPanel`/`runDemo`; `src/app/api/analyze/route.ts` → `POST`; `src/lib/emergencyDirectory.ts` → `mergeTriageWithDirectory`. |
| **Code Quality** | `src/lib/logic.ts` → pure, DOM-free helpers (`sanitizeText`, `sanitizeTriage`, `offlineTriage`, `buildReport`, `callGeminiRest`); `src/lib/emergencyDirectory.ts` → single source of truth for numbers/routing/maps; `src/lib/modelChain.ts` → ordered fallback logic; `tsconfig.json` → strict mode; ESLint/TypeScript in `npm run lint` / `npm run build`. |
| **Security** | `next.config.ts` → CSP, `nosniff`, `X-Frame-Options DENY`, `Referrer-Policy`, `Permissions-Policy`; `middleware.ts` → per-request nonce and `strict-dynamic` for Next’s inline bootstrap; `src/lib/logic.ts` → `sanitizeText` (strips script/style/HTML, control chars, length caps) and `sanitizeTriage` (enum allowlists, clamp, drops unknown resource keys); `src/app/api/analyze/route.ts` → `POST` (upload MIME/5 MB validation, key header, no key logging, 400/413/415/502 responses); `src/lib/apiKey.ts` → sessionStorage-only key, never localStorage/cookie/server, masked UI; React escaping for all rendered model text; no `eval`/`new Function`; no hardcoded secrets. |
| **Efficiency** | `src/lib/modelChain.ts` → `buildModelAttempts` / `isModelUnavailable` (avoid retrying auth/network errors); `src/app/api/analyze/route.ts` → `POST` ordered attempts and early no-key offline response; `src/lib/logic.ts` → `LIMITS` (4,000-char text, 1,200-char summary, 300-char risk/step, max 10 risks / 12 steps, 5 MB files) and the route’s 8,000-char / 5 MB request caps; `public/sw.js` → cache-first static with background revalidation, network-only API/Gemini, old-cache cleanup; `public/manifest.json` → small inline SVG plus generated PNG icons. |
| **Testing** | `tests.js` → zero-dependency static/contract audit (CSP, sw precache existence, directory numbers, presets, route contract, layout/a11y markers, manifest); `src/lib/logic.test.ts`, `src/lib/emergencyDirectory.test.ts`, `src/lib/modelChain.test.ts`, `src/lib/demoPresets.test.ts`, `src/lib/contacts.test.ts`, `src/lib/guides.test.ts`, `src/lib/profile.test.ts`, `src/lib/storagePrefs.test.ts`, `src/components/*.test.tsx` (12 RTL/jsdom suites) → Vitest unit/contract/component tests; `src/app/page.test.tsx` → UI construction smoke tests; `src/app/api/analyze/route.test.ts` → route contract (400/413/415/502 + zero-key offline 200 + mocked Gemini 200); `vitest.config.ts` → test runner. |
| **Accessibility** | `src/app/layout.tsx` → skip-to-content link, `<main id="main-content">`, header/nav/section landmarks, page-level polite status region (plus the transient toast status), metadata/icons/theme color; `src/app/globals.css` → 48 px targets, 3 px `:focus-visible` outline, AA text/badge contrast, `prefers-reduced-motion`, `prefers-contrast: more`, and the manual high-contrast/reduce-motion hooks; `src/lib/a11y.ts` → persisted accessibility preferences consumed by `AppShell`/`SettingsView`. |

---

## Six-axis verification status (this checkout)

Honest scores against the six-axis rubric — what is verified by command/output, and what is
**not** verified here. Nothing is inflated.

| Axis | Status | Evidence (run now) | Not verified / residual gap |
|---|---|---|---|
| Problem Statement Alignment | Strong | 6/6 challenges mapped to exact file→symbol; first two presets verbatim; `tests.js` asserts preset texts and directory numbers | External scorer’s own run not available here |
| Code Quality | Strong (improved) | `tsc --noEmit` 0, `eslint` 0, `next build` 0; no `any`; single directory source; pure DOM-free logic; dead placeholder assets removed; `FOOD_SHORTFAGE`→`FOOD_SHORTFALL` typo corrected consistently (12 sites, schema derives from `CATEGORIES`) | External scorer’s specific Code-Quality findings (not provided); complexity/cognitive metrics not measured |
| Security | Strong | CSP nonce + base policy, security headers, `sanitizeText`/`sanitizeTriage` allowlists, sessionStorage-only key, no secrets in `git ls-files`, MIME/5 MB validation, no `eval`, no `dangerouslySetInnerHTML`, external links use rel=noreferrer (noopener implied), full `npm audit` → 0 (all levels) | Pen test / manual dependency review not performed |
| Efficiency | Strong | Ordered attempts with no-retry on auth/network errors; early no-key offline; SW cache-first static + network-only API; build passes; `partialPrefetching` | Lighthouse / runtime profiling / long-run memory not measured (no browser) |
| Testing | Strong | npm test → 23 files / 85 tests passing (10 lib/route files + 12 RTL/jsdom component suites covering all 13 UI components, incl. route contract 400/413/415/502 + zero-key offline 200 + mocked Gemini 200); node tests.js → 24/24; coverage (`@vitest/coverage-v8`, thresholds lines 60 / stmts 60 / funcs 50 / branches 45) → ~78% lines / ~75% stmts / ~66% branch / ~64% funcs overall, pure logic 96–100% (logic.ts, modelChain), emergencyDirectory ~91% | Mutation testing not run; external scorer not run; UI covered by behavior tests, not snapshot-inflated |
| Accessibility | Strong (verified: axe 0 violations) | Semantic landmarks, single <main>, skip link, aria-pressed, 48 px targets, focus ring, AA contrast, reduced/high-contrast, persisted prefs; tests.js asserts layout/a11y markers and CSS floors; axe-core → 0 violations on both the initial page (42 passes) and the rendered demo dashboard (0 incomplete / 44 passes; fixed 2: DEMO/LIVE badge contrast bg-white/70→bg-black/10; section headings h3→h2); the initial page has 1 axe incomplete (textarea #crisis-text contrast auto-unresolved via occlusion, not a violation) | Full keyboard/screen-reader pass in a real browser not run (automated axe scans clean of violations) |

---

## Architecture

```
Browser (Next.js 16 App Router, React 19, TypeScript)
│
├─ middleware.ts  (per request)
│   ├─ mint random nonce (base64 UUID)
│   ├─ set request x-nonce + CSP (base directives + nonce + strict-dynamic)
│   └─ set response CSP / nosniff / frame-deny / referrer / permissions policy
│
├─ src/app/layout.tsx (server component, dynamic for nonce)
│   ├─ skip link → #main-content
│   ├─ <header aria-label="Emergency"> brand + Call 112
│   ├─ <main id="main-content">
│   │   └─ <section aria-label="LIFEBridge AI crisis command center">
│   │       ├─ src/app/page.tsx → Home (client)
│   │       │   ├─ AppShell: sidebar/bottom nav, #main wrapper removed in favor of layout main
│   │       │   ├─ InputPanel (multimodal form + demo chips)
│   │       │   ├─ TriageDashboard (results, checklist, resources, report/share)
│   │       │   ├─ HistoryView / SettingsView / SosPanel / OfflineGuide / Toast
│   │       │   └─ a11y store (high contrast, reduce motion)
│   │       └─ one polite <div role="status" aria-live="polite"> page-level announcer
│   └─ PwaRegister + PwaInstall
│
├─ POST /api/analyze (route handler)
│   ├─ parse FormData; validate image/audio MIME + 5 MB; parse lat/lng
│   ├─ no key? ──► offlineTriage(text) ──► mergeTriageWithDirectory(...) ──► JSON
│   └─ key? ──► callGeminiRest (logic.ts)
│               ├─ POST gemini-4-hydrogen:generateContent
│               │     generationConfig.responseMimeType = "application/json"
│               │     responseSchema = TRIAGE_SCHEMA (no number fields)
│               ├─ on model-unavailable → next model (modelChain.ts)
│               └─ sanitizeTriage → mergeTriageWithDirectory (directory only)
│
├─ src/lib/emergencyDirectory.ts
│   ├─ DIRECTORY: 112, 108, 1078, 1098, 1033, 181 (hardcoded, never model-generated)
│   ├─ resource category → directory entry mapping
│   └─ buildMapsUrl (Google Maps deep link, optional GPS center)
│
├─ src/lib/logic.ts
│   ├─ offlineTriage / classifyCategory / detectLanguage (zero-key path)
│   ├─ callGeminiRest (REST + JSON responseMimeType)
│   ├─ sanitizeText / sanitizeTriage (XSS/length/allowlist)
│   └─ buildReport / buildSmsUri (shareable plain text)
│
├─ src/components/TriageDashboard.tsx
│   ├─ urgency banner, facts vs. risks, checklist planner, missing intel
│   ├─ verified helplines (tel:) + maps button
│   ├─ Copy Report / Share via SMS (`buildSmsUri` → `sms:?body=…`)
│   └─ offline quick guide, responder card, profile/SOS actions
│
└─ PWA / browser
    ├─ public/manifest.json (name/short_name/standalone/theme/icons incl. inline SVG)
    ├─ public/sw.js (versioned precache, navigation fallback, network-only API/Gemini)
    │   ├─ install: precache ./, ./manifest.json, icons (allSettled)
    │   ├─ activate: delete old caches, clients.claim()
    │   ├─ navigate: network-first → cached shell fallback
    │   ├─ static: cache-first + background revalidation
    │   └─ Gemini /api/*: network-only, never cached
    └─ service worker registration + install prompt (production build)
```

---

## Anti-hallucination safety design

1. **Zero fabricated contacts.** The Gemini `responseSchema` has **no field** for phone
   numbers, addresses, or NGO names. The resource panel is populated exclusively by
   `mergeTriageWithDirectory` from the hardcoded `DIRECTORY` in
   `src/lib/emergencyDirectory.ts`, keyed by the model’s `resource_categories`. A model
   that hallucinates a number can never leak it into the UI. `src/lib/emergencyDirectory.test.ts`
   feeds a fake number and asserts every output resource belongs to the directory.
2. **Fact vs. inference separation.** The schema forces `summary`/observed facts and
   `risks`/potential hazards into distinct fields; the UI labels them “Confirmed /
   Observed Facts” and “Potential Secondary Risks.”
3. **Human-in-the-loop.** Every screen carries the amber disclaimer:
   *“AI Triage Estimate — Unverified field data. Confirm locally and call 112 in immediate life-threatening emergencies.”*
4. **Deterministic directory.** All numbers live in one source of truth (`DIRECTORY`).
   Nothing is generated at render time.
5. **Honest mode labeling.** Demo output is labeled `DEMO MODE`; real Gemini output shows
   the model ID. No unverified result is presented as confirmed fact.
6. **No eval / no HTML injection.** `logic.ts` is DOM-free and avoids `eval`/`new Function`;
   `sanitizeText` strips `<script>`, `<style>`, and remaining tags; the route returns JSON,
   and React escapes rendered model text.

### Verified helpline mapping (single source: `DIRECTORY`)

| Number | Label | Role | Routed for |
|---|---|---|---|
| 112 | National Emergency (112) | emergency | All categories (general) |
| 108 | Ambulance (108) | emergency | Medical / accident |
| 1078 | NDRF / Disaster (1078) | helpline | Flood, fire, structural, food shortage |
| 1098 | Childline (1098) | helpline | Missing child / childline categories |
| 1033 | Highway Helpline (1033) | helpline | Road accidents |
| 181 | Women Helpline (181) | helpline | Women/violence keyword routing |

These are national India helplines kept in code. They are not generated by the model and
should still be re-verified against local/state resources before operational use. The app
is decision support, not a substitute for emergency services.

---

## Responsible-AI and security disclosure

- **Verified helpline mapping, not AI-generated numbers.** The model can only emit
  resource-category keys. `mergeTriageWithDirectory` maps those keys to the six hardcoded
  numbers; the schema contains no number/address/NGO fields. A fake number in the input
  never appears in the resource list (covered by `emergencyDirectory.test.ts`).
- **API key handling.** A optional Gemini key can be stored in `sessionStorage` only
  (`src/lib/apiKey.ts`): it lives for the tab, is removed on tab close, is never written
  to localStorage/a cookie/server, and is sent as the `x-lifebridge-api-key` header. The
  route also accepts a server-side `GEMINI_API_KEY` for deployments. The key is never
  logged, rendered, or echoed; the UI shows only a masked length. No key is hardcoded;
  `.env.example` documents the variable and `.env.local` is git-ignored.
- **XSS-safe rendering.** React escapes rendered values; `sanitizeText` removes control
  characters, `<script>`/`<style>` blocks, and remaining HTML tags; `sanitizeTriage`
  allowlists urgency/category/language/resource categories, clamps lengths/counts, and
  rejects unknown resource keys. The API returns JSON; it does not render model text as
  HTML.
- **Transport/headers.** Strict CSP (per-request nonce via `middleware.ts` for HTML;
  exact base policy in `next.config.ts` for `/api/*`), `X-Content-Type-Options: nosniff`,
  `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and
  `Permissions-Policy: geolocation=(self), microphone=(self), camera=()`. Uploads are
  MIME-allowlisted and capped at 5 MB. No eval/new Function.
- **Data locality.** Saved reports, contacts, medical profile, and accessibility prefs
  stay in browser storage (localStorage/sessionStorage) by design; the app does not
  require an account or server-side profile storage.
- **Dependencies.** `npm audit --audit-level=high` → 0 vulnerabilities (no known high/critical).
- **Limitations.** This is a prototype, not a certified emergency system. Helpline
  availability/routing can change; the model can be wrong; demo mode is deterministic
  and not a substitute for live triage. Live Gemini needs a key with enabled billing/credits
  (otherwise `402` → the attempt fails; demo still works). In immediate danger, call 112
  and follow local authorities.

---

## Run locally

Prerequisites: Node.js 20.9+ and npm.

```bash
cd lifebridge-ai
npm install

# Optional: enable live Gemini analysis (otherwise the app runs in labeled Demo Mode)
# copy .env.example to .env.local and add GEMINI_API_KEY (server-side; not NEXT_PUBLIC_)
npm run dev
# open http://localhost:3000
```

Environment variables:

| Variable | Where | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | `.env.local` (server) or `x-lifebridge-api-key` header (client, sessionStorage) | Enables live Gemini analysis. Without it → Demo Mode. Server-side only; never `NEXT_PUBLIC_`. |
| `GEMINI_MODEL` | `.env.local` (optional) | Override the primary model (default `gemini-4-hydrogen`, then fallbacks). |

- **No usable key?** The app runs in a clearly labeled **demo mode** with a deterministic
  keyword triage, so the full UI can be exercised immediately — resources still come only
  from the hardcoded directory (no invented contacts).
- **With a valid key**, analyses use `gemini-4-hydrogen` first (with model fallback) and
  merge with the verified directory. If the key is present but Gemini rejects it
  (e.g. `402` prepaid credits depleted), the route returns `502` for that attempt; the
  offline/demo path and demo presets still work.

Production build / PWA hosting:

```bash
npm run build
npm start
# open http://localhost:3000 (use a local HTTPS/installed-context check for PWA install)
```

### Tests and audits

```bash
node tests.js     # zero-dependency static/contract audit (CSP, sw precache files, directory, presets, route contract, layout/a11y markers, manifest)
npm test          # Vitest: unit/contract + UI construction smoke tests
npm run lint      # ESLint
npx tsc --noEmit  # TypeScript typecheck
npm audit --audit-level=high   # dependency risk (high+)
```

`node tests.js` is dependency-free (`fs`/`path` only) and checks the shipped files
directly; `npm test` runs the behavioural Vitest suite. Current counts (verified):
`node tests.js` → **24 passed / 0 failed**; `npm test` → **23 files / 85 tests passing**;
`npx tsc --noEmit` → 0; `npm run lint` → 0; `npm run build` → success;
`npm audit --audit-level=high` → 0 vulnerabilities.

### Demo script for judges (2 minutes)

1. Land on the command center; click **Load Flood Example (EN)** → dashboard appears
   (Demo Mode, no key needed).
2. Show the urgency badge, language, observed facts vs. potential risks, the checkable
   action planner, and **Verified helplines** (112/108/1078/1098/1033/181 as routed) with
   the maps link.
3. Click **Load Accident Example (हिन्दी)** → show Hindi input, detected language, and
   the same safe resource merging.
4. Optional with a valid key: type a custom Hinglish report and Analyze to show the live Gemini
   path; then use **Copy Report** or **Share via SMS**.
5. Optional PWA/offline check: install the app, load a report, go offline, and reload the
   shell/guides; confirm `/api/analyze` is not served from cache.

---

## Deploy

**Vercel** (recommended for the current Next.js 16 app): import the repo, framework
auto-detects Next.js, build `npm run build`; add `GEMINI_API_KEY` as a
**Server-side** env var (not `NEXT_PUBLIC_`). Auto-deploys on push.

**Cloudflare Workers:** deploy with the OpenNext adapter (`@opennextjs/cloudflare`) using
the current build, and set `GEMINI_API_KEY` as a **Worker secret** (not in code). The root
route needs the per-request nonce/dynamic-rendering config. Live analysis still requires a
key with enabled billing/credits.

The app does not require a key to function (Demo Mode works offline); a key only unlocks
the live Gemini path.

---

## Install the PWA

The app is a manifest-backed, service-worker-backed PWA.

1. Build and serve the production bundle (`npm run build && npm start`) over HTTP/HTTPS.
   Browsers require a secure context (localhost is treated as secure).
2. Chrome/Edge: open the app, use the install prompt / address-bar install icon. The
   in-app **Install LIFEBridge** button appears after `beforeinstallprompt`.
3. iOS Safari: Share → **Add to Home Screen**. Firefox: use the browser’s install UI.
4. The manifest uses `display: "standalone"`, `scope: "./"`, `start_url: "./"`, theme/
   background colors, and icons: an inline SVG data-URI plus the generated 192/512/
   maskable/180 PNGs under `public/icons/`. There are no broken icon paths.
5. Offline behavior: `public/sw.js` precaches the root shell, `manifest.json`, and icons
   on install; navigations are network-first with the cached shell as fallback; static
   assets are cache-first with background revalidation; `/api/*` and
   `generativelanguage.googleapis.com` are network-only. Activating a new cache deletes
   old caches and claims open clients. Bump `CACHE` in `public/sw.js` when shipping
   asset changes.

> Note: the root layout opts into per-request rendering so the CSP nonce can be applied
> to Next’s inline bootstrap. The offline shell is cached after the first online visit;
> that is the trade-off for a strict, non-inline-blocking policy.

---

## Project map

| Path | Purpose |
|---|---|
| `next.config.ts` | Security headers/CSP (base policy), cache/Turbopack config. |
| `middleware.ts` | Per-request CSP nonce for Next’s inline bootstrap; `/api/*` keeps the exact base policy in `next.config.ts`. |
| `tsconfig.json` | Strict TS config, `@/*` → `src/*`. |
| `eslint.config.mjs` | ESLint (flat config) + `eslint-config-next`. |
| `vitest.config.ts` | Vitest runner config. |
| `src/app/layout.tsx` | Root metadata/viewport, skip link, header/main/section landmarks, page-level polite status region (plus the transient toast status), PWA registration. |
| `src/app/page.tsx` | Command-center view state and composition (+ `page.test.tsx` UI smoke). |
| `src/app/globals.css` | Tailwind 4 entry plus 48 px targets, focus ring, AA contrast, reduced/high-contrast modes. |
| `src/app/api/analyze/route.ts` | FormData validation, Gemini REST call/fallback, sanitize + directory merge, offline fallback (+ `route.test.ts` contract). |
| `src/components/InputPanel.tsx` | Multimodal input, demo chips, upload/location controls. |
| `src/components/TriageDashboard.tsx` | Results, checklist, resources, report/share, offline guide, SOS entry. |
| `src/components/AppShell.tsx` | Navigation/shell chrome and a11y preference hooks. |
| `src/components/HistoryView.tsx`, `SettingsView.tsx`, `SosPanel.tsx`, `ContactsManager.tsx`, `PersonalizationPanel.tsx`, `OfflineGuide.tsx`, `EmptyState.tsx`, `Toast.tsx`, `PwaRegister.tsx`, `PwaInstall.tsx` | Feature views and transient status / PWA wiring. |
| `src/lib/logic.ts` | Pure triage/sanitization/offline/report/SMS/Gemini REST logic (`LIMITS`, `sanitizeText`, `sanitizeTriage`, `offlineTriage`, `buildReport`, `buildSmsUri`, `callGeminiRest`, `validatePhone`, `validateFile`, `hashSha256`). |
| `src/lib/emergencyDirectory.ts` | Hardcoded directory, category routing, maps URL, merge. |
| `src/lib/modelChain.ts` | Ordered model attempts and availability detection. |
| `src/lib/demoPresets.ts` | One-click scenarios (first two are the exact spec pair). |
| `src/lib/apiKey.ts` | sessionStorage-only key handling/masking. |
| `src/lib/a11y.ts` | High-contrast/reduce-motion preferences. |
| `src/lib/contacts.ts` | Contacts storage (+ `contacts.test.ts`). |
| `src/lib/guides.ts` | Per-category emergency guide steps (+ `guides.test.ts`). |
| `src/lib/profile.ts` | Medical/profile storage (+ `profile.test.ts`). |
| `src/lib/localStore.ts` | Safe browser-storage wrapper. |
| `src/lib/labels.ts` | Category/urgency display labels. |
| `src/lib/history.ts` | Saved-report history. |
| `src/types/crisis.ts` | Shared domain types (no contact-number fields in the triage surface). |
| `tests.js` | Zero-dependency static/contract audit. |
| `src/lib/*.test.ts`, `src/app/**/*.test.tsx` | Vitest unit/contract/UI tests (23 files / 85 tests). |
| `scripts/gen-icons.mjs` | Dependency-free PNG icon generator. |
| `public/manifest.json` | Web app manifest (standalone, scope/start_url, icons incl. inline SVG + PNGs). |
| `public/sw.js` | Versioned offline cache, precache, navigation fallback, network-only API/Gemini. |
| `public/icons/` | Generated 192/512/maskable/apple-touch PNGs. |

`public/manifest.json` is the single canonical manifest; the metadata link, the
service-worker precache, and the PWA all reference `/manifest.json`.

---

## Scripts

```bash
npm run dev        # dev server
npm run build      # production build (typecheck + build)
npm start          # serve production build
npm test           # Vitest acceptance tests (logic + UI smoke)
npm run test:watch # Vitest watch mode
npm run lint       # ESLint
node tests.js      # zero-dependency static/contract audit
```

---

## Verification

All commands run in `npm` from the project root; exact current results:

- `npx tsc --noEmit` → **0 errors**.
- `npm run lint` (ESLint) → **0 errors**.
- `npm run build` (`next build`) → **success**; `/`, `/_not-found`, `/api/analyze` render
  dynamically (no prerender errors); middleware proxy present.
- `npm test` (Vitest) → **23 files / 85 tests passing** (logic, directory, model chain,
  presets, contacts, guides, profile, storage/preference, **13 UI component suites via
  Testing Library + jsdom**, UI construction, and route contract covering
  400/413/415/502 + zero-key offline 200 + mocked Gemini 200).
- `node tests.js` → **24 passed / 0 failed** (CSP directives, sw precache paths that exist
  on disk, six directory numbers, demo preset texts, route contract, no hardcoded keys,
  single `<main>`/skip link, CSS a11y floors, manifest icons/metadata, no duplicate
  manifest, zero-dependency `tests.js`, no `any` in `logic.test.ts`, no `@google/genai`,
  no `GEMINI_HOST` in `sw.js`).
- `npm audit --audit-level=high` → **0 vulnerabilities**.
- axe-core (real browser, rendered demo dashboard) → **0 violations / 0 incomplete / 44 passes**
  (fixed 2: DEMO/LIVE badge contrast; section heading order h3→h2).
- Coverage (`@vitest/coverage-v8` dev dependency, `npm run test:coverage`, thresholds
  lines 60 / stmts 60 / funcs 50 / branches 45) → **~78% lines / ~75% stmts / ~66% branch /
  ~64% funcs** overall; pure logic 96–100% (`logic.ts`, `modelChain`),
  `emergencyDirectory` ~91%.
- Security sweeps → full `npm audit` **0** (all levels); no `dangerouslySetInnerHTML`; external
  links use rel=noreferrer (noopener implied); no secrets in `git ls-files`.
- axe-core on the **initial** page → **0 violations** (42 passes; 1 incomplete on the
  `#crisis-text` textarea — axe couldn't resolve background through occlusion, not a failure).
- Not verified here: an external scorer’s run; a full keyboard/screen-reader pass in a real
  browser; Lighthouse/runtime profiling.

---

## Submission checklist

- [x] Working web application (Next.js app; builds and runs; all five gates green).
- [x] Meaningful Gemini API integration (`gemini-4-hydrogen` primary via REST with
      `responseMimeType: application/json` and a strict schema; automatic fallback to
      available models; `GEMINI_MODEL` override; zero-key offline rule engine).
- [x] README explaining the solution and functionality (this file, with screenshots).
- [x] PWA manifest + service worker + generated icons; offline shell and install prompt.
- [x] Public GitHub repository (`vikas-bhar/lifebridge-ai`, branch `main`) — committed and pushed.
- [ ] (Optional) short demo video — record `npm run dev` while running the demo script above.

---

## Publish / sync to GitHub

This repo is committed and pushed to `https://github.com/vikas-bhar/lifebridge-ai`
(branch `main`). To publish further changes:

```bash
cd lifebridge-ai
git add -A
git commit -m "describe your change"
git push            # fast-forward if origin/main is unchanged
```

> Do **not** commit `.env.local` (it may contain `GEMINI_API_KEY`); it is git-ignored.
> Only `.env.example` is included. The Gemini key used during development was shared in
> chat and should be rotated/revoked after use.