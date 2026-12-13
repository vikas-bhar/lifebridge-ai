"use client";
import { useEffect } from "react";

// Registers the service worker in production builds only (avoids stale-cache
// confusion in `next dev`). Registration failure is non-fatal.
export default function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* offline/caching is an enhancement; the app works online regardless */
      });
    };

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
  }, []);

  return null;
}
