// @vitest-environment node
//
// Storage/preference modules were previously untested (node env, no jsdom).
// These stub window.localStorage / window.sessionStorage with in-memory Maps and
// reset module state per case (history/a11y keep module-level caches), so they run
// fast with no DOM while covering the previously-uncovered branches (SSR, private
// mode/throwing storage, corrupt JSON, invalid shapes, caps, masking).

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CrisisAnalysis } from "@/types/crisis";

type StorageStub = ReturnType<typeof makeStorage>;

function makeStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? (m.get(k) as string) : null),
    setItem: (k: string, v: string) => { m.set(k, String(v)); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => { m.clear(); },
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}

let ls: StorageStub;
let ss: StorageStub;

function stubWindow() {
  vi.stubGlobal("window", { localStorage: ls, sessionStorage: ss });
}

function makeAnalysis(): CrisisAnalysis {
  return {
    triage: {
      urgency: "HIGH",
      category: "FLOOD",
      detected_language: "en",
      summary: "Test flood",
      risks: ["Risk"],
      action_steps: [{ step: 1, text: "Act" }],
      resource_categories: ["general"],
    },
    resources: [{ label: "Emergency (112)", number: "112", kind: "emergency" }],
    resource_categories: ["general"],
    mapsUrl: "https://maps.example/?q=1",
    safetyDisclaimer: "Disclaimer",
    model: "gemini-4-hydrogen",
    isDemo: true,
    location: null,
  };
}

