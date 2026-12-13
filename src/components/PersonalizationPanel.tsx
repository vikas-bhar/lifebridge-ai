"use client";

import type { MedicalProfile } from "@/lib/profile";
import type { Accessibility } from "@/lib/a11y";

interface PersonalizationPanelProps {
  profile: MedicalProfile;
  setProfile: (p: MedicalProfile) => void;
  a11y: Accessibility;
  setA11y: (a: Accessibility) => void;
}

export function PersonalizationPanel({ profile, setProfile, a11y, setA11y }: PersonalizationPanelProps) {
  const field = (label: string, value: string, onChange: (v: string) => void, placeholder: string) => (
    <label className="block">
      <span className="text-sm font-medium text-slate-800">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
      />
    </label>
  );

  const set = (patch: Partial<MedicalProfile>) => setProfile({ ...profile, ...patch });

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <h2 className="text-base font-semibold text-slate-900">Medical & emergency profile</h2>
      <p className="mt-1 text-sm text-slate-600">
        Shown to responders and included in contact alerts. Stored on this device.
      </p>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {field("Blood type", profile.bloodType, (v) => set({ bloodType: v }), "e.g., O+")}
        {field("Allergies", profile.allergies, (v) => set({ allergies: v }), "e.g., penicillin")}
        {field("Conditions", profile.conditions, (v) => set({ conditions: v }), "e.g., asthma")}
        {field("Medications", profile.medications, (v) => set({ medications: v }), "e.g., insulin")}
        <label className="sm:col-span-2">
          <span className="text-sm font-medium text-slate-800">Notes</span>
          <textarea
            value={profile.notes}
            onChange={(e) => set({ notes: e.target.value })}
            placeholder="Anything responders should know"
            rows={2}
            className="mt-1 w-full resize-y rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30"
          />
        </label>
      </div>

      <div className="mt-4 border-t border-slate-200 pt-4">
        <h3 className="text-sm font-semibold text-slate-900">Accessibility</h3>
        <label className="mt-2 flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={a11y.highContrast}
            onChange={(e) => setA11y({ ...a11y, highContrast: e.target.checked })}
            className="h-4 w-4 accent-blue-600"
          />
          High contrast
        </label>
        <label className="flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={a11y.reduceMotion}
            onChange={(e) => setA11y({ ...a11y, reduceMotion: e.target.checked })}
            className="h-4 w-4 accent-blue-600"
          />
          Reduce motion
        </label>
      </div>
    </section>
  );
}
