"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { DragEvent } from "react";
import {
  Image as ImageIcon,
  Loader2,
  Mic,
  MapPin,
  Navigation,
  Radio,
  Square,
  Upload,
  X,
} from "lucide-react";
import { DEMO_PRESETS } from "@/lib/demoPresets";
import type { CrisisAnalysis } from "@/types/crisis";

interface InputPanelProps {
  onResult: (analysis: CrisisAnalysis) => void;
  onError: (message: string) => void;
}

interface Gps { lat: number; lng: number }

export function InputPanel({ onResult, onError }: InputPanelProps) {
  const [text, setText] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [gps, setGps] = useState<Gps | null>(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);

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
      onError("Audio recording is not supported in this browser.");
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
      onError("Microphone permission was denied or is unavailable.");
    }
  };

  const stopRecording = () => mediaRef.current?.stop();

  const shareGps = async () => {
    if (!navigator.geolocation) {
      onError("Geolocation is not supported in this browser.");
      return;
    }
    try {
      const pos = await new Promise<GeolocationPosition>((resolve, reject) =>
        navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 8000 }),
      );
      setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
    } catch {
      onError("Could not read your location. You can still analyze without GPS.");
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
      onError("Add text, a photo/screenshot, or a voice note first.");
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      if (inputText.trim()) form.append("text", inputText.trim());
      if (image) form.append("image", image);
      if (audio) form.append("audio", audio, "recording.webm");
      if (location) {
        form.append("lat", String(location.lat));
        form.append("lng", String(location.lng));
      }
      const res = await fetch("/api/analyze", { method: "POST", body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || typeof data !== "object") {
        throw new Error(data?.error ?? `Analysis failed (${res.status}).`);
      }
      onResult(data as CrisisAnalysis);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Unexpected error during analysis.");
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (!text.trim() && !imageFile && !audioBlob) {
      onError("Add text, a photo/screenshot, or a voice note first.");
      return;
    }
    void postAnalysis(text, imageFile, audioBlob, gps);
  };

  // One-click demo: clears attachments, loads the preset text, and runs analysis immediately.
  const runDemo = (presetText: string) => {
    revokePreview();
    setImageFile(null);
    setImagePreview(null);
    setAudioBlob(null);
    setGps(null);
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

  return (
    <section className="rounded-2xl border border-slate-700 bg-slate-900/60 p-4 shadow-xl sm:p-6">
      <div className="mb-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-2 text-xs text-emerald-200">
        <strong className="font-semibold">Try a one-click demo</strong> — no API key needed; it runs instantly in
        clearly-labeled Demo Mode (resources still come from the hardcoded verified directory).
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">Demos</span>
        {DEMO_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => runDemo(p.text)}
            disabled={busy}
            className="rounded-full border border-slate-600 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-200 hover:border-slate-400 hover:bg-slate-700 disabled:opacity-60"
          >
            {p.label}
          </button>
        ))}
      </div>

      <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-400">
        What is happening?
      </label>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={4}
        placeholder={"Describe the crisis in English, Hindi, or Hinglish…\nExample: “Children are stuck near the school, roads are blocked and water levels are rising.”"}
        className="w-full resize-y rounded-xl border border-slate-700 bg-slate-950/60 p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
      />

      <div
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed p-3 text-xs transition-colors ${
          dragging ? "border-emerald-400 bg-emerald-500/10 text-emerald-200" : "border-slate-700 text-slate-400"
        }`}
      >
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700"
        >
          <ImageIcon className="h-4 w-4" /> Photo / screenshot
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => attachImage(e.target.files?.[0] ?? null)}
        />
        <span>…or drag & drop an image/screenshot here</span>

        {imagePreview && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-1 text-emerald-300">
            <ImageIcon className="h-3 w-3" /> image attached
            <button type="button" onClick={() => attachImage(null)} aria-label="Remove image" className="hover:text-rose-300">
              <X className="h-3 w-3" />
            </button>
          </span>
        )}

        {recording ? (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2 rounded-xl border border-rose-500/60 bg-rose-500/20 px-3 py-2 font-semibold text-rose-200"
          >
            <Square className="h-4 w-4" /> Stop ({recordSeconds}s)
          </button>
        ) : (
          <button
            type="button"
            onClick={startRecording}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700"
          >
            <Mic className="h-4 w-4" /> Voice note
          </button>
        )}
        {audioBlob && !recording && (
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-1 text-emerald-300">
            <Radio className="h-3 w-3" /> audio {Math.max(1, Math.round(audioBlob.size / 1024))}KB
            <button type="button" onClick={() => setAudioBlob(null)} aria-label="Remove audio" className="hover:text-rose-300">
              <X className="h-3 w-3" />
            </button>
          </span>
        )}

        {gps ? (
          <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/10 px-2 py-1 text-emerald-300">
            <MapPin className="h-3 w-3" /> GPS {gps.lat.toFixed(4)}, {gps.lng.toFixed(4)}
            <button type="button" onClick={() => setGps(null)} aria-label="Remove location" className="hover:text-rose-300">
              <X className="h-3 w-3" />
            </button>
          </span>
        ) : (
          <button
            type="button"
            onClick={shareGps}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-3 py-2 font-medium text-slate-200 hover:bg-slate-700"
          >
            <Navigation className="h-4 w-4" /> Share GPS
          </button>
        )}

        <button
          type="button"
          onClick={submit}
          disabled={busy}
          className="ml-auto inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Analyzing…
            </>
          ) : (
            <>
              <Upload className="h-4 w-4" /> Analyze crisis
            </>
          )}
        </button>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
        This tool is a triage aid, not a substitute for emergency services. In immediate danger, call 112 directly.
      </p>
    </section>
  );
}
