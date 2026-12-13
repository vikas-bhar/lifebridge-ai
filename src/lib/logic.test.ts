import { afterEach, describe, expect, it, vi } from "vitest";
import {
  buildReport,
  buildSmsUri,
  callGeminiRest,
  CATEGORIES,
  GEMINI_ENDPOINT,
  hashSha256,
  MAX_FILE_BYTES,
  offlineTriage,
  sanitizeText,
  sanitizeTriage,
  SPEC_MODEL,
  TRIAGE_SCHEMA,
  URGENCY_LEVELS,
  validateFile,
  validatePhone,
} from "@/lib/logic";

afterEach(() => vi.unstubAllGlobals());

describe("sanitizeText", () => {
  it("strips script/style blocks and HTML tags and collapses whitespace", () => {
    expect(sanitizeText("  <script>alert('x')</script> Hello <b>world</b>  ")).toBe("Hello world");
    expect(sanitizeText("a\n\tb\u0000c")).toBe("a b c");
    expect(sanitizeText(42 as unknown as string)).toBe("");
  });
  it("caps length", () => {
    expect(sanitizeText("x".repeat(100), 10)).toHaveLength(10);
  });
});

describe("sanitizeTriage (allowlist / clamp / strip)", () => {
  it("clamps invalid urgency and category and unknown language", () => {
    const t = sanitizeTriage({
      urgency: "BOGUS",
      category: "NOPE",
      detected_language: "fr",
      summary: "hi",
      risks: [],
      action_steps: [],
      resource_categories: [],
    });
    expect(t.urgency).toBe("HIGH");
    expect(t.category).toBe("OTHER");
    expect(t.detected_language).toBe("unknown");
  });
  it("rejects unknown resource keys and numeric strings, defaulting to general", () => {
    const t = sanitizeTriage({
      urgency: "CRITICAL",
      category: "FLOOD",
      detected_language: "en",
      summary: "s",
      risks: [],
      action_steps: [],
      resource_categories: ["general", "bogus", "112"],
    });
    expect(t.resource_categories).toEqual(["general"]);
  });
  it("strips HTML/script from strings", () => {
    const t = sanitizeTriage({
      urgency: "HIGH",
      category: "MEDICAL",
      detected_language: "en",
      summary: "<script>alert(1)</script> fever",
      risks: ["<img src=x onerror=alert(1)>"],
      action_steps: [{ step: 1, text: "<b>rest</b>" }],
      resource_categories: ["medical"],
    });
    expect(t.summary).toBe("fever");
    expect(t.risks[0]).not.toContain("<img");
    expect(t.action_steps[0].text).toBe("rest");
  });
  it("fills defaults when arrays are the wrong type", () => {
    const t = sanitizeTriage({
      urgency: "HIGH",
      category: "OTHER",
      detected_language: "en",
      summary: "s",
      risks: "nope",
      action_steps: 5,
      resource_categories: "general",
    });
    expect(Array.isArray(t.risks)).toBe(true);
    expect(Array.isArray(t.action_steps)).toBe(true);
    expect(t.action_steps.length).toBeGreaterThan(0);
  });
});

describe("offlineTriage (deterministic bilingual rule engine)", () => {
  it("EN school flood → CRITICAL / FLOOD with disaster + childline routing", () => {
    const t = offlineTriage({ text: "Children are stuck near the school, roads are blocked and water levels are rising." });
    expect(t.category).toBe("FLOOD");
    expect(t.urgency).toBe("CRITICAL");
    expect(t.detected_language).toBe("en");
    expect(t.resource_categories).toEqual(expect.arrayContaining(["disaster", "childline"]));
    expect(t.action_steps.length).toBeGreaterThan(0);
    expect(t.risks.length).toBeGreaterThan(0);
  });
  it("Hindi road accident → Hindi / ACCIDENT / CRITICAL with medical + highway routing", () => {
    const t = offlineTriage({ text: "हाईवे पर सड़क दुर्घटना हुई है, दो लोग घायल हैं और मदद की तुरंत जरूरत है।" });
    expect(t.category).toBe("ACCIDENT");
    expect(t.urgency).toBe("CRITICAL");
    expect(t.detected_language).toBe("hi");
    expect(t.resource_categories).toEqual(expect.arrayContaining(["medical", "highway"]));
  });
  it("missing child routes to childline and is CRITICAL", () => {
    const t = offlineTriage({ text: "My 6-year-old child is missing from the market near the bus stand." });
    expect(t.category).toBe("MISSING_PERSON");
    expect(t.urgency).toBe("CRITICAL");
    expect(t.resource_categories).toContain("childline");
  });
  it("public safety / generic fallback return a valid triage without throwing", () => {
    const pub = offlineTriage({ text: "There is a crowd stampede at the railway station, people are being trampled." });
    expect(CATEGORIES).toContain(pub.category);
    expect(URGENCY_LEVELS).toContain(pub.urgency);
    const gen = offlineTriage({ text: "something is happening" });
    expect(gen.category).toBe("OTHER");
    expect(gen.resource_categories).toEqual(["general"]);
  });
  it("never echoes a phone number from the input into the triage", () => {
    const t = offlineTriage({ text: "Call 9999999999 for help, water is rising" });
    expect(JSON.stringify(t)).not.toContain("9999999999");
  });
});

