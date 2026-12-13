// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import { OfflineGuide } from "@/components/OfflineGuide";

describe("OfflineGuide", () => {
  it("renders the guide and the emergency number for a category", () => {
    render(<OfflineGuide category="FLOOD" />);
    expect(screen.getByText(/Offline quick guide/i)).toBeInTheDocument();
    expect(screen.getAllByText(/112/i).length).toBeGreaterThan(0);
  });
});