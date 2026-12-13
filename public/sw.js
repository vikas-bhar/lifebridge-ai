"use strict";

// LIFEBridge AI service worker — dependency-free offline app shell.
//
// Strategy:
//   * install: versioned precache of the manifest, app icons, and the root
//     shell; allSettled so a single missing asset cannot block activation.
//   * activate: delete every older cache, then claim open clients.
//   * navigation: network-first with the cached shell as the offline fallback.
//   * same-origin static assets: cache-first with a background revalidation.
//   * Gemini API and every /api/* request: network-only, never cached.
const CACHE = "lifebridge-v2";
const APP_SHELL = "./";

// Relative URLs resolve against the service-worker scope, so this works when
// the app is served from a subpath. Every entry exists in public/.
const PRECACHE = [
  APP_SHELL,
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.allSettled(
        PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" }))),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

async function networkFirst(request) {
  try {
    const response = await fetch(request);
    if (response && response.ok) {
      const cache = await caches.open(CACHE);
      await cache.put(APP_SHELL, response.clone());
    }
    return response;
  } catch {
    const cachedShell = await caches.match(APP_SHELL);
    return (await cachedShell) || (await caches.match(request)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if (cached) {
    // Revalidate in the background so the next visit gets a fresh asset.
    fetch(request)
      .then(async (response) => {
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          return cache.put(request, response.clone());
        }
        return undefined;
      })
      .catch(() => undefined);
    return cached;
  }

  const response = await fetch(request);
  if (response && response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Gemini API: network-only, never cached. Any other cross-origin request is
  // also left to the browser (no third-party caching).
  if (url.hostname === "generativelanguage.googleapis.com") return;
  if (url.origin !== self.location.origin) return;

  // Never cache API traffic, including /api/analyze. Analysis must always hit
  // the live model/directory; the route itself also falls back offline.
  if (url.pathname.includes("api")) return;

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request));
    return;
  }

  event.respondWith(cacheFirst(request));
});