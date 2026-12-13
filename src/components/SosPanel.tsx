"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, MapPin, Phone, Share2, X } from "lucide-react";
import type { CrisisAnalysis } from "@/types/crisis";
import { CATEGORY_LABEL } from "@/lib/labels";
import { buildAlertText, smsLink, waLink, type EmergencyContact } from "@/lib/contacts";
import { respondersLines, type MedicalProfile } from "@/lib/profile";

interface SosPanelProps {
  analysis: CrisisAnalysis | null;
  contacts: EmergencyContact[];
  profile: MedicalProfile;
  onClose: () => void;
}

export function SosPanel({ analysis, contacts, profile, onClose }: SosPanelProps) {
  const [livePos, setLivePos] = useState<{ lat: number; lng: number } | null>(null);
  const [locState, setLocState] = useState<"idle" | "loading" | "error">("idle");
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triage = analysis?.triage;
  const summary = triage?.executiveSummary ?? "No situation details yet.";
  const category = triage ? CATEGORY_LABEL[triage.incidentCategory] ?? triage.incidentCategory : undefined;
  const location = analysis?.location ?? livePos;
  const locationText = location ? `${location.lat.toFixed(5)}, ${location.lng.toFixed(5)}` : "Location not captured";
  const mapsUrl =
    analysis?.mapsUrl ?? (location ? `https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}` : "");
  const profileLines = respondersLines(profile);
  const alertText = buildAlertText({ summary, location: locationText, category, profileLines });

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const getLocation = () => {
    if (!navigator.geolocation) {
      setLocState("error");
      return;
    }
    setLocState("loading");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLivePos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocState("idle");
      },
      () => setLocState("error"),
      { timeout: 8000 },
    );
  };

  const copyLocation = async () => {
    try {
      await navigator.clipboard.writeText(`${locationText}\n${mapsUrl}`);
      setCopied(true);
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Emergency"
    >
      <div className="max-h-[90vh] w-full overflow-auto rounded-t-2xl bg-white p-4 shadow-xl sm:max-w-lg sm:rounded-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">Emergency</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-300 px-3 text-slate-700 hover:bg-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mt-1 text-sm text-rose-700">
          Decision aid only — it does not call or message anyone automatically. Tap an action to dial or send.
        </p>

        <a
          href="tel:112"
          className="mt-3 flex min-h-[56px] w-full items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 text-base font-semibold text-white hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:ring-offset-2"
        >
          <Phone className="h-4 w-4" /> Call 112 now
        </a>

        <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="h-4 w-4 text-slate-500" />
            <span className="text-sm text-slate-800">{locationText}</span>
            {location && mapsUrl && (
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="ml-auto inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Open in maps
              </a>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {!location && (
              <button
                type="button"
                onClick={getLocation}
                disabled={locState === "loading"}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-60"
              >
                <MapPin className="h-4 w-4" />
                {locState === "loading" ? "Getting location…" : "Use my location"}
              </button>
            )}
            <button
              type="button"
              onClick={copyLocation}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 hover:bg-slate-100"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied!" : "Copy location"}
            </button>
          </div>
          {locState === "error" && <p className="mt-2 text-xs text-rose-700">Could not get location. You can still call 112.</p>}
        </div>

        <div className="mt-4">
          <h3 className="text-sm font-semibold text-slate-900">Notify trusted contacts</h3>
          {contacts.length === 0 ? (
            <p className="mt-1 text-sm text-slate-600">No contacts yet. Add them in Settings.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {contacts.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 p-2">
                  <span className="flex-1">
                    <span className="font-medium text-slate-800">{c.name}</span>{" "}
                    <span className="text-xs text-slate-500">
                      {c.relation} · {c.phone}
                    </span>
                  </span>
                  <a
                    href={smsLink(c.phone, alertText)}
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg border border-slate-300 bg-white px-2 text-sm font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Share2 className="h-4 w-4" /> SMS
                  </a>
                  <a
                    href={waLink(c.phone, alertText)}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-1 rounded-lg bg-emerald-600 px-2 text-sm font-semibold text-white hover:bg-emerald-700"
                  >
                    <Share2 className="h-4 w-4" /> WhatsApp
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        {profileLines.length > 0 && (
          <div className="mt-4 rounded-xl bg-amber-50 p-3">
            <h3 className="text-sm font-semibold text-amber-900">For responders</h3>
            <ul className="mt-1 space-y-0.5 text-sm text-amber-900">
              {profileLines.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </div>
        )}

        <p className="mt-3 text-[11px] text-slate-500">
          Data stays on this device. Share only with people you trust. In a real emergency, always call 112 first.
        </p>
      </div>
    </div>
  );
}
