// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const VALID_TRIAGE = {
  urgency: "CRITICAL",
  category: "FLOOD",
  detected_language: "en",
  summary: "Water is rising near the school; children may be stranded.",
  risks: ["Electrocution from standing water"],
  action_steps: [{ step: 1, text: "Move to high ground" }],
  resource_categories: ["general", "disaster", "childline"],
};

const KEY = "test-key-does-not-need-to-be-real";

function geminiOk(payload: unknown) {
  return vi.fn(async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }), { status: 200 }));
}

function buildRequest(form: FormData, key?: string) {
  const headers: Record<string, string> = {};
  if (key) headers["x-lifebridge-api-key"] = key;
  return new Request("http://localhost/api/analyze", { method: "POST", body: form, headers });
}

function textForm(text: string) {
  const fd = new FormData();
  fd.append("text", text);
  return fd;
}

let savedKey: string | undefined;
beforeEach(() => {
  savedKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
});
afterEach(() => {
  vi.unstubAllGlobals();
  if (savedKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = savedKey;
});

describe("POST /api/analyze", () => {
  it("200 with a mocked Gemini response (sanitized + directory-only resources)", async () => {
    const fetchMock = geminiOk(VALID_TRIAGE);
    vi.stubGlobal("fetch", fetchMock);
    const res = await POST(buildRequest(textForm("flood near school"), KEY));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.triage.urgency).toBe("CRITICAL");
    expect(body.triage.category).toBe("FLOOD");
    expect(body.isDemo).toBe(false);
    // resources come from the directory only, never from the model payload
    expect(body.resources.map((r: { number: string }) => r.number)).toEqual(["112", "1078", "1098"]);
    expect(fetchMock).toHaveBeenCalled();
  });

  it("200 zero-key offline fallback (deterministic triage, isDemo true)", async () => {
    const res = await POST(buildRequest(textForm("Children are stuck near the school, roads are blocked and water levels are rising.")));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.isDemo).toBe(true);
    expect(body.triage.category).toBe("FLOOD");
    expect(body.triage.urgency).toBe("CRITICAL");
    expect(body.resources.map((r: { number: string }) => r.number)).toEqual(["112", "1078", "1098"]);
  });

  it("400 when a key is present but there is no usable input", async () => {
    const res = await POST(buildRequest(textForm(""), KEY));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Provide text/i);
  });

  it("413 when text exceeds the length cap", async () => {
    const res = await POST(buildRequest(textForm("a".repeat(8001)), KEY));
    expect(res.status).toBe(413);
  });

  it("413 when an upload exceeds 5 MB", async () => {
    const fd = new FormData();
    fd.append("text", "flood");
    fd.append("image", new File([new Uint8Array(6 * 1024 * 1024)], "big.png", { type: "image/png" }));
    const res = await POST(buildRequest(fd, KEY));
    expect(res.status).toBe(413);
  });

  it("415 on invalid MIME type", async () => {
    const fd = new FormData();
    fd.append("text", "flood");
    fd.append("image", new File(["not a pdf"], "evil.pdf", { type: "application/pdf" }));
    const res = await POST(buildRequest(fd, KEY));
    expect(res.status).toBe(415);
  });

  it("400 on out-of-range GPS coordinates", async () => {
    const fd = new FormData();
    fd.append("text", "flood");
    fd.append("lat", "999");
    fd.append("lng", "0");
    const res = await POST(buildRequest(fd, KEY));
    expect(res.status).toBe(400);
    expect((await res.json()).error).toMatch(/Invalid coordinates/i);
  });

  it("502 when upstream Gemini fails with a non-model error", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ error: { message: "upstream boom" } }), { status: 500 })));
    const res = await POST(buildRequest(textForm("flood"), KEY));
    expect(res.status).toBe(502);
  });
});