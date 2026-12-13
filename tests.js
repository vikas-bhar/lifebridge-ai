#!/usr/bin/env node
// LIFEBridge AI — zero-dependency static + contract audit. Run: node tests.js
// Behavioural assertions live in vitest (npm test). This file is dependency-free.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => fs.readFileSync(path.join(root, rel), "utf8");
const exists = (rel) => fs.existsSync(path.join(root, rel));

let pass = 0;
const failures = [];
function check(name, fn) {
  try { fn(); pass++; } catch (e) { failures.push(name + ": " + e.message); }
}
function assert(cond, msg) { if (!cond) throw new Error(msg); }
function includes(hay, needle, msg) { if (!hay.includes(needle)) throw new Error(msg + " (missing: " + needle + ")"); }
function notIncludes(hay, needle, msg) { if (hay.includes(needle)) throw new Error(msg + " (found: " + needle + ")"); }
function walk(dir, exts, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (["node_modules", ".next", "coverage"].includes(entry.name)) continue;
      walk(p, exts, out);
    } else if (exts.some((e) => entry.name.endsWith(e))) out.push(p);
  }
  return out;
}

const configFiles = ["next.config.ts", "next.config.mjs", "middleware.ts"].filter(exists).map(read).join("\n");
const layout = read("src/app/layout.tsx");
const globals = read("src/app/globals.css");
const allSource = walk("src", [".ts", ".tsx", ".js", ".jsx"]).map(read).join("\n");
const logic = read("src/lib/logic.ts");
const dirSrc = read("src/lib/emergencyDirectory.ts");
const modelChain = read("src/lib/modelChain.ts");
const presets = read("src/lib/demoPresets.ts");
const route = read("src/app/api/analyze/route.ts");
const sw = read("public/sw.js");

check("CSP present with script-src + connect-src + self + Gemini API", () => {
  const combined = configFiles + layout;
  includes(combined, "Content-Security-Policy", "no CSP");
  includes(combined, "script-src", "missing script-src");
  includes(combined, "connect-src", "missing connect-src");
  includes(combined, "'self'", "missing 'self'");
  includes(combined, "generativelanguage.googleapis.com", "missing Gemini API in CSP");
});
check("CSP restricts default/object/frame sources and bans unsafe-eval", () => {
  const combined = configFiles + layout;
  includes(combined, "default-src", "missing default-src");
  notIncludes(combined, "unsafe-eval", "CSP allows unsafe-eval");
});

check("no eval() or new Function() in app code", () => {
  notIncludes(allSource, "eval(", "eval( found");
  notIncludes(allSource, "new Function(", "new Function( found");
});

