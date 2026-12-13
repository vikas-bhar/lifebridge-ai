"use client";

import { useEffect, useSyncExternalStore, useState } from "react";
import { Phone } from "lucide-react";
import { AppShell, type View } from "@/components/AppShell";
import { InputPanel } from "@/components/InputPanel";
import { TriageDashboard } from "@/components/TriageDashboard";
import { HistoryView } from "@/components/HistoryView";
import { SettingsView } from "@/components/SettingsView";
import { SosPanel } from "@/components/SosPanel";
import { Toast } from "@/components/Toast";
import {
  clearHistory,
  deleteReport,
  getHistoryServerSnapshot,
  getHistorySnapshot,
  saveReport,
  subscribeHistory,
  type SavedReport,
} from "@/lib/history";
import { contactsStore, SEED_CONTACTS, type EmergencyContact } from "@/lib/contacts";
import { profileStore, type MedicalProfile } from "@/lib/profile";
import { a11yStore, type Accessibility } from "@/lib/a11y";
import type { CrisisAnalysis } from "@/types/crisis";

function Skeleton({ className }: { className?: string }) {
  return <div className={`animate-pulse rounded-xl bg-slate-200 ${className ?? ""}`} />;
}

function AnalysisSkeleton() {
  return (
    <div
      className="mt-4 rounded-2xl border border-slate-200 bg-white p-5"
      aria-busy="true"
      aria-label="Building your action plan"
    >
      <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600" />
        Building your plan — this usually takes a few seconds.
      </div>
      <div className="mt-4 space-y-3">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <div className="grid gap-3 pt-1 sm:grid-cols-2">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-20 w-full" />
      </div>
    </div>
  );
}

export default function Home() {
  const [view, setView] = useState<View>("new");
  const [analysis, setAnalysis] = useState<CrisisAnalysis | null>(null);
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [sosOpen, setSosOpen] = useState(false);

  const history = useSyncExternalStore(
    subscribeHistory,
    getHistorySnapshot,
    getHistoryServerSnapshot,
  );
  const contacts = useSyncExternalStore(
    contactsStore.subscribe,
    contactsStore.getSnapshot,
    contactsStore.getServerSnapshot,
  );
  const profile = useSyncExternalStore(
    profileStore.subscribe,
    profileStore.getSnapshot,
    profileStore.getServerSnapshot,
  );
  const a11y = useSyncExternalStore(
    a11yStore.subscribe,
    a11yStore.getSnapshot,
    a11yStore.getServerSnapshot,
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const handleResult = (a: CrisisAnalysis) => {
    setAnalysis(a);
    setLoading(false);
  };
  const handleBusy = (b: boolean) => setLoading(b);
  const handleNewReport = () => setAnalysis(null);
  const handleNav = (v: View) => {
    if (v === "new") setAnalysis(null);
    setView(v);
  };

  const handleSave = () => {
    if (!analysis) return;
    saveReport(analysis);
    setToast("Report saved to History.");
  };
  const handleDelete = (id: string) => {
    deleteReport(id);
    setToast("Report deleted.");
  };
  const handleClear = () => {
    clearHistory();
    setToast("History cleared.");
  };
  const handleRestore = (r: SavedReport) => {
    setAnalysis(r.analysis);
    setView("new");
    setToast("Report loaded.");
  };

  const contactHandlers = {
    add: (c: Omit<EmergencyContact, "id">) =>
      contactsStore.set((prev) => [
        ...prev,
        { ...c, id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}` },
      ]),
    update: (id: string, c: Omit<EmergencyContact, "id">) =>
      contactsStore.set((prev) => prev.map((x) => (x.id === id ? { ...x, ...c } : x))),
    delete: (id: string) => contactsStore.set((prev) => prev.filter((x) => x.id !== id)),
    seed: () => contactsStore.set(SEED_CONTACTS),
  };
  const setProfile = (p: MedicalProfile) => profileStore.set(p);
  const setA11y = (a: Accessibility) => a11yStore.set(a);

  return (
    <>
      <AppShell view={view} onChange={handleNav} historyCount={history.length} a11y={a11y}>
        {view === "history" ? (
          <HistoryView
            history={history}
            onRestore={handleRestore}
            onDelete={handleDelete}
            onClear={handleClear}
            onNewReport={() => setView("new")}
          />
        ) : view === "settings" ? (
          <SettingsView
            historyCount={history.length}
            onClearHistory={handleClear}
            contacts={contacts}
            onAddContact={contactHandlers.add}
            onUpdateContact={contactHandlers.update}
            onDeleteContact={contactHandlers.delete}
            onSeedContacts={contactHandlers.seed}
            profile={profile}
            setProfile={setProfile}
            a11y={a11y}
            setA11y={setA11y}
          />
        ) : analysis ? (
          <>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Your action plan</h1>
                <p className="mt-1 text-sm text-slate-600">
                  Review the steps, then call a helpline if you need help now.
                </p>
              </div>
              <button
                type="button"
                onClick={handleNewReport}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100"
              >
                New report
              </button>
            </div>
            <TriageDashboard
              analysis={analysis}
              onSave={handleSave}
              profile={profile}
              onOpenSos={() => setSosOpen(true)}
            />
          </>
        ) : (
          <>
            <header className="mb-4">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">What&apos;s happening?</h1>
              <p className="mt-1 text-sm text-slate-600">
                Describe the situation in your own words (English, Hindi, or Hinglish). We&apos;ll suggest a safety
                plan and verified helplines. No account or API key needed. In immediate danger, call 112.
              </p>
            </header>
            <InputPanel onResult={handleResult} onBusyChange={handleBusy} />
            {loading && <AnalysisSkeleton />}
          </>
        )}
      </AppShell>

      <button
        type="button"
        onClick={() => setSosOpen(true)}
        aria-label="Emergency SOS"
        className="fixed bottom-20 right-4 z-40 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-rose-600 px-4 text-sm font-semibold text-white shadow-lg hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2 lg:bottom-6 lg:right-6"
      >
        <Phone className="h-4 w-4" /> SOS
      </button>

      {sosOpen && (
        <SosPanel
          analysis={analysis}
          contacts={contacts}
          profile={profile}
          onClose={() => setSosOpen(false)}
        />
      )}
      <Toast message={toast} />
    </>
  );
}
