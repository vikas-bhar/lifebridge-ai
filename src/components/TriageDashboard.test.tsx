// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { TriageDashboard } from "@/components/TriageDashboard";
import { makeAnalysis, makeProfile } from "@/test/fixtures";

describe("TriageDashboard", () => {
  it("renders the plan and primary actions", () => {
    render(
      <TriageDashboard
        analysis={makeAnalysis()}
        onSave={vi.fn()}
        profile={makeProfile()}
        onOpenSos={vi.fn()}
      />,
    );
    expect(screen.getByText("Action Planner")).toBeInTheDocument();
    expect(screen.getAllByText(/Flood spreading near the school/i).length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /SOS/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Save report/i })).toBeInTheDocument();
  });

  it("opens SOS and saves the report", async () => {
    const user = userEvent.setup();
    const onSave = vi.fn();
    const onOpenSos = vi.fn();
    render(
      <TriageDashboard
        analysis={makeAnalysis()}
        onSave={onSave}
        profile={makeProfile()}
        onOpenSos={onOpenSos}
      />,
    );
    await user.click(screen.getByRole("button", { name: /SOS/i }));
    expect(onOpenSos).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /Save report/i }));
    expect(onSave).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /Saved to History/i })).toBeInTheDocument();
  });

  it("toggles planner steps and updates the done count", async () => {
    const user = userEvent.setup();
    render(
      <TriageDashboard
        analysis={makeAnalysis()}
        onSave={vi.fn()}
        profile={makeProfile()}
        onOpenSos={vi.fn()}
      />,
    );
    expect(screen.getByText(/0\/2 done/i)).toBeInTheDocument();
    const boxes = screen.getAllByRole("checkbox");
    expect(boxes.length).toBe(2);
    await user.click(boxes[0]);
    expect(boxes[0]).toBeChecked();
    expect(screen.getByText(/1\/2 done/i)).toBeInTheDocument();
    await user.click(boxes[1]);
    expect(screen.getByText(/2\/2 done/i)).toBeInTheDocument();
  });
});