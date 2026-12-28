const indexPageURL = "./index.html";
const offlinePageURL = "./offline.html";
const offlineFontEnURL = "./offline_font_en.ttf";
const offlineFontArURL = "./offline_font_ar.ttf";

const CACHE_KEY = "MATHWARE-EMG-2";

const URLsToCache = [
    indexPageURL,
    offlinePageURL,
    offlineFontEnURL,
    offlineFontArURL,
];

this.addEventListener("install", (e) =>
    e.waitUntil(
        caches
            .open(CACHE_KEY)
            .then((cache) => cache.addAll(URLsToCache))
            .then(() => self.skipWaiting())
            .catch((error) =>
                console.error("Failed to cache resources:", error)
            )
    )
);

this.addEventListener("fetch", (e) => {
    const url = new URL(e.request.url);
    if (
        e.request.method != "GET" ||
        url.origin != self.location.origin ||
        url.pathname.startsWith("/api/")
    ) {
        return;
    }
    e.respondWith(
        fetch(e.request).catch(() =>
            caches
                .match(e.request)
                .then((cachedResponse) =>
                    cachedResponse
                        ? cachedResponse
                        : e.request.destination == "font"
                          ? e.request.url.includes("ar")
                              ? caches.match(offlineFontArURL)
                              : caches.match(offlineFontEnURL)
                          : caches.match(offlinePageURL)
                )
                .then((response) => response ?? Response.error())
        )
    );
});

this.addEventListener("activate", (e) =>
    e.waitUntil(
        caches
            .keys()
            .then((cacheKeys) =>
                Promise.all(
                    cacheKeys
                        .filter((cacheKey) => cacheKey != CACHE_KEY)
                        .map((cacheKey) => caches.delete(cacheKey))
                )
            )
            .then(() => self.clients.claim())
            .catch((error) =>
                console.error("Failed to clean up resources:", error)
            )
    )
);
