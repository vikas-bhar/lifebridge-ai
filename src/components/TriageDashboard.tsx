"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Map,
  Phone,
  Save,
  Share2,
  Volume2,
} from "lucide-react";
import {
  CATEGORY_LABEL,
  LANGUAGE_LABEL,
  RESOURCE_CATEGORY_LABEL,
  URGENCY_LABEL,
  urgencyBannerClasses,
  urgencyPillClasses,
} from "@/lib/labels";
import { buildReport, buildSmsUri } from "@/lib/logic";
import { respondersLines, type MedicalProfile } from "@/lib/profile";
import { OfflineGuide } from "@/components/OfflineGuide";
import type { CrisisAnalysis, GeminiTriage } from "@/types/crisis";

interface TriageDashboardProps {
  analysis: CrisisAnalysis;
  onSave: () => void;
  profile: MedicalProfile;
  onOpenSos: () => void;
}

const ACTION_BUTTON =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-3 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2";

/** Owns the checklist state; remounts (fresh state) when the analysis plan changes via `key`. */
function ActionPlanner({ triage }: { triage: GeminiTriage }) {
  const [checked, setChecked] = useState<Set<number>>(new Set());

  const toggleStep = (step: number) => {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(step)) next.delete(step);
      else next.add(step);
      return next;
    });
  };

  const speak = () => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      [triage.summary, ...triage.action_steps.map((a) => `${a.step}. ${a.text}`)].join(" "),
    );
    utterance.lang = triage.detected_language === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  };

  const done = triage.action_steps.filter((a) => checked.has(a.step)).length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-slate-900">Action Planner</h3>
        <span className="text-xs text-slate-500">
          {done}/{triage.action_steps.length} done
        </span>
        <button
          type="button"
          onClick={speak}
          className={`${ACTION_BUTTON} ml-auto border border-slate-300 bg-white text-slate-700 hover:bg-slate-100`}
        >
          <Volume2 className="h-4 w-4" /> Read steps aloud
        </button>
      </div>
      <ol className="space-y-2">
        {triage.action_steps.map((a) => {
          const isDone = checked.has(a.step);
          return (
            <li key={a.step}>
              <label className="flex cursor-pointer items-start gap-2 rounded-lg p-2 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={isDone}
                  onChange={() => toggleStep(a.step)}
                  className="mt-1 h-4 w-4 accent-blue-600"
                />
                <span className={isDone ? "text-slate-500 line-through" : "text-slate-800"}>
                  <span className="font-semibold">{a.step}.</span> {a.text}
                </span>
              </label>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export function TriageDashboard({ analysis, onSave, profile, onOpenSos }: TriageDashboardProps) {
  const { triage, resources, mapsUrl, safetyDisclaimer, isDemo, location } = analysis;
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);
  const [smsRecipient, setSmsRecipient] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const responderLines = respondersLines(profile);
  const lastAnalysis = useRef<CrisisAnalysis | null>(null);

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  // Completion-only live region: announced when a new analysis arrives, never per keystroke.
  useEffect(() => {
    if (lastAnalysis.current === analysis) return;
    lastAnalysis.current = analysis;
    setAnnouncement("Action plan ready.");
  }, [analysis]);

  const report = () =>
    buildReport({
      triage: analysis.triage,
      resources: analysis.resources,
      mapsUrl: analysis.mapsUrl,
      safetyDisclaimer: analysis.safetyDisclaimer,
      model: analysis.model,
      isDemo: analysis.isDemo,
    });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(report());
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const shareSms = () => {
    if (typeof window === "undefined") return;
    window.location.href = buildSmsUri(smsRecipient.trim(), report());
  };

  const plannerKey = `${triage.category}|${triage.action_steps.map((a) => a.text).join("|")}`;

  return (
    <div className="space-y-4">
      <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900">
        <strong className="font-semibold">Safety:</strong> {safetyDisclaimer}
      </div>

      <div className={`rounded-2xl border p-4 ${urgencyBannerClasses(triage.urgency)}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2 py-1 text-xs font-bold ${urgencyPillClasses(triage.urgency)}`}>
            {URGENCY_LABEL[triage.urgency] ?? triage.urgency}
          </span>
          <span className="rounded-full bg-black/10 px-2 py-1 text-xs font-semibold">
            {CATEGORY_LABEL[triage.category] ?? triage.category}
          </span>
          <span className="rounded-full bg-black/10 px-2 py-1 text-xs font-semibold">
            {LANGUAGE_LABEL[triage.detected_language] ?? triage.detected_language}
          </span>
          {isDemo && <span className="rounded-full bg-black/10 px-2 py-1 text-xs font-semibold">DEMO MODE</span>}
          {!isDemo && <span className="rounded-full bg-black/10 px-2 py-1 text-xs font-semibold">LIVE MODEL</span>}
        </div>
        <p className="mt-2 text-base font-semibold leading-relaxed">{triage.summary}</p>
      </div>

      {responderLines.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <h2 className="text-sm font-semibold text-amber-900">For responders</h2>
          <ul className="mt-1 space-y-0.5 text-sm text-amber-900">
            {responderLines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-emerald-200 bg-white p-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> Summary
          </h2>
          <p className="text-sm leading-relaxed text-slate-700">{triage.summary}</p>
        </section>
        <section className="rounded-2xl border border-amber-200 bg-white p-4">
          <h2 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-800">
            <AlertTriangle className="h-4 w-4" /> Potential risks
          </h2>
          <ul className="space-y-1 text-sm text-slate-700">
            {triage.risks.length === 0 && <li className="text-slate-500">None inferred.</li>}
            {triage.risks.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-amber-600">!</span>
                <span>{r}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ActionPlanner key={plannerKey} triage={triage} />

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h2 className="mb-2 text-sm font-semibold text-slate-900">Resource categories</h2>
        <div className="flex flex-wrap gap-2">
          {triage.resource_categories.length === 0 && (
            <span className="text-sm text-slate-500">No categories returned.</span>
          )}
          {triage.resource_categories.map((c) => (
            <span
              key={c}
              className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200"
            >
              {RESOURCE_CATEGORY_LABEL[c] ?? c}
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
        <h2 className="mb-1 flex items-center gap-2 text-sm font-semibold text-emerald-900">
          <Phone className="h-4 w-4" /> Verified helplines (hardcoded directory)
        </h2>
        <p className="text-xs text-emerald-900/80">
          Numbers are merged from the verified directory only — the model never supplies contacts.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {resources.length === 0 && <p className="text-sm text-emerald-900">No resources for this category.</p>}
          {resources.map((r) => (
            <a
              key={`${r.label}-${r.number}`}
              href={`tel:${r.number}`}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
            >
              <Phone className="h-4 w-4" />
              {r.number}
              <span className="text-xs font-normal opacity-90">{r.label}</span>
            </a>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <a
            href={mapsUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 text-sm font-medium text-emerald-900 hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
          >
            <Map className="h-4 w-4" /> Find nearest hospitals / relief shelters on maps
          </a>
          {location ? (
            <span className="text-xs text-slate-600">
              using GPS {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
            </span>
          ) : (
            <span className="text-xs text-slate-500">Location not captured</span>
          )}
        </div>
        <p className="mt-2 text-[11px] text-emerald-900/80">
          Model: {analysis.model}
          {isDemo ? " (demo/offline — no live model)" : ""}
        </p>
      </section>

      <OfflineGuide category={triage.category} />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenSos}
          className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-rose-600 px-3 text-sm font-semibold text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
        >
          <Phone className="h-4 w-4" /> SOS
        </button>
        <button
          type="button"
          onClick={() => {
            onSave();
            setSaved(true);
          }}
          disabled={saved}
          className={`${ACTION_BUTTON} border border-slate-300 bg-white text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <Save className="h-4 w-4" /> {saved ? "Saved to History" : "Save report"}
        </button>
        <button
          type="button"
          onClick={copy}
          className={`${ACTION_BUTTON} bg-slate-800 text-white hover:bg-slate-700`}
        >
          <Copy className="h-4 w-4" /> {copied ? "Copied!" : "Copy Report"}
        </button>
        <button
          type="button"
          onClick={shareSms}
          className={`${ACTION_BUTTON} bg-emerald-600 text-white hover:bg-emerald-700`}
        >
          <Share2 className="h-4 w-4" /> Share via SMS
        </button>
      </div>

      <div className="flex flex-wrap items-end gap-2">
        <label htmlFor="sms-recipient" className="text-sm font-medium text-slate-700">
          Send SMS to (optional)
        </label>
        <input
          id="sms-recipient"
          type="tel"
          value={smsRecipient}
          onChange={(e) => setSmsRecipient(e.target.value)}
          placeholder="Phone number"
          className="min-h-[48px] w-56 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
      </div>

      <details className="rounded-2xl border border-slate-200 bg-white p-4">
        <summary className="flex min-h-[48px] cursor-pointer items-center gap-2 text-base font-semibold text-slate-900">
          <Share2 className="h-4 w-4 text-slate-500" /> Report and share
        </summary>
        <div className="mt-2 rounded-xl border border-slate-200 bg-white p-3">
          <p className="text-xs text-slate-600">
            Plain-text report. Use “Copy Report” or “Share via SMS” above to send it.
          </p>
          <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
            {report()}
          </pre>
        </div>
      </details>

      {/* Completion-only live region for screen readers. */}
      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>
    </div>
  );
}