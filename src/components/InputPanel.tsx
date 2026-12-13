"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import {
  Image as ImageIcon,
  Loader2,
  MapPin,
  Mic,
  Navigation,
  Radio,
  Square,
  X,
  Sparkles,
} from "lucide-react";
import { DEMO_PRESETS } from "@/lib/demoPresets";
import { getStoredApiKey } from "@/lib/apiKey";
import type { CrisisAnalysis } from "@/types/crisis";

/** Exact spec one-click scenarios (kept in sync with the first two DEMO_PRESETS). */
const FLOOD_EXAMPLE_TEXT = "Children are stuck near the school, roads are blocked and water levels are rising.";
const ACCIDENT_EXAMPLE_TEXT =
  "हाईवे पर सड़क दुर्घटना हुई है, दो लोग घायल हैं और मदद की तुरंत जरूरत है।";

const EXAMPLE_BUTTON =
  "inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-blue-300 bg-blue-50 px-4 text-sm font-semibold text-blue-900 hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

interface InputPanelProps {
  onResult: (analysis: CrisisAnalysis) => void;
  onBusyChange: (busy: boolean) => void;
}

interface Gps {
  lat: number;
  lng: number;
}

export function InputPanel({ onResult, onBusyChange }: InputPanelProps) {
  const [text, setText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [gps, setGps] = useState<Gps | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Completion-only live region: never announces typing, selections, or progress.
  const [announcement, setAnnouncement] = useState("");

  const mediaRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const previewRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const revokePreview = useCallback(() => {
    if (previewRef.current) {
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    }
  }, []);

  useEffect(() => () => revokePreview(), [revokePreview]);

  useEffect(() => {
    if (!recording) return;
    timerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [recording]);

  const attachImage = (file: File | null) => {
    revokePreview();
    setImageFile(file);
    if (file) {
      const url = URL.createObjectURL(file);
      previewRef.current = url;
      setImagePreview(url);
    } else {
      setImagePreview(null);
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("Audio recording is not supported in this browser. You can type instead.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRef.current = recorder;
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setAudioBlob(blob);
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        setRecordSeconds(0);
      };
      recorder.start();
      setRecording(true);
      setRecordSeconds(0);
    } catch {
      setError("Microphone permission was denied or is unavailable. You can type instead.");
    }
  };

  const stopRecording = () => mediaRef.current?.stop();

  const shareGps = async () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 }),
      );
      setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      setError("Could not read your location. You can still continue without it.");
    }
  };

  const postAnalysis = async (
    inputText: string,
    image: File | null,
    audio: Blob | null,
    location: Gps | null,
  ) => {
    if (busy) return;
    if (!inputText.trim() && !image && !audio) {
      setError("Add a description or attach a photo/voice note first.");
      return;
    }
    setBusy(true);
    setError(null);
    setAnnouncement("");
    onBusyChange(true);
    try {
      const form = new FormData();
      if (inputText.trim()) form.append("text", inputText.trim());
      if (image) form.append("image", image);
      if (audio) form.append("audio", audio, "recording.webm");
      if (location) {
        form.append("lat", String(location.lat));
        form.append("lng", String(location.lng));
      }
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "x-lifebridge-api-key": getStoredApiKey() },
        body: form,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || typeof data !== "object") {
        throw new Error(data?.error ?? `Analysis failed (${res.status}).`);
      }
      onResult(data as CrisisAnalysis);
      setAnnouncement("Action plan ready.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
      onBusyChange(false);
      if (timerRef.current) clearInterval(timerRef.current);
    }
  };

  const submit = () => {
    void postAnalysis(text, imageFile, audioBlob, gps);
  };

  // One-click example: clears attachments, loads the preset text, and runs immediately.
  const runDemo = (presetText: string) => {
    revokePreview();
    setImageFile(null);
    setImagePreview(null);
    setAudioBlob(null);
    setGps(null);
    setError(null);
    setText(presetText);
    void postAnalysis(presetText, null, null, null);
  };

  const onDragOver = (e: DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setDragging(true);
  };
  const onDragLeave = () => setDragging(false);
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) attachImage(file);
  };

  const hasInput = text.trim() || imageFile || audioBlob;

  return (
    <section
      aria-labelledby="report-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <h2 id="report-heading" className="text-lg font-semibold text-slate-900">
        Describe the situation
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Type in your own words — English, Hindi, or Hinglish. Photo, voice, or location are optional.
      </p>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => runDemo(FLOOD_EXAMPLE_TEXT)}
          disabled={busy}
          className={EXAMPLE_BUTTON}
        >
          Load Flood Example (EN)
        </button>
        <button
          type="button"
          onClick={() => runDemo(ACCIDENT_EXAMPLE_TEXT)}
          disabled={busy}
          className={EXAMPLE_BUTTON}
        >
          Load Accident Example (हिन्दी)
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="mt-4">
        <p className="text-xs font-medium text-slate-500">Try an example</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {DEMO_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => runDemo(p.text)}
              disabled={busy}
              className="min-h-[44px] rounded-full border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:border-blue-400 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <label htmlFor="crisis-text" className="mt-4 block text-sm font-medium text-slate-800">
        What is happening?
      </label>
      <textarea
        id="crisis-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        disabled={busy}
        rows={4}
        placeholder="e.g., Children are stuck near the school, roads are blocked and water levels are rising."
        className="mt-1.5 w-full resize-y rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 disabled:bg-slate-50"
      />

      <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <summary className="flex min-h-[44px] cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          More options: photo, voice note, or location
        </summary>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={busy}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
          >
            <ImageIcon className="h-4 w-4" /> Photo / screenshot
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => attachImage(e.target.files?.[0] ?? null)}
          />
          {imagePreview && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 py-1 pl-1 pr-2 text-emerald-800">
              {/* Local blob preview — next/image can't optimize object URLs. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={imagePreview} alt="Attached" className="h-8 w-8 rounded object-cover" />
              <span className="text-xs">image attached</span>
              <button type="button" onClick={() => attachImage(null)} aria-label="Remove image" className="hover:text-rose-700">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {recording ? (
            <button
              type="button"
              onClick={stopRecording}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-3 text-sm font-semibold text-rose-800"
            >
              <Square className="h-4 w-4" /> Stop ({recordSeconds}s)
            </button>
          ) : (
            <button
              type="button"
              onClick={startRecording}
              disabled={busy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              <Mic className="h-4 w-4" /> Voice note
            </button>
          )}
          {audioBlob && !recording && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800">
              <Radio className="h-3 w-3" /> audio {Math.max(1, Math.round(audioBlob.size / 1024))}KB
              <button type="button" onClick={() => setAudioBlob(null)} aria-label="Remove audio" className="hover:text-rose-700">
                <X className="h-3 w-3" />
              </button>
            </span>
          )}
          {gps ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-emerald-800">
              <MapPin className="h-3 w-3" /> GPS {gps.lat.toFixed(4)}, {gps.lng.toFixed(4)}
              <button type="button" onClick={() => setGps(null)} aria-label="Remove location" className="hover:text-rose-700">
                <X className="h-3 w-3" />
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={shareGps}
              disabled={busy}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              <Navigation className="h-4 w-4" /> Share GPS
            </button>
          )}
        </div>
        <div
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          className={`mt-2 rounded-xl border border-dashed p-3 text-xs transition-colors ${
            dragging ? "border-blue-400 bg-blue-50 text-blue-800" : "border-slate-300 text-slate-500"
          }`}
        >
          Drag & drop a photo/screenshot here to attach it.
        </div>
      </details>

      <div className="mt-4">
        <button
          type="button"
          onClick={submit}
          disabled={busy || !hasInput}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-base font-semibold text-white hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Building your plan…
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" /> Get my action plan
            </>
          )}
        </button>
        {!busy && !hasInput && (
          <p className="mt-2 text-center text-xs text-slate-500">
            Add a description or attach a photo/voice note to continue.
          </p>
        )}
      </div>

      {/* Completion-only live region: announced when an action plan arrives, not during input/progress. */}
      <div aria-live="polite" role="status" className="sr-only">
        {announcement}
      </div>

      <p className="mt-3 text-xs text-slate-500">
        Triage aid, not emergency services. In immediate danger, call 112.
      </p>
    </section>
  );
}