describe("report + SMS", () => {
  it("buildReport includes timestamp, disclaimer, directory resources and no fake numbers", () => {
    const t = offlineTriage({ text: "flood, water rising, children stuck" });
    const report = buildReport({
      triage: t,
      resources: [
        { label: "National Emergency (112)", number: "112" },
        { label: "NDRF / Disaster (1078)", number: "1078" },
        { label: "Childline (1098)", number: "1098" },
      ],
    });
    expect(report).toMatch(/Timestamp: \d{4}-\d{2}-\d{2}T/);
    expect(report).toMatch(/Unverified/);
    expect(report).toContain("112");
    expect(report).toContain("1078");
    expect(report).toContain("1098");
    expect(report).not.toContain("9999999999");
  });
  it("buildSmsUri encodes the body and keeps a clean recipient", () => {
    const uri = buildSmsUri("+91 98765 43210", "Help needed: water rising");
    expect(uri.startsWith("sms:+919876543210?body=")).toBe(true);
    expect(uri).toContain(encodeURIComponent("Help needed: water rising"));
  });
});

describe("validators", () => {
  it("validatePhone requires >= 7 digits", () => {
    expect(validatePhone("1234567")).toBe(true);
    expect(validatePhone("123456")).toBe(false);
    expect(validatePhone("+91-9876543210")).toBe(true);
    expect(validatePhone("abc")).toBe(false);
    expect(validatePhone("")).toBe(false);
  });
  it("validateFile enforces MIME allowlist and 5 MB limit", () => {
    expect(validateFile({ type: "image/png", size: 100 }).valid).toBe(true);
    expect(validateFile({ type: "image/png", size: MAX_FILE_BYTES + 1 }).valid).toBe(false);
    expect(validateFile({ type: "application/pdf", size: 100 }).valid).toBe(false);
    expect(validateFile(null).valid).toBe(false);
  });
});

describe("hashSha256", () => {
  it("matches the known SHA-256 of abc", async () => {
    expect(await hashSha256("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("Gemini REST integration (mocked fetch)", () => {
  it("posts to the spec model endpoint with JSON schema and parses the response", async () => {
    const payload = {
      urgency: "CRITICAL",
      category: "FLOOD",
      detected_language: "en",
      summary: "flood",
      risks: ["x"],
      action_steps: [{ step: 1, text: "go" }],
      resource_categories: ["disaster"],
    };
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(String(url)).toContain(`${GEMINI_ENDPOINT}/v1beta/models/gemini-4-hydrogen:generateContent`);
      const body = JSON.parse(String(init.body));
      expect(body.generationConfig.responseMimeType).toBe("application/json");
      expect(body.generationConfig.responseSchema).toBeTruthy();
      expect((init.headers as Record<string, string>)["x-goog-api-key"]).toBe("test-key");
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }), { status: 200 });
    });
    vi.stubGlobal("fetch", fetchMock);
    const out = await callGeminiRest({ apiKey: "test-key", model: SPEC_MODEL, contents: [{ text: "hi" }], schema: TRIAGE_SCHEMA });
    expect(out).toEqual(payload);
  });
});

describe("TRIAGE_SCHEMA", () => {
  it("requires the seven spec fields and allowlists urgency/resources", () => {
    expect(TRIAGE_SCHEMA.required).toEqual([
      "urgency",
      "category",
      "detected_language",
      "summary",
      "risks",
      "action_steps",
      "resource_categories",
    ]);
    const props = TRIAGE_SCHEMA.properties as unknown as {
      urgency: { enum: string[] };
      resource_categories: { items: { enum: string[] } };
    };
    expect(props.urgency.enum).toEqual(
      expect.arrayContaining(["CRITICAL", "HIGH", "MODERATE", "LOW"]),
    );
    expect(props.resource_categories.items.enum).toEqual(
      expect.arrayContaining(["general", "disaster", "medical", "childline", "highway", "women"]),
    );
  });
});