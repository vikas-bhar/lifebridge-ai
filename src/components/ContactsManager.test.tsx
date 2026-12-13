// @vitest-environment jsdom
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import "@testing-library/jest-dom/vitest";
import { ContactsManager } from "@/components/ContactsManager";
import { makeContact } from "@/test/fixtures";

describe("ContactsManager", () => {
  it("adds a contact", async () => {
    const user = userEvent.setup();
    const onAdd = vi.fn();
    render(
      <ContactsManager contacts={[]} onAdd={onAdd} onUpdate={vi.fn()} onDelete={vi.fn()} onSeed={vi.fn()} />,
    );
    await user.type(screen.getByLabelText("Name"), "Jane");
    await user.type(screen.getByLabelText("Phone"), "9000000002");
    await user.type(screen.getByLabelText("Relation"), "Mom");
    await user.click(screen.getByRole("button", { name: /^Add$/i }));
    expect(onAdd).toHaveBeenCalledWith({ name: "Jane", phone: "9000000002", relation: "Mom" });
  });

  it("edits an existing contact and deletes one", async () => {
    const user = userEvent.setup();
    const onUpdate = vi.fn();
    const onDelete = vi.fn();
    render(
      <ContactsManager
        contacts={[makeContact()]}
        onAdd={vi.fn()}
        onUpdate={onUpdate}
        onDelete={onDelete}
        onSeed={vi.fn()}
      />,
    );
    await user.click(screen.getByRole("button", { name: /^Edit$/i }));
    const name = screen.getByLabelText("Name");
    await user.clear(name);
    await user.type(name, "Johnny");
    await user.click(screen.getByRole("button", { name: /^Update$/i }));
    expect(onUpdate).toHaveBeenCalledWith("1", expect.objectContaining({ name: "Johnny" }));
    await user.click(screen.getByRole("button", { name: /Delete Sam/i }));
    expect(onDelete).toHaveBeenCalledWith("1");
  });

  it("restores sample contacts", async () => {
    const user = userEvent.setup();
    const onSeed = vi.fn();
    render(
      <ContactsManager contacts={[]} onAdd={vi.fn()} onUpdate={vi.fn()} onDelete={vi.fn()} onSeed={onSeed} />,
    );
    await user.click(screen.getByRole("button", { name: /Restore sample contacts/i }));
    expect(onSeed).toHaveBeenCalled();
  });
});