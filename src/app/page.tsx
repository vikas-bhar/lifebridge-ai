"use client";

import { useState } from "react";
import { InputPanel } from "@/components/InputPanel";
import { TriageDashboard } from "@/components/TriageDashboard";
import type { CrisisAnalysis } from "@/types/crisis";

export default function Home() {
  const [analysis, setAnalysis] = useState<CrisisAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleResult = (a: CrisisAnalysis) => {
    setAnalysis(a);
    setError(null);
  };
  const handleError = (msg: string) => setError(msg);

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/80">
        <div className="mx-auto flex max-w-5xl flex-col gap-2 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
              LIFEBridge <span className="text-emerald-400">AI</span>
            </h1>
            <p className="text-xs text-slate-400">
              From crisis to action — triage, step-by-step plans, and verified resources.
            </p>
          </div>
          <div className="text-xs">
            <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/10 px-2 py-1 text-rose-300">
              Call 112 first in immediate danger
            </span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-5xl space-y-4 px-4 py-6">
        {error && (
          <div role="alert" className="rounded-xl border border-rose-500/50 bg-rose-500/10 p-3 text-sm text-rose-200">
            {error}
          </div>
        )}

        <InputPanel onResult={handleResult} onError={handleError} />

        {analysis ? (
          <TriageDashboard analysis={analysis} />
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
            <p className="font-semibold text-slate-300">No analysis yet</p>
            <p className="mt-1">
              Describe a crisis above (or load a demo) to get a triage dashboard, action plan, and verified helplines.
            </p>
          </div>
        )}
      </div>

      <footer className="mx-auto max-w-5xl px-4 pb-8 text-center text-[11px] text-slate-500">
        LIFEBridge AI is a decision-support prototype. It is not an emergency service and does not replace 112. Verify all
        guidance locally.
      </footer>
    </main>
  );
}
