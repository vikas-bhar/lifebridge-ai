import type { Metadata, Viewport } from "next";
import { connection } from "next/server";
import "./globals.css";
import PwaRegister from "@/components/PwaRegister";
import PwaInstall from "@/components/PwaInstall";

export const metadata: Metadata = {
  title: "LIFEBridge AI — From Crisis to Action",
  description:
    "Multimodal crisis triage with structured action plans and verified India emergency resources. Decision-support prototype — call 112 in immediate danger.",
  applicationName: "LIFEBridge AI",
  manifest: "/manifest.json",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { url: "/icons/maskable-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: {
    telephone: true,
  },
};

export const viewport: Viewport = {
  themeColor: "#0b1220",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

// Allow a blocking (per-request) route so the middleware nonce can be applied
// to Next's inline bootstrap scripts; static prerendering cannot carry a nonce.
export const instant = false;

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Opt into per-request rendering so the middleware nonce can be applied to
  // Next's inline bootstrap scripts (a static page cannot carry a nonce).
  await connection();

  return (
    <html lang="en">
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>

        {/* Global utility bar. The page/app shell owns the primary navigation
            and content regions; this bar carries the brand and the one-call
            emergency action without duplicating the dashboard navigation. */}
        <header className="app-topbar">
          <div className="app-topbar__inner">
            <a className="app-topbar__brand" href="#main-content">
              <span className="app-topbar__mark" aria-hidden="true">
                LB
              </span>
              <span>
                <span className="app-topbar__title">LIFEBridge AI</span>
                <span className="app-topbar__tagline">From crisis to action</span>
              </span>
            </a>
            <nav aria-label="Emergency" className="app-topbar__nav">
              <a href="tel:112">Call 112</a>
            </nav>
          </div>
        </header>

        <main id="main-content">
          <section aria-label="LIFEBridge AI crisis command center">
            {children}
          </section>
        </main>

        <footer className="app-footer">
          <p>
            Decision-support prototype — not an emergency service. In immediate danger, call{" "}
            <a href="tel:112">112</a>. The AI is unverified field guidance.
          </p>
        </footer>

        {/* Single polite live region for asynchronous completion / status changes.
            Toast messages use their own transient status; this region is the
            stable page-level announcer and is never driven by a timer. */}
        <div id="lifebridge-status" role="status" aria-live="polite" aria-atomic="true" className="sr-only" />

        <PwaRegister />
        <PwaInstall />
      </body>
    </html>
  );
}