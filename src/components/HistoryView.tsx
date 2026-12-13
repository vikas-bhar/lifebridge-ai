"use client";

import { Trash2 } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { CATEGORY_LABEL, URGENCY_LABEL, urgencyPillClasses } from "@/lib/labels";
import type { SavedReport } from "@/lib/history";

interface HistoryViewProps {
  history: SavedReport[];
  onRestore: (r: SavedReport) => void;
  onDelete: (id: string) => void;
  onClear: () => void;
  onNewReport: () => void;
}

export function HistoryView({ history, onRestore, onDelete, onClear, onNewReport }: HistoryViewProps) {
  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">History</h1>
        <p className="mt-1 text-sm text-slate-600">
          Reports you save are stored only in this browser (local storage).
        </p>
      </header>

      {history.length === 0 ? (
        <EmptyState
          title="No saved reports yet"
          message="When you save a plan, it shows up here so you can come back to it."
          actionLabel="New report"
          onAction={onNewReport}
        />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">
              {history.length} saved
            </p>
            <button
              type="button"
              onClick={onClear}
              className="min-h-[44px] rounded-lg px-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
            >
              Clear all
            </button>
          </div>

          <ul className="space-y-3">
            {history.map((r) => {
              const t = r.analysis.triage;
              return (
                <li key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-1 text-xs font-semibold ring-1 ${urgencyPillClasses(t.urgencyLevel)}`}>
                      {URGENCY_LABEL[t.urgencyLevel] ?? t.urgencyLevel}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                      {CATEGORY_LABEL[t.incidentCategory] ?? t.incidentCategory}
                    </span>
                    {r.analysis.isDemo && (
                      <span className="rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-500">Demo</span>
                    )}
                    <span className="ml-auto text-xs text-slate-500">
                      {new Date(r.savedAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{t.executiveSummary}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onRestore(r)}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-600 px-3 text-sm font-semibold text-white hover:bg-blue-700"
                    >
                      Open report
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(r.id)}
                      aria-label="Delete report"
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-4 w-4" /> Delete
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
