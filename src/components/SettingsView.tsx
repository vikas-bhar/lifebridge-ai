import { useState } from "react";
import { Info, KeyRound, Shield, Trash2 } from "lucide-react";
import { ContactsManager } from "@/components/ContactsManager";
import { PersonalizationPanel } from "@/components/PersonalizationPanel";
import {
  clearStoredApiKey,
  hasStoredApiKey,
  maskStoredApiKey,
  setStoredApiKey,
} from "@/lib/apiKey";
import type { EmergencyContact } from "@/lib/contacts";
import type { MedicalProfile } from "@/lib/profile";
import type { Accessibility } from "@/lib/a11y";

interface SettingsViewProps {
  historyCount: number;
  onClearHistory: () => void;
  contacts: EmergencyContact[];
  onAddContact: (c: Omit<EmergencyContact, "id">) => void;
  onUpdateContact: (id: string, c: Omit<EmergencyContact, "id">) => void;
  onDeleteContact: (id: string) => void;
  onSeedContacts: () => void;
  profile: MedicalProfile;
  setProfile: (p: MedicalProfile) => void;
  a11y: Accessibility;
  setA11y: (a: Accessibility) => void;
}

function Card({ title, children, icon }: { title: string; children: React.ReactNode; icon?: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
        {icon}
        {title}
      </h2>
      <div className="mt-2 text-sm text-slate-600">{children}</div>
    </section>
  );
}

export function SettingsView({
  historyCount,
  onClearHistory,
  contacts,
  onAddContact,
  onUpdateContact,
  onDeleteContact,
  onSeedContacts,
  profile,
  setProfile,
  a11y,
  setA11y,
}: SettingsViewProps) {
  const [keyDraft, setKeyDraft] = useState("");
  const [keyNotice, setKeyNotice] = useState<string | null>(null);

  // Read-only client check during render: masked/length only, never the key itself.
  const hasStoredKey = hasStoredApiKey();

  const saveKey = () => {
    if (!keyDraft.trim()) {
      setKeyNotice("Enter an API key first.");
      return;
    }
    if (!setStoredApiKey(keyDraft)) {
      setKeyNotice("Could not save the key — browser storage is unavailable.");
      return;
    }
    setKeyDraft("");
    setKeyNotice("API key saved for this tab only. It is cleared when the tab closes.");
  };

  const clearKey = () => {
    clearStoredApiKey();
    setKeyDraft("");
    setKeyNotice("API key cleared. Demo Mode works without a key.");
  };

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">Preferences, emergency info, data, and safety.</p>
      </header>

      <ContactsManager
        contacts={contacts}
        onAdd={onAddContact}
        onUpdate={onUpdateContact}
        onDelete={onDeleteContact}
        onSeed={onSeedContacts}
      />

      <PersonalizationPanel profile={profile} setProfile={setProfile} a11y={a11y} setA11y={setA11y} />

      <Card title="Gemini API key (this tab only)" icon={<KeyRound className="h-4 w-4 text-slate-500" />}>
        <label htmlFor="api-key-input" className="block text-sm font-medium text-slate-800">
          Gemini API key
        </label>
        <input
          id="api-key-input"
          type="password"
          autoComplete="off"
          value={keyDraft}
          onChange={(e) => setKeyDraft(e.target.value)}
          placeholder={hasStoredKey ? "Enter a new key to replace it" : "Paste a Gemini API key"}
          aria-describedby="api-key-help"
          className="mt-1.5 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        <p id="api-key-help" className="mt-1 text-xs text-slate-500">
          Stored in this tab’s sessionStorage only — never localStorage, cookies, or the server. It is
          cleared when the tab closes.
        </p>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={saveKey}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            Save key
          </button>
          <button
            type="button"
            onClick={clearKey}
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-rose-50 hover:text-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
          >
            Clear Key
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-600" role="status">
          {hasStoredKey ? `Saved for this tab: ${maskStoredApiKey()}` : "No API key saved — Demo Mode works without one."}
        </p>
        {keyNotice && (
          <p role="status" className="mt-1 text-xs text-slate-600">
            {keyNotice}
          </p>
        )}
        <p className="mt-2 text-xs text-slate-500">
          Without a key the app runs offline Demo Mode; with a key, /api/analyze uses Gemini live. The key
          is sent as the x-lifebridge-api-key header only from this tab.
        </p>
      </Card>

      <Card title="Privacy & data" icon={<Shield className="h-4 w-4 text-slate-500" />}>
        <p>
          Saved reports, emergency contacts, and your medical profile stay in this browser only (local storage) —
          nothing is uploaded. Clear them anytime.
        </p>
        <button
          type="button"
          onClick={onClearHistory}
          disabled={historyCount === 0}
          className="mt-3 inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-4 w-4" /> Clear history ({historyCount})
        </button>
      </Card>

      <Card title="How this works (no API key needed)" icon={<Info className="h-4 w-4 text-slate-500" />}>
        <p>
          The app works out of the box using built-in example scenarios. Add a{" "}
          <code className="rounded bg-slate-100 px-1">GEMINI_API_KEY</code> for live AI analysis; otherwise it runs in
          clearly-labeled Demo Mode (resources still come from the verified directory). SOS actions build
          SMS/WhatsApp links you tap — the app never calls or sends automatically.
        </p>
      </Card>

      <details className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 text-base font-semibold text-slate-900">
          <Shield className="h-4 w-4 text-slate-500" /> Safety & limitations
        </summary>
        <div className="mt-2 text-sm text-slate-600">
          <ul className="space-y-2 list-disc pl-5">
            <li>LIFEBridge is a decision-support prototype — not an emergency service.</li>
            <li>In immediate danger, call 112 directly and follow local authorities.</li>
            <li>All phone numbers come from a hardcoded directory; the AI never fabricates contacts.</li>
            <li>Emergency contacts and medical data stay on this device unless you choose to share them.</li>
            <li>Verify guidance locally; this tool does not replace professional help.</li>
          </ul>
        </div>
      </details>
    </div>
  );
}
