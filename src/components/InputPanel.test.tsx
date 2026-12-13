// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { InputPanel } from "@/components/InputPanel";
import { makeAnalysis } from "@/test/fixtures";

describe("InputPanel", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the form and disables the CTA when empty", () => {
    render(<InputPanel onResult={() => {}} onBusyChange={() => {}} />);
    expect(screen.getByText(/Describe the situation/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/What is happening/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Get my action plan/i })).toBeDisabled();
  });

  it("enables the CTA when text is entered and submits via /api/analyze", async () => {
    const user = userEvent.setup();
    const onResult = vi.fn();
    const onBusyChange = vi.fn();
    fetchMock.mockResolvedValue({ ok: true, json: async () => makeAnalysis() });
    render(<InputPanel onResult={onResult} onBusyChange={onBusyChange} />);
    await user.type(screen.getByLabelText(/What is happening/i), "Flood near school");
    const cta = screen.getByRole("button", { name: /Get my action plan/i });
    expect(cta).toBeEnabled();
    await user.click(cta);
    await waitFor(() => expect(onResult).toHaveBeenCalled());
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/analyze",
      expect.objectContaining({ method: "POST" }),
    );
    expect(onBusyChange).toHaveBeenCalledWith(true);
    expect(onBusyChange).toHaveBeenCalledWith(false);
  });

  it("loads a one-click example and submits its text", async () => {
    const user = userEvent.setup();
    const onResult = vi.fn();
    fetchMock.mockResolvedValue({ ok: true, json: async () => makeAnalysis() });
    render(<InputPanel onResult={onResult} onBusyChange={() => {}} />);
    await user.click(screen.getAllByRole("button", { name: /Load Flood Example \(EN\)/i })[0]);
    await waitFor(() => expect(onResult).toHaveBeenCalled());
    const body = fetchMock.mock.calls[0][1].body as FormData;
    expect(body.get("text")).toMatch(/Children are stuck near the school/i);
  });

  it("shows an alert when the request fails", async () => {
    const user = userEvent.setup();
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => ({ error: "Upstream down" }),
    });
    render(<InputPanel onResult={() => {}} onBusyChange={() => {}} />);
    await user.type(screen.getByLabelText(/What is happening/i), "Test");
    await user.click(screen.getByRole("button", { name: /Get my action plan/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/Upstream down/i);
  });
});