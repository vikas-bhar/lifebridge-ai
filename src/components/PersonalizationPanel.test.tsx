// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { PersonalizationPanel } from "@/components/PersonalizationPanel";
import { makeProfile } from "@/test/fixtures";
import type { MedicalProfile } from "@/lib/profile";
import type { Accessibility } from "@/lib/a11y";

function Harness() {
  const [profile, setProfile] = useState<MedicalProfile>(makeProfile());
  const [a11y, setA11y] = useState<Accessibility>({ highContrast: false, reduceMotion: false });
  return (
    <>
      <PersonalizationPanel
        profile={profile}
        setProfile={setProfile}
        a11y={a11y}
        setA11y={setA11y}
      />
      <output data-testid="blood">{profile.bloodType}</output>
    </>
  );
}

describe("PersonalizationPanel", () => {
  it("updates profile fields and a11y toggles", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const blood = screen.getByLabelText("Blood type");
    await user.clear(blood);
    await user.type(blood, "A+");
    expect(blood).toHaveValue("A+");
    expect(screen.getByTestId("blood")).toHaveTextContent("A+");
    await user.click(screen.getByRole("checkbox", { name: /High contrast/i }));
    expect(screen.getByRole("checkbox", { name: /High contrast/i })).toBeChecked();
    await user.click(screen.getByRole("checkbox", { name: /Reduce motion/i }));
    expect(screen.getByRole("checkbox", { name: /Reduce motion/i })).toBeChecked();
  });
});