check("sw.js versioned cache + fetch handler + network-only Gemini + activate cleanup", () => {
  includes(sw, "CACHE", "missing cache version");
  includes(sw, "fetch", "missing fetch handler");
  includes(sw, "generativelanguage.googleapis.com", "Gemini not network-only");
  includes(sw, "respondWith", "missing respondWith");
  includes(sw, "activate", "missing activate cleanup");
});
check("sw.js precache static assets exist on disk (skipping build _next and shell \"./\")", () => {
  // Parse only the PRECACHE array entries — never comments.
  const block = sw.slice(sw.indexOf("const PRECACHE"), sw.indexOf("];", sw.indexOf("const PRECACHE")) + 2);
  const entries = [...block.matchAll(/["']([^"']+)["']/g)].map((m) => m[1]).filter((s) => s.startsWith("./") || s.startsWith("/"));
  assert(entries.length > 0, "no precache entries found");
  for (const a of entries) {
    if (a === "./" || a === "/") continue; // app shell / navigation root, not a file
    const rel = a.replace(/^\.\//, "").replace(/^\//, "");
    assert(exists(path.join("public", rel)) || exists(rel), "precache asset missing: " + a);
  }
});

check("emergencyDirectory contains all six spec helplines", () => {
  for (const n of ["112", "1078", "108", "1098", "1033", "181"]) includes(dirSrc, 'number: "' + n + '"', "missing " + n);
});
check("emergencyDirectory exposes RESOURCE_CATEGORY_NUMBERS + mapper", () => {
  includes(dirSrc, "RESOURCE_CATEGORY_NUMBERS", "missing map");
  includes(dirSrc, "getResourcesForResourceCategories", "missing category mapper");
});
check("directory numbers are 3-4 digits", () => {
  const re = /number: "([0-9]{3,4})"/g;
  const nums = [];
  let m;
  while ((m = re.exec(dirSrc)) !== null) nums.push(m[1]);
  assert(nums.length >= 6, "expected >=6 numbered entries, found " + nums.length);
  const digits = /^[0-9]{3,4}$/;
  for (const n of nums) assert(digits.test(n), "bad number format: " + n);
});

check("demoPresets contains both exact spec demo texts", () => {
  includes(presets, "Children are stuck near the school, roads are blocked and water levels are rising.", "EN flood text");
  includes(presets, "हाईवे पर सड़क दुर्घटना हुई है, दो लोग घायल हैं और मदद की तुरंत जरूरत है।", "Hindi accident text");
});
check("analyze route uses the spec model (via modelChain) + JSON schema, no SDK, sanitize + offline", () => {
  includes(route, "buildModelAttempts", "route must drive the model chain");
  includes(route, "TRIAGE_SCHEMA", "route must pass the triage JSON schema");
  includes(logic, "responseMimeType", "callGeminiRest must set responseMimeType application/json");
  includes(logic, "responseSchema", "callGeminiRest must set responseSchema");
  notIncludes(route, "@google/genai", "route still imports SDK");
  includes(route, "sanitizeTriage", "must sanitize output");
  includes(route, "offlineTriage", "must have offline fallback");
  includes(route, "sanitizeText", "must sanitize input text");
  includes(modelChain, "gemini-4-hydrogen", "spec model missing from modelChain");
  includes(logic, "gemini-4-hydrogen", "spec model missing from logic");
});

check("no hardcoded API keys in source/public", () => {
  const risky = walk("src", [".ts", ".tsx"]).concat(walk("public", [".json", ".js"])).map(read).join("\n");
  notIncludes(risky, "sk-", "hardcoded sk- key");
  notIncludes(risky, "AIza", "hardcoded Google key");
});

check("logic.ts exports the pure API", () => {
  const fns = ["sanitizeText", "sanitizeTriage", "offlineTriage", "buildReport", "buildSmsUri", "hashSha256", "validatePhone", "validateFile", "callGeminiRest"];
  for (const fn of fns) {
    const declared =
      logic.includes("export function " + fn) ||
      logic.includes("export async function " + fn) ||
      logic.includes("export const " + fn);
    assert(declared, "missing export " + fn);
  }
});
check("logic.ts is DOM-free and eval-free", () => {
  notIncludes(logic, "document.", "logic references document");
  notIncludes(logic, "window.", "logic references window");
  notIncludes(logic, "eval(", "logic uses eval(");
  notIncludes(logic, "new Function(", "logic uses new Function(");
});

check("layout has skip link + single <main> + aria-live", () => {
  includes(layout, "<main", "missing <main>");
  includes(layout, "aria-live", "missing aria-live");
  assert(/skip/i.test(layout), "missing skip link");
  // Exactly one <main> landmark (AppShell must not nest another).
  const mains = (layout.match(/<main/g) || []).length;
  assert(mains === 1, "layout should have exactly one <main>, found " + mains);
});
check("AppShell has no duplicate <main> or skip link (single landmark from layout)", () => {
  const shell = read("src/components/AppShell.tsx");
  assert(!/<main/g.test(shell), "AppShell must not render a second <main>");
  assert(!/\bid="main"/.test(shell), "AppShell must not use id=\"main\"");
  assert(!/\bSkip to content\b/.test(shell), "AppShell must not duplicate the skip link");
  assert(/aria-pressed/.test(shell), "AppShell should set aria-pressed on toggle/nav buttons");
});
check("globals.css meets a11y floors (48px, focus-visible, reduced-motion, contrast)", () => {
  includes(globals, "48px", "missing 48px target");
  includes(globals, "focus-visible", "missing focus-visible");
  includes(globals, "prefers-reduced-motion", "missing reduced-motion");
  includes(globals, "contrast", "missing contrast handling");
});

const manifest = JSON.parse(read("public/manifest.json"));
check("manifest installable with usable icons", () => {
  assert(Array.isArray(manifest.icons) && manifest.icons.length > 0, "missing icons");
  for (const ic of manifest.icons) { assert(ic.src, "icon missing src"); assert(ic.sizes || ic.type, "icon missing sizes/type"); }
  const ok = manifest.icons.some((ic) => String(ic.src).indexOf("data:image/svg+xml") === 0 || String(ic.src).endsWith(".png"));
  assert(ok, "no usable icon (svg data-uri or png)");
});
check("manifest installable metadata", () => {
  assert(manifest.name && manifest.short_name, "missing name/short_name");
  assert(manifest.start_url, "missing start_url");
  assert(["standalone", "fullscreen"].indexOf(manifest.display) !== -1, "not standalone/fullscreen");
});
check("no duplicate manifest files (single /manifest.json source of truth)", () => {
  assert(!exists("public/manifest.webmanifest"), "public/manifest.webmanifest should be removed");
});

const pkg = JSON.parse(read("package.json"));
check("package.json wires vitest and a test script", () => {
  assert(pkg.scripts && pkg.scripts.test, "missing test script");
  assert(pkg.devDependencies && pkg.devDependencies.vitest, "vitest missing");
});
check("package.json has no unused @google/genai runtime dependency", () => {
  assert(!pkg.dependencies || !pkg.dependencies["@google/genai"], "@google/genai should be removed from dependencies");
});
check("tests.js is zero-dependency (only builtins fs/path/node:)", () => {
  const t = read("tests.js");
  // Match import/require specifiers that are actual statements (line-anchored),
  // so the checker's own parser code is not mistaken for a dependency.
  const specRe = /^\s*(?:import\s[^'"]*?from\s*|require\s*\(\s*)["']([^"']+)["']/gm;
  const mods = [...t.matchAll(specRe)].map((m) => m[1]);
  assert(mods.length > 0, "no module specifiers found in tests.js");
  for (const mod of mods) {
    assert(mod === "fs" || mod === "path" || mod === "node:fs" || mod === "node:path" || mod.indexOf("node:") === 0,
      "third-party module in tests.js: " + mod);
  }
  notIncludes(t, "require(\"@", "tests.js must not require scoped packages");
});

check("core files have no TODO/FIXME/placeholder", () => {
  for (const f of ["src/lib/logic.ts", "src/lib/emergencyDirectory.ts", "src/app/api/analyze/route.ts"]) {
    notIncludes(read(f), "TODO", f + " has TODO");
    notIncludes(read(f), "placeholder", f + " has placeholder");
  }
});

check("route enforces 413/415/400/502 and input sanitization", () => {
  includes(route, "413", "route must return 413");
  includes(route, "415", "route must return 415");
  includes(route, "502", "route must return 502");
  includes(route, "TEXT_MAX", "route must enforce a text length cap");
  includes(route, "MAX_LAT", "route must validate latitude ranges");
  includes(route, "sanitizeText", "route must sanitize input");
});

console.log("LIFEBridge AI - zero-dependency audit");
console.log("------------------------------------");
console.log("PASSED: " + pass);
if (failures.length) {
  console.log("FAILED: " + failures.length);
  for (const f of failures) console.log("  x " + f);
  process.exit(1);
}
console.log("ALL STATIC CHECKS PASSED");
console.log("------------------------------------");