beforeEach(() => {
  vi.resetModules(); // fresh module instances (history/a11y caches)
  ls = makeStorage();
  ss = makeStorage();
  stubWindow();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function loadModules() {
  const apiKey = await import("./apiKey");
  const localStore = await import("./localStore");
  const history = await import("./history");
  const a11y = await import("./a11y");
  const labels = await import("./labels");
  return { apiKey, localStore, history, a11y, labels };
}

describe("apiKey (sessionStorage-only)", () => {
  it("stores/trims a key, reports presence, and masks it without revealing it", async () => {
    const { apiKey } = await loadModules();
    const fake = "testkey12345"; // generic fake key (tests.js scans source for hardcoded key prefixes)
    expect(apiKey.setStoredApiKey(`  ${fake}  `)).toBe(true);
    expect(apiKey.getStoredApiKey()).toBe(fake);
    expect(apiKey.hasStoredApiKey()).toBe(true);
    expect(apiKey.maskStoredApiKey()).toBe(`•••••••• (${fake.length} characters)`);
    expect(apiKey.maskStoredApiKey()).not.toContain(fake);
  });

  it("clears the key and treats an empty/whitespace set as remove", async () => {
    const { apiKey } = await loadModules();
    apiKey.setStoredApiKey("abc");
    expect(apiKey.clearStoredApiKey()).toBe(true);
    expect(apiKey.getStoredApiKey()).toBe("");
    apiKey.setStoredApiKey("abc");
    apiKey.setStoredApiKey("   ");
    expect(apiKey.getStoredApiKey()).toBe("");
  });

  it("reports no key and degrades to false when window/storage is unavailable (SSR)", async () => {
    const { apiKey } = await loadModules();
    vi.unstubAllGlobals();
    expect(apiKey.getStoredApiKey()).toBe("");
    expect(apiKey.setStoredApiKey("x")).toBe(false);
    expect(apiKey.clearStoredApiKey()).toBe(false);
    expect(apiKey.hasStoredApiKey()).toBe(false);
    expect(apiKey.maskStoredApiKey()).toBe("No API key saved");
  });

  it("degrades gracefully when storage throws (private mode/blocked)", async () => {
    const { apiKey } = await loadModules();
    const bad = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
      removeItem: () => { throw new Error("blocked"); },
    };
    vi.stubGlobal("window", { localStorage: ls, sessionStorage: bad });
    expect(apiKey.getStoredApiKey()).toBe("");
    expect(apiKey.setStoredApiKey("x")).toBe(false);
    expect(apiKey.clearStoredApiKey()).toBe(false);
  });
});

describe("createLocalStore", () => {
  it("defaults, persists, updates via function form, and notifies subscribers", async () => {
    const { localStore } = await loadModules();
    const store = localStore.createLocalStore<{ n: number }>("k", { n: 0 });
    expect(store.getSnapshot()).toEqual({ n: 0 });
    expect(store.getServerSnapshot()).toEqual({ n: 0 });
    const seen: number[] = [];
    const unsub = store.subscribe(() => seen.push(store.getSnapshot().n));
    store.set({ n: 1 });
    expect(store.getSnapshot()).toEqual({ n: 1 });
    expect(ls.getItem("k")).toBe(JSON.stringify({ n: 1 }));
    store.set((p) => ({ n: p.n + 1 }));
    expect(store.getSnapshot()).toEqual({ n: 2 });
    unsub();
    expect(seen).toEqual([1, 2]);
  });

  it("falls back to default for corrupt JSON or invalid shape, and reads valid values", async () => {
    const { localStore } = await loadModules();
    const isNum = (v: unknown): v is { n: number } =>
      typeof v === "object" && v !== null && typeof (v as { n: unknown }).n === "number";
    ls.setItem("k", "{not json");
    expect(localStore.createLocalStore<{ n: number }>("k", { n: 0 }, { isValid: isNum }).getSnapshot()).toEqual({ n: 0 });
    ls.setItem("k", JSON.stringify({ bad: 1 }));
    expect(localStore.createLocalStore<{ n: number }>("k", { n: 0 }, { isValid: isNum }).getSnapshot()).toEqual({ n: 0 });
    ls.setItem("k", JSON.stringify({ n: 5 }));
    expect(localStore.createLocalStore<{ n: number }>("k", { n: 0 }, { isValid: isNum }).getSnapshot()).toEqual({ n: 5 });
  });

  it("reset restores the default and notifies; write failures don't throw but update memory", async () => {
    const { localStore } = await loadModules();
    const store = localStore.createLocalStore<{ n: number }>("k2", { n: 0 });
    store.set({ n: 9 });
    let notified = 0;
    store.subscribe(() => notified++);
    store.reset();
    expect(store.getSnapshot()).toEqual({ n: 0 });
    expect(notified).toBe(1);

    const badLs = { ...ls, setItem: () => { throw new Error("quota"); } };
    vi.stubGlobal("window", { localStorage: badLs, sessionStorage: ss });
    const store2 = localStore.createLocalStore<{ n: number }>("k3", { n: 0 });
    expect(() => store2.set({ n: 3 })).not.toThrow();
    expect(store2.getSnapshot()).toEqual({ n: 3 });
  });
});

describe("history (localStorage, capped 50)", () => {
  it("saves newest-first, caps at 50, deletes, and clears", async () => {
    const { history } = await loadModules();
    const a = makeAnalysis();
    const first = history.saveReport(a);
    const second = history.saveReport(a);
    expect(history.getHistorySnapshot().map((r) => r.id)).toEqual([second.id, first.id]);
    history.deleteReport(second.id);
    expect(history.getHistorySnapshot().every((r) => r.id !== second.id)).toBe(true);
    for (let i = 0; i < 60; i++) history.saveReport(a);
    expect(history.getHistorySnapshot().length).toBe(50);
    history.clearHistory();
    expect(history.getHistorySnapshot()).toEqual([]);
    expect(ls.getItem("lifebridge.history.v1")).toBeNull();
  });

  it("returns [] on the server and for corrupt/throwing storage", async () => {
    const { history } = await loadModules();
    vi.unstubAllGlobals();
    expect(history.getHistoryServerSnapshot()).toEqual([]);
    expect(history.getHistorySnapshot()).toEqual([]);
    const badLs = { ...ls, getItem: () => { throw new Error("blocked"); } };
    vi.stubGlobal("window", { localStorage: badLs, sessionStorage: ss });
    expect(history.getHistorySnapshot()).toEqual([]);
  });
});

describe("a11y preferences", () => {
  it("defaults and persists high-contrast/reduce-motion, and reset restores defaults", async () => {
    const { a11y } = await loadModules();
    expect(a11y.a11yStore.getSnapshot()).toEqual({ highContrast: false, reduceMotion: false });
    a11y.a11yStore.set({ highContrast: true, reduceMotion: true });
    expect(a11y.a11yStore.getSnapshot()).toEqual({ highContrast: true, reduceMotion: true });
    expect(ls.getItem("lifebridge.a11y.v1")).toBe(JSON.stringify({ highContrast: true, reduceMotion: true }));
    a11y.a11yStore.reset();
    expect(a11y.a11yStore.getSnapshot()).toEqual({ highContrast: false, reduceMotion: false });
  });
});

describe("labels", () => {
  it("covers every category/urgency/language/resource key and maps urgencies to styles", async () => {
    const { labels } = await loadModules();
    const cats = ["FLOOD","ACCIDENT","MEDICAL","FIRE","ELECTRIC","STRUCTURAL","MISSING_PERSON","FOOD_SHORTFALL","OTHER"] as const;
    for (const c of cats) expect(labels.CATEGORY_LABEL[c]).toBeTruthy();
    for (const u of ["CRITICAL","HIGH","MODERATE","LOW"] as const) expect(labels.URGENCY_LABEL[u]).toBeTruthy();
    for (const l of ["en","hi","hinglish","unknown"] as const) expect(labels.LANGUAGE_LABEL[l]).toBeTruthy();
    for (const r of ["general","disaster","medical","childline","highway","women"] as const) expect(labels.RESOURCE_CATEGORY_LABEL[r]).toBeTruthy();
    expect(labels.isUrgencyLevel("HIGH")).toBe(true);
    expect(labels.isUrgencyLevel("NOPE")).toBe(false);
    for (const u of ["CRITICAL","HIGH","MODERATE","LOW","WEIRD"]) {
      expect(labels.urgencyPillClasses(u).length).toBeGreaterThan(0);
      expect(labels.urgencyBannerClasses(u).length).toBeGreaterThan(0);
    }
  });
});