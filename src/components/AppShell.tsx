"use client";

import { Clock, LifeBuoy, Phone, Plus, Settings } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { Accessibility } from "@/lib/a11y";

export type View = "new" | "history" | "settings";

const NAV: { id: View; label: string; icon: LucideIcon }[] = [
  { id: "new", label: "New Report", icon: Plus },
  { id: "history", label: "History", icon: Clock },
  { id: "settings", label: "Settings", icon: Settings },
];

interface AppShellProps {
  view: View;
  onChange: (view: View) => void;
  historyCount: number;
  a11y: Accessibility;
  children: ReactNode;
}

export function AppShell({ view, onChange, historyCount, a11y, children }: AppShellProps) {
  return (
    <div
      className="min-h-screen bg-slate-50 text-slate-900"
      data-contrast={a11y.highContrast ? "high" : "normal"}
      data-motion={a11y.reduceMotion ? "reduce" : "normal"}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex items-center gap-2 px-5 py-5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white">
            <LifeBuoy className="h-5 w-5" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-bold tracking-tight">
              LIFEBridge <span className="text-blue-600">AI</span>
            </span>
            <span className="block text-[11px] text-slate-500">From crisis to action</span>
          </span>
        </div>

        <nav className="flex-1 space-y-1 px-3" aria-label="Main">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            const count = item.id === "history" ? historyCount : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  active ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1 text-left">{item.label}</span>
                {count > 0 && (
                  <span className="rounded-full bg-blue-600 px-2 py-0.5 text-xs font-semibold text-white">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-rose-800">
              <Phone className="h-4 w-4" /> Immediate danger?
            </div>
            <a
              href="tel:112"
              className="mt-1.5 flex min-h-[44px] items-center justify-center rounded-lg bg-rose-600 px-3 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Call 112
            </a>
          </div>
          <p className="mt-2 px-1 text-[11px] leading-relaxed text-slate-500">
            Decision-support prototype — not an emergency service. Works without an API key.
          </p>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-white">
            <LifeBuoy className="h-4 w-4" />
          </span>
          <span className="text-sm font-bold tracking-tight">
            LIFEBridge <span className="text-blue-600">AI</span>
          </span>
        </div>
        <a
          href="tel:112"
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-rose-600 px-3 text-sm font-semibold text-white hover:bg-rose-700"
        >
          <Phone className="h-4 w-4" /> 112
        </a>
      </header>

      <main id="main" className="lg:pl-64">
        <div className="mx-auto max-w-3xl px-4 pb-28 pt-5 lg:pt-10 lg:pb-12">{children}</div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white lg:hidden" aria-label="Main">
        <div className="grid grid-cols-3">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            const count = item.id === "history" ? historyCount : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onChange(item.id)}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
                  active ? "text-blue-700" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {item.id === "history" && count > 0 && (
                    <span className="absolute -right-1.5 -top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold text-white">
                      {count}
                    </span>
                  )}
                </span>
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
