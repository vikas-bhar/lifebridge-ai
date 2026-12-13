// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { AppShell } from "@/components/AppShell";

describe("AppShell", () => {
  it("renders children, exposes a11y state, and navigates", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <AppShell
        view="new"
        onChange={onChange}
        historyCount={2}
        a11y={{ highContrast: true, reduceMotion: true }}
      >
        <p>page content</p>
      </AppShell>,
    );
    expect(screen.getByText("page content")).toBeInTheDocument();
    const shell = screen.getByText("page content").closest("[data-contrast]") as HTMLElement;
    expect(shell).toHaveAttribute("data-contrast", "high");
    expect(shell).toHaveAttribute("data-motion", "reduce");

    const historyLabel = screen.getAllByText(/History/i)[0];
    const navItem = historyLabel.closest("a,button") as HTMLElement | null;
    expect(navItem).toBeTruthy();
    await user.click(navItem as HTMLElement);
    expect(onChange).toHaveBeenCalledWith("history");
  });
});