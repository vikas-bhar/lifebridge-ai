// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { HistoryView } from "@/components/HistoryView";
import { makeReport } from "@/test/fixtures";

describe("HistoryView", () => {
  it("shows the empty state and a new-report action", async () => {
    const user = userEvent.setup();
    const onNewReport = vi.fn();
    render(
      <HistoryView
        history={[]}
        onRestore={vi.fn()}
        onDelete={vi.fn()}
        onClear={vi.fn()}
        onNewReport={onNewReport}
      />,
    );
    expect(screen.getByText(/No saved reports yet/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /New report/i }));
    expect(onNewReport).toHaveBeenCalled();
  });

  it("lists reports and wires restore/delete/clear", async () => {
    const user = userEvent.setup();
    const onRestore = vi.fn();
    const onDelete = vi.fn();
    const onClear = vi.fn();
    render(
      <HistoryView
        history={[makeReport()]}
        onRestore={onRestore}
        onDelete={onDelete}
        onClear={onClear}
        onNewReport={vi.fn()}
      />,
    );
    expect(screen.getByText(/Flood spreading near the school/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Open report/i }));
    expect(onRestore).toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /Delete report/i }));
    expect(onDelete).toHaveBeenCalledWith("r1");
    await user.click(screen.getByRole("button", { name: /Clear all/i }));
    expect(onClear).toHaveBeenCalled();
  });
});