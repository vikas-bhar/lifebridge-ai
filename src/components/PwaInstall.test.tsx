// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import PwaInstall from "@/components/PwaInstall";

describe("PwaInstall", () => {
  it("shows an install button when beforeinstallprompt fires and prompts on click", async () => {
    const user = userEvent.setup();
    render(<PwaInstall />);
    expect(screen.queryByRole("button", { name: /Install LIFEBridge/i })).not.toBeInTheDocument();

    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = new Event("beforeinstallprompt") as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: string }>;
    };
    event.prompt = prompt;
    event.userChoice = Promise.resolve({ outcome: "accepted" });

    act(() => {
      window.dispatchEvent(event);
    });

    const button = await screen.findByRole("button", { name: /Install LIFEBridge/i });
    expect(button).toBeInTheDocument();
    await user.click(button);
    expect(prompt).toHaveBeenCalled();
  });
});