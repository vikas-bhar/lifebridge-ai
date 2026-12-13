// @vitest-environment jsdom
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import "@testing-library/jest-dom/vitest";
import PwaRegister from "@/components/PwaRegister";

describe("PwaRegister", () => {
  it("renders nothing outside production builds", () => {
    const { container } = render(<PwaRegister />);
    expect(container).toBeEmptyDOMElement();
  });
});