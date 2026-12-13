// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { EmptyState } from "@/components/EmptyState";

describe("EmptyState", () => {
  it("renders content, children, and calls onAction", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EmptyState title="Nothing" message="Here" actionLabel="Go" onAction={onAction}>
        <span>child</span>
      </EmptyState>,
    );
    expect(screen.getByText("Nothing")).toBeInTheDocument();
    expect(screen.getByText("Here")).toBeInTheDocument();
    expect(screen.getByText("child")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Go/i }));
    expect(onAction).toHaveBeenCalled();
  });

  it("renders no action button when absent", () => {
    render(<EmptyState title="T" message="M" />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});