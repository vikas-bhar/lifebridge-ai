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
import { CATEGORY_LABEL, LANGUAGE_LABEL, URGENCY_LABEL, urgencyBannerClasses } from "@/lib/labels";
import { respondersLines, type MedicalProfile } from "@/lib/profile";
import { OfflineGuide } from "@/components/OfflineGuide";
import type { CrisisAnalysis, GeminiTriage } from "@/types/crisis";

interface TriageDashboardProps {
  analysis: CrisisAnalysis;
  onSave: () => void;
  profile: MedicalProfile;
  onOpenSos: () => void;
}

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
      [triage.executiveSummary, ...triage.actionPlan.map((a) => `${a.step}. ${a.text}`)].join(" "),
    );
    utterance.lang = triage.detectedLanguage === "hi" ? "hi-IN" : "en-IN";
    utterance.rate = 1;
    window.speechSynthesis.speak(utterance);
  };

  const done = triage.actionPlan.filter((a) => checked.has(a.step)).length;

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <h3 className="text-base font-semibold text-slate-900">Action Planner</h3>
        <span className="text-xs text-slate-500">
          {done}/{triage.actionPlan.length} done
        </span>
        <button
          type="button"
          onClick={speak}
          className="ml-auto inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          <Volume2 className="h-4 w-4" /> Read steps aloud
        </button>
      </div>
      <ol className="space-y-2">
        {triage.actionPlan.map((a) => {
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
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const responderLines = respondersLines(profile);

  const plannerKey = `${triage.incidentCategory}|${triage.actionPlan.map((a) => a.text).join("|")}`;

  useEffect(
    () => () => {
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    },
    [],
  );

  const buildReport = () => {
    const lines = [
      "LIFEBridge AI — CRISIS DISPATCH REPORT",
      `Generated: ${new Date().toISOString()}`,
      `Category: ${CATEGORY_LABEL[triage.incidentCategory] ?? triage.incidentCategory} | Urgency: ${URGENCY_LABEL[triage.urgencyLevel] ?? triage.urgencyLevel} | Language: ${LANGUAGE_LABEL[triage.detectedLanguage] ?? triage.detectedLanguage}`,
      isDemo ? "MODE: Demo (no live model)" : `Model: ${analysis.model}`,
      "",
      "SUMMARY:",
      triage.executiveSummary,
      "",
      "OBSERVED FACTS:",
      ...triage.observedFacts.map((f) => `- [${f.source}] ${f.text}`),
      "",
      "POTENTIAL RISKS:",
      ...triage.potentialRisks.map((r) => `- ${r.hazard}: ${r.detail}`),
      "",
      "ACTION PLAN:",
      ...triage.actionPlan.map((a) => `${a.step}. ${a.text}`),
      "",
      "STILL NEEDED:",
      ...triage.missingIntel.map((m) => `- ${m.field}: ${m.why}`),
      "",
      "VERIFIED HELPLINES (hardcoded directory):",
      ...resources.map((r) => `- ${r.label}: ${r.number}${r.note ? ` — ${r.note}` : ""}`),
      ...(location ? [`\nLocation: ${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}`] : []),
      "",
      `Maps: ${mapsUrl}`,
      "",
      `SAFETY: ${safetyDisclaimer}`,
    ];
    return lines.join("\n");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(buildReport());
      setCopied(true);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const shareWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(buildReport())}`, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="space-y-4">
      <div role="note" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900">
        <strong className="font-semibold">Safety:</strong> {safetyDisclaimer}
      </div>

      <div className={`rounded-2xl border p-4 ${urgencyBannerClasses(triage.urgencyLevel)}`}>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-black/10 px-2 py-1 text-xs font-bold">
            {URGENCY_LABEL[triage.urgencyLevel] ?? triage.urgencyLevel}
          </span>
          <span className="rounded-full bg-black/10 px-2 py-1 text-xs font-semibold">
            {CATEGORY_LABEL[triage.incidentCategory] ?? triage.incidentCategory}
          </span>
          <span className="rounded-full bg-black/10 px-2 py-1 text-xs font-semibold">
            {LANGUAGE_LABEL[triage.detectedLanguage] ?? triage.detectedLanguage}
          </span>
          {isDemo && <span className="rounded-full bg-white/70 px-2 py-1 text-xs font-semibold">DEMO MODE</span>}
        </div>
        <p className="mt-2 text-base font-semibold leading-relaxed">{triage.executiveSummary}</p>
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
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> Confirmed / Observed Facts
          </h3>
          <ul className="space-y-1 text-sm text-slate-700">
            {triage.observedFacts.length === 0 && <li className="text-slate-500">None reported.</li>}
            {triage.observedFacts.map((f, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-emerald-600">✓</span>
                <span>
                  {f.text}{" "}
                  <span className="text-xs text-slate-500">({f.source.replace("_", " ")})</span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl border border-amber-200 bg-white p-4">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-800">
            <AlertTriangle className="h-4 w-4" /> Potential Secondary Risks
          </h3>
          <ul className="space-y-1 text-sm text-slate-700">
            {triage.potentialRisks.length === 0 && <li className="text-slate-500">None inferred.</li>}
            {triage.potentialRisks.map((r, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-amber-600">!</span>
                <span>
                  <strong>{r.hazard}</strong> — {r.detail}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <ActionPlanner key={plannerKey} triage={triage} />

      <section className="rounded-2xl border border-slate-200 bg-white p-4">
        <h3 className="mb-2 text-sm font-semibold text-slate-900">Still needed for responders</h3>
        <ul className="space-y-1 text-sm text-slate-700">
          {triage.missingIntel.length === 0 && <li>Nothing critical missing.</li>}
          {triage.missingIntel.map((m, i) => (
            <li key={i}>
              <strong>{m.field}</strong> — {m.why}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-emerald-900">
          <Phone className="h-4 w-4" /> Verified helplines (hardcoded directory)
        </h3>
        <div className="flex flex-wrap gap-2">
          {resources.map((r) => (
            <a
              key={r.number}
              href={`tel:${r.number}`}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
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
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-300 bg-white px-3 text-sm font-medium text-emerald-900 hover:bg-emerald-100"
          >
            <Map className="h-4 w-4" /> Find nearest hospitals / relief shelters on maps
          </a>
          {location && (
            <span className="text-xs text-slate-600">
              using GPS {location.lat.toFixed(4)}, {location.lng.toFixed(4)}
            </span>
          )}
        </div>
      </section>

      <OfflineGuide category={triage.incidentCategory} />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenSos}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-rose-600 px-3 text-sm font-semibold text-white hover:bg-rose-700"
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
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-60"
        >
          <Save className="h-4 w-4" /> {saved ? "Saved to History" : "Save report"}
        </button>
        <details>
          <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100">
            <Share2 className="h-4 w-4" /> Report and share
          </summary>
          <div className="mt-2 rounded-xl border border-slate-200 bg-white p-3">
            <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
              {buildReport()}
            </pre>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={copy}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-slate-800 px-3 text-sm font-medium text-white hover:bg-slate-700"
              >
                <Copy className="h-4 w-4" /> {copied ? "Copied!" : "Copy for WhatsApp / Authorities"}
              </button>
              <button
                type="button"
                onClick={shareWhatsApp}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-emerald-600 px-3 text-sm font-semibold text-white hover:bg-emerald-700"
              >
                <Share2 className="h-4 w-4" /> Share via WhatsApp
              </button>
            </div>
          </div>
        </details>
      </div>
    </div>
  );
}
