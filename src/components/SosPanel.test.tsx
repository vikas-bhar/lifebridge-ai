// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { SosPanel } from "@/components/SosPanel";
import { makeAnalysis, makeContact, makeProfile } from "@/test/fixtures";

describe("SosPanel", () => {
  it("renders the emergency header and closes", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <SosPanel
        analysis={makeAnalysis()}
        contacts={[makeContact()]}
        profile={makeProfile()}
        onClose={onClose}
      />,
    );
    expect(screen.getByRole("heading", { name: /Emergency/i })).toBeInTheDocument();
    expect(screen.getByText(/For responders/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Close/i }));
    expect(onClose).toHaveBeenCalled();
  });

  it("lists trusted contacts", () => {
    render(
      <SosPanel
        analysis={makeAnalysis()}
        contacts={[makeContact()]}
        profile={makeProfile()}
        onClose={() => {}}
      />,
    );
    expect(screen.getByText(/Sam/i)).toBeInTheDocument();
  });
});