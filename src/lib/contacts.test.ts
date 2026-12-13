import { describe, expect, it } from "vitest";
import { buildAlertText, smsLink, waLink, SEED_CONTACTS } from "./contacts";

describe("contacts", () => {
  it("builds an alert with summary, location, category, profile lines, and the fixed safety line", () => {
    const text = buildAlertText({
      summary: "Child missing near bus stand",
      location: "28.61390, 77.20900",
      category: "Missing person",
      profileLines: ["Blood type: O+", "Allergies: penicillin"],
    });
    expect(text).toContain("EMERGENCY ALERT");
    expect(text).toContain("Child missing near bus stand");
    expect(text).toContain("Location: 28.61390, 77.20900");
    expect(text).toContain("Category: Missing person");
    expect(text).toContain("Blood type: O+");
    expect(text).toContain("does not call anyone for you");
  });

  it("builds sms and whatsapp links with encoded bodies", () => {
    const phone = "+919000000001";
    const sms = smsLink(phone, "help");
    expect(sms.startsWith("sms:+919000000001?body=")).toBe(true);
    expect(decodeURIComponent(sms.split("body=")[1])).toBe("help");
    const wa = waLink(phone, "help");
    expect(wa.startsWith("https://wa.me/919000000001?text=")).toBe(true);
    expect(decodeURIComponent(wa.split("text=")[1])).toBe("help");
  });

  it("ships sample contacts", () => {
    expect(SEED_CONTACTS.length).toBeGreaterThan(0);
    expect(SEED_CONTACTS.every((c) => c.name && c.phone)).toBe(true);
  });
});
