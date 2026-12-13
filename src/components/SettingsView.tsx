import { Info, Shield, Trash2 } from "lucide-react";

interface SettingsViewProps {
  historyCount: number;
  onClearHistory: () => void;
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

export function SettingsView({ historyCount, onClearHistory }: SettingsViewProps) {
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">Preferences, data, and safety.</p>
      </header>

      <Card title="Privacy & data" icon={<Shield className="h-4 w-4 text-slate-500" />}>
        <p>
          Saved reports stay in this browser only (local storage) — nothing is uploaded. Clear them anytime.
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
          The app works out of the box using built-in example scenarios. Add a <code className="rounded bg-slate-100 px-1">GEMINI_API_KEY</code> to get live AI analysis; otherwise it runs in clearly-labeled Demo Mode (resources still come from the verified directory).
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
            <li>Verify guidance locally; this tool does not replace professional help.</li>
          </ul>
        </div>
      </details>
    </div>
  );
}
