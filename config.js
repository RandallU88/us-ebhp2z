/*
 * Urwin Search configuration. This is the only file Phase 2 needs to change.
 *
 * URWIN_API_BASE: base URL of the local Urwin Search API (Phase 2, on the Mac Mini).
 *   Example: "http://127.0.0.1:7700/urwin"  -> the page calls GET {base}/search?q=...
 *   Leave it empty ("") and every search goes straight to the selected outside engine.
 *
 * URWIN_API_TIMEOUT_MS: how long to wait for the local API before falling back.
 *
 * URWIN_RESULTS_PAGE: where the local API's results are shown.
 *   "page" (default): results render on this page at results.html-style view (?q=...).
 *   Or a full URL of a separate results page served by the local API.
 */
window.URWIN_CONFIG = {
  URWIN_API_BASE: "",
  URWIN_API_TIMEOUT_MS: 2500,
  URWIN_RESULTS_PAGE: "page"
};

/* Outside search engines. {q} is replaced with the encoded query. */
window.URWIN_ENGINES = {
  google:     { name: "Google",     url: "https://www.google.com/search?q={q}" },
  duckduckgo: { name: "DuckDuckGo", url: "https://duckduckgo.com/?q={q}" },
  brave:      { name: "Brave",      url: "https://search.brave.com/search?q={q}" },
  grok:       { name: "Grok",       url: "https://grok.com/?q={q}" }
};
window.URWIN_DEFAULT_ENGINE = "google";

/* Weather location: Massillon, Ohio */
window.URWIN_WEATHER = { name: "Massillon, Ohio", lat: 40.7967, lon: -81.5215 };
