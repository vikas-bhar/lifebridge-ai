// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { SettingsView } from "@/components/SettingsView";
import { makeProfile } from "@/test/fixtures";
import type { EmergencyContact } from "@/lib/contacts";
import type { Accessibility } from "@/lib/a11y";

const contacts: EmergencyContact[] = [];
const a11y: Accessibility = { highContrast: false, reduceMotion: false };

function props(over: Partial<Parameters<typeof SettingsView>[0]> = {}) {
  return {
    historyCount: 3,
    onClearHistory: vi.fn(),
    contacts,
    onAddContact: vi.fn(),
    onUpdateContact: vi.fn(),
    onDeleteContact: vi.fn(),
    onSeedContacts: vi.fn(),
    profile: makeProfile(),
    setProfile: vi.fn(),
    a11y,
    setA11y: vi.fn(),
    ...over,
  };
}

describe("SettingsView", () => {
  it("renders and clears history", async () => {
    const user = userEvent.setup();
    const onClearHistory = vi.fn();
    render(<SettingsView {...props({ onClearHistory })} />);
    expect(screen.getByRole("heading", { name: /Settings/i })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Clear history \(3\)/i }));
    expect(onClearHistory).toHaveBeenCalled();
  });

  it("disables clear history when empty", () => {
    render(<SettingsView {...props({ historyCount: 0 })} />);
    expect(screen.getByRole("button", { name: /Clear history \(0\)/i })).toBeDisabled();
  });
});