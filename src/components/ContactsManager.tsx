"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { Trash2 } from "lucide-react";
import type { EmergencyContact } from "@/lib/contacts";

interface ContactsManagerProps {
  contacts: EmergencyContact[];
  onAdd: (c: Omit<EmergencyContact, "id">) => void;
  onUpdate: (id: string, c: Omit<EmergencyContact, "id">) => void;
  onDelete: (id: string) => void;
  onSeed: () => void;
}

export function ContactsManager({ contacts, onAdd, onUpdate, onDelete, onSeed }: ContactsManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [relation, setRelation] = useState("");

  const startEdit = (c: EmergencyContact) => {
    setEditingId(c.id);
    setName(c.name);
    setPhone(c.phone);
    setRelation(c.relation);
  };
  const reset = () => {
    setEditingId(null);
    setName("");
    setPhone("");
    setRelation("");
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    const data = { name: name.trim(), phone: phone.trim(), relation: relation.trim() || "Contact" };
    if (editingId) onUpdate(editingId, data);
    else onAdd(data);
    reset();
  };

  const input =
    "w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30";

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">Emergency contacts</h2>
      <p className="mt-1 text-sm text-slate-600">
        People who get your alert. Stored on this device. The sample contacts are shown — edit or replace them.
      </p>

      <form onSubmit={submit} className="mt-3 grid gap-2 sm:grid-cols-4">
        <input className={input} placeholder="Name" aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <input
          className={input}
          placeholder="Phone"
          aria-label="Phone"
          inputMode="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <input
          className={input}
          placeholder="Relation"
          aria-label="Relation"
          value={relation}
          onChange={(e) => setRelation(e.target.value)}
        />
        <button
          type="submit"
          className="min-h-[44px] rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700"
        >
          {editingId ? "Update" : "Add"}
        </button>
      </form>

      <ul className="mt-3 space-y-2">
        {contacts.map((c) => (
          <li key={c.id} className="flex items-center gap-2 rounded-lg border border-slate-200 p-2">
            <span className="flex-1">
              <span className="font-medium text-slate-800">{c.name}</span>{" "}
              <span className="text-xs text-slate-500">
                {c.relation} · {c.phone}
              </span>
            </span>
            <button
              type="button"
              onClick={() => startEdit(c)}
              className="min-h-[44px] rounded-lg border border-slate-300 px-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(c.id)}
              aria-label={`Delete ${c.name}`}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-slate-300 px-2 text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </li>
        ))}
      </ul>

      <button type="button" onClick={onSeed} className="mt-2 text-sm font-medium text-blue-700 hover:underline">
        Restore sample contacts
      </button>
    </section>
  );
}
