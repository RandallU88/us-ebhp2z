/* Urwin Search, Phase 1 */
(function () {
  "use strict";

  var CFG = window.URWIN_CONFIG || {};
  var ENGINES = window.URWIN_ENGINES || {};
  var DEFAULT_ENGINE = window.URWIN_DEFAULT_ENGINE || "google";
  var STORE_KEY = "urwin.engine";

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeUrl(u) {
    try { var x = new URL(u, location.href); return (x.protocol === "https:" || x.protocol === "http:") ? x.href : ""; }
    catch (e) { return ""; }
  }

  /* ---------------- Engine choice ---------------- */
  function getEngine() {
    try {
      var v = localStorage.getItem(STORE_KEY);
      if (v && ENGINES[v]) return v;
    } catch (e) {}
    return DEFAULT_ENGINE;
  }
  function setEngine(key) {
    if (!ENGINES[key]) return;
    try { localStorage.setItem(STORE_KEY, key); } catch (e) {}
    renderEngines();
  }
  function renderEngines() {
    var cur = getEngine();
    document.querySelectorAll(".engine").forEach(function (b) {
      var on = b.dataset.engine === cur;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    var input = $("q");
    if (input) input.placeholder = "Search with " + ENGINES[cur].name;
    var form = $("searchForm");
    if (form) form.action = ENGINES[cur].url.split("?")[0];
  }
  function engineUrl(key, q) {
    var e = ENGINES[key] || ENGINES[DEFAULT_ENGINE];
    return e.url.replace("{q}", encodeURIComponent(q));
  }

  /* ---------------- Hybrid search ----------------
   * Contract with the Phase 2 Urwin Search API:
   *   GET {URWIN_API_BASE}/search?q=<query>
   *   200 JSON: { "query": "...", "results": [ { "title": "...", "url": "...", "snippet": "...", "source": "..." } ], "total": 12 }
   * Rules: if URWIN_API_BASE is empty, the API errors, times out, or returns zero results,
   *        the search falls back to the selected outside engine.
   */
  function apiBase() { return String(CFG.URWIN_API_BASE || "").replace(/\/+$/, ""); }

  function queryLocalApi(q) {
    var base = apiBase();
    if (!base) return Promise.resolve(null);
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, CFG.URWIN_API_TIMEOUT_MS || 2500);
    return fetch(base + "/search?q=" + encodeURIComponent(q), {
      method: "GET",
      headers: { "Accept": "application/json" },
      signal: ctrl ? ctrl.signal : undefined,
      cache: "no-store"
    }).then(function (r) {
      if (!r.ok) throw new Error("API HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      var results = Array.isArray(data) ? data : (data && Array.isArray(data.results) ? data.results : []);
      results = results.filter(function (it) { return it && safeUrl(it.url); });
      return { results: results, total: data && typeof data.total === "number" ? data.total : results.length };
    }).catch(function () {
      return null; // unreachable or bad response: fall back
    }).then(function (v) { clearTimeout(timer); return v; });
  }

  function goExternal(q) {
    location.href = engineUrl(getEngine(), q);
  }

  function runSearch(q) {
    q = String(q || "").trim();
    if (!q) return;
    var btn = $("searchBtn"), status = $("searchStatus");
    if (!apiBase()) { goExternal(q); return; }
    if (btn) btn.disabled = true;
    if (status) status.textContent = "Checking Urwin Search...";
    queryLocalApi(q).then(function (res) {
      if (btn) btn.disabled = false;
      if (status) status.textContent = "";
      if (res && res.results.length) {
        showResults(q, res);
      } else {
        if (status) status.textContent = "No Urwin Search results yet. Opening " + ENGINES[getEngine()].name + "...";
        goExternal(q);
      }
    });
  }

  function showResults(q, res) {
    var page = CFG.URWIN_RESULTS_PAGE || "page";
    if (page !== "page") {
      location.href = page + (page.indexOf("?") >= 0 ? "&" : "?") + "q=" + encodeURIComponent(q);
      return;
    }
    var sec = $("results");
    $("resultsTitle").textContent = "Urwin Search results for \u201c" + q + "\u201d";
    $("resultsMeta").textContent = res.total + (res.total === 1 ? " result" : " results") + " from your own index";
    $("resultList").innerHTML = res.results.map(function (it) {
      var u = safeUrl(it.url);
      return "<li><a href=\"" + esc(u) + "\" rel=\"noopener\">" + esc(it.title || u) + "</a>" +
        "<div class=\"result-url\">" + esc(u) + "</div>" +
        (it.snippet ? "<p class=\"result-snip\">" + esc(it.snippet) + "</p>" : "") + "</li>";
    }).join("");
    $("fallbackRow").innerHTML = Object.keys(ENGINES).map(function (k) {
      return "<a class=\"pill\" href=\"" + esc(engineUrl(k, q)) + "\">Search " + esc(ENGINES[k].name) + " instead</a>";
    }).join("");
    sec.hidden = false;
    $("portalGrid").hidden = true;
    $("q").value = q;
    try { history.replaceState(null, "", "?q=" + encodeURIComponent(q)); } catch (e) {}
    window.scrollTo(0, 0);
  }

  function initSearch() {
    renderEngines();
    document.querySelectorAll(".engine").forEach(function (b) {
      b.addEventListener("click", function () { setEngine(b.dataset.engine); $("q").focus({ preventScroll: true }); });
    });
    $("engines").addEventListener("keydown", function (ev) {
      if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
      var keys = Array.prototype.map.call(document.querySelectorAll(".engine"), function (b) { return b.dataset.engine; });
      var i = keys.indexOf(getEngine());
      i = (i + (ev.key === "ArrowRight" ? 1 : keys.length - 1)) % keys.length;
      setEngine(keys[i]);
      document.querySelector('.engine[data-engine="' + keys[i] + '"]').focus();
    });
    $("searchForm").addEventListener("submit", function (ev) {
      ev.preventDefault();
      runSearch($("q").value);
    });
    $("backHome").addEventListener("click", function (ev) {
      ev.preventDefault();
      $("results").hidden = true;
      $("portalGrid").hidden = false;
      try { history.replaceState(null, "", location.pathname); } catch (e) {}
    });
    // If the page is opened with ?q= and a local API is configured, run that search.
    var params = new URLSearchParams(location.search);
    if (params.get("q") && apiBase()) runSearch(params.get("q"));
  }

  /* ---------------- Clock ---------------- */
  function initClock() {
    function tick() {
      var now = new Date();
      $("clock").textContent = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) +
        "  " + now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    }
    tick();
    setInterval(tick, 15000);
  }

  /* ---------------- Weather (Open-Meteo) ---------------- */
  var WX_SVG = {
    sun: "<circle cx=\"12\" cy=\"12\" r=\"4.5\" fill=\"#f5b32b\"/><g stroke=\"#f5b32b\" stroke-width=\"2\" stroke-linecap=\"round\"><path d=\"M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8\"/></g>",
    partly: "<circle cx=\"9\" cy=\"9\" r=\"3.8\" fill=\"#f5b32b\"/><g stroke=\"#f5b32b\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M9 1.8v1.8M1.8 9h1.8M3.9 3.9l1.3 1.3M14.1 3.9l-1.3 1.3M3.9 14.1l1.3-1.3\"/></g><path d=\"M8 19.5h9.5a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 8.4 13 3.3 3.3 0 0 0 8 19.5z\" fill=\"#b8c2d1\"/>",
    cloud: "<path d=\"M6.5 19h11a4 4 0 0 0 .5-8A6 6 0 0 0 6.4 9.6 4.7 4.7 0 0 0 6.5 19z\" fill=\"#9aa7ba\"/>",
    fog: "<path d=\"M6.5 15h11a4 4 0 0 0 .5-8A6 6 0 0 0 6.4 5.6 4.7 4.7 0 0 0 6.5 15z\" fill=\"#9aa7ba\"/><g stroke=\"#9aa7ba\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M4 18.5h16M6.5 21.5h11\"/></g>",
    rain: "<path d=\"M6.5 15h11a4 4 0 0 0 .5-8A6 6 0 0 0 6.4 5.6 4.7 4.7 0 0 0 6.5 15z\" fill=\"#9aa7ba\"/><g stroke=\"#3b82d6\" stroke-width=\"1.8\" stroke-linecap=\"round\"><path d=\"M8.5 17.5l-1 3M12.5 17.5l-1 3M16.5 17.5l-1 3\"/></g>",
    snow: "<path d=\"M6.5 15h11a4 4 0 0 0 .5-8A6 6 0 0 0 6.4 5.6 4.7 4.7 0 0 0 6.5 15z\" fill=\"#9aa7ba\"/><g fill=\"#5aa6e6\"><circle cx=\"8\" cy=\"19\" r=\"1.3\"/><circle cx=\"12\" cy=\"20.5\" r=\"1.3\"/><circle cx=\"16\" cy=\"19\" r=\"1.3\"/></g>",
    storm: "<path d=\"M6.5 14.5h11a4 4 0 0 0 .5-8A6 6 0 0 0 6.4 5.1 4.7 4.7 0 0 0 6.5 14.5z\" fill=\"#6b7789\"/><path d=\"M12.5 15l-3 4.5h2.6l-1 3.5 4-5.2h-2.6l1.2-2.8z\" fill=\"#f5b32b\"/>",
    thermo: "<path d=\"M10 13.5V5a2 2 0 0 1 4 0v8.5a4 4 0 1 1-4 0z\" fill=\"none\" stroke=\"#d9534f\" stroke-width=\"1.8\"/><circle cx=\"12\" cy=\"17\" r=\"2.2\" fill=\"#d9534f\"/>"
  };
  var WMO = {
    0: ["Clear", "sun"],
    1: ["Mostly clear", "partly"],
    2: ["Partly cloudy", "partly"],
    3: ["Overcast", "cloud"],
    45: ["Fog", "fog"],
    48: ["Freezing fog", "fog"],
    51: ["Light drizzle", "rain"],
    53: ["Drizzle", "rain"],
    55: ["Heavy drizzle", "rain"],
    56: ["Freezing drizzle", "rain"],
    57: ["Freezing drizzle", "rain"],
    61: ["Light rain", "rain"],
    63: ["Rain", "rain"],
    65: ["Heavy rain", "rain"],
    66: ["Freezing rain", "rain"],
    67: ["Freezing rain", "rain"],
    71: ["Light snow", "snow"],
    73: ["Snow", "snow"],
    75: ["Heavy snow", "snow"],
    77: ["Snow grains", "snow"],
    80: ["Light showers", "rain"],
    81: ["Showers", "rain"],
    82: ["Heavy showers", "rain"],
    85: ["Snow showers", "snow"],
    86: ["Heavy snow showers", "snow"],
    95: ["Thunderstorm", "storm"],
    96: ["Thunderstorm with hail", "storm"],
    99: ["Thunderstorm with hail", "storm"]
  };
  function wmo(code) { var w = WMO[code] || ['', 'thermo']; return [w[0], '<svg viewBox="0 0 24 24" aria-hidden="true">' + WX_SVG[w[1]] + '</svg>']; }

  function initWeather() {
    var W = window.URWIN_WEATHER || { lat: 40.7967, lon: -81.5215 };
    var url = "https://api.open-meteo.com/v1/forecast?latitude=" + W.lat + "&longitude=" + W.lon +
      "&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m" +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max" +
      "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=America%2FNew_York&forecast_days=4";
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 10000);
    fetch(url, { signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (d) {
      clearTimeout(timer);
      var c = d.current, dl = d.daily;
      if (!c || typeof c.temperature_2m !== "number" || !dl) throw new Error("bad data");
      var cond = wmo(c.weather_code);
      var html = '<div class="wx-now"><div class="wx-icon" aria-hidden="true">' + cond[1] + '</div><div>' +
        '<div class="wx-temp">' + Math.round(c.temperature_2m) + '\u00b0F</div>' +
        '<div class="wx-cond">' + esc(cond[0]) + '</div>' +
        '<div class="wx-meta"><span>Feels like ' + Math.round(c.apparent_temperature) + '\u00b0</span> \u00b7 <span>High ' + Math.round(dl.temperature_2m_max[0]) +
        '\u00b0</span> \u00b7 <span>Low ' + Math.round(dl.temperature_2m_min[0]) + '\u00b0</span> \u00b7 <span>Wind ' + Math.round(c.wind_speed_10m) + ' mph</span></div>' +
        '</div></div><div class="wx-days">';
      for (var i = 0; i < dl.time.length; i++) {
        var day = i === 0 ? "Today" : new Date(dl.time[i] + "T12:00:00").toLocaleDateString("en-US", { weekday: "short" });
        var wc = wmo(dl.weather_code[i]);
        var pp = dl.precipitation_probability_max ? dl.precipitation_probability_max[i] : null;
        html += '<div class="wx-day" title="' + esc(wc[0]) + '"><div class="d">' + day + '</div><span class="i" aria-hidden="true">' + wc[1] + '</span>' +
          '<div class="hl"><b>' + Math.round(dl.temperature_2m_max[i]) + '\u00b0</b> ' + Math.round(dl.temperature_2m_min[i]) + '\u00b0</div>' +
          (pp != null ? '<div class="hl">' + pp + '%</div>' : '') + '</div>';
      }
      html += "</div>";
      $("weatherBody").innerHTML = html;
      if (c.time) {
        var t = new Date(c.time);
        if (!isNaN(t)) $("weatherUpdated").textContent = "Updated " + t.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      }
    }).catch(function () {
      clearTimeout(timer);
      $("weatherBody").innerHTML = '<p class="empty">Weather is unavailable right now. <a href="https://forecast.weather.gov/MapClick.php?lat=' +
        W.lat + '&lon=' + W.lon + '" target="_blank" rel="noopener">See the National Weather Service forecast</a>.</p>';
    });
  }

  /* ---------------- News digest (news.json) ---------------- */
  function initNews() {
    fetch("news.json", { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    }).then(function (data) {
      // Accept either a plain array, or { "updated": "...", "source": "...", "items": [...] }
      var items = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : []);
      if (!Array.isArray(data) && data) {
        var meta = [];
        if (data.source) meta.push(data.source);
        if (data.updated) {
          var u = new Date(data.updated);
          meta.push(isNaN(u) ? data.updated : u.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }));
        }
        $("newsUpdated").textContent = meta.join(" \u00b7 ");
      }
      var real = items.filter(function (it) { return it && !it.placeholder && it.title && safeUrl(it.url); });
      if (!real.length) {
        var note = items.filter(function (it) { return it && it.placeholder && it.title; })[0];
        $("newsBody").innerHTML = '<p class="empty">' + esc(note ? note.title : "No digest items yet.") + "</p>";
        return;
      }
      $("newsBody").innerHTML = '<ul class="news-list">' + real.map(function (it) {
        var src = [it.source, it.time].filter(Boolean).map(esc).join(" \u00b7 ");
        return '<li class="news-item"><a href="' + esc(safeUrl(it.url)) + '" target="_blank" rel="noopener">' + esc(it.title) + "</a>" +
          (src ? '<div class="news-src">' + src + "</div>" : "") + "</li>";
      }).join("") + "</ul>";
    }).catch(function () {
      $("newsBody").innerHTML = '<p class="empty">The news digest could not be loaded right now.</p>';
    });
  }

  /* ---------------- Quick links ---------------- */
  var LINKS = [
    { name: "Gmail", url: "https://mail.google.com/", label: "M" },
    { name: "YouTube", url: "https://www.youtube.com/", label: "\u25b6" },
    { name: "Maps", url: "https://maps.apple.com/", label: "\u2316" },
    { name: "Amazon", url: "https://www.amazon.com/", label: "a" },
    { name: "Weather", url: "https://forecast.weather.gov/MapClick.php?lat=40.7967&lon=-81.5215", label: "\u26c5" },
    { name: "GitHub", url: "https://github.com/RandallU88", label: "GH" },
    { name: "X", url: "https://x.com/", label: "X" },
    { name: "Grok", url: "https://grok.com/", label: "G" },
    { name: "Pantry", url: "https://randallu88.github.io/pn-gs3d4a/", label: "P" },
    { name: "Arcade", url: "https://randallu88.github.io/zib-games/arcade/", label: "\u2605" }
  ];
  function initLinks() {
    $("tiles").innerHTML = LINKS.map(function (l) {
      return '<li><a class="tile" href="' + esc(l.url) + '"><span class="ic" aria-hidden="true">' + l.label + "</span><span>" + esc(l.name) + "</span></a></li>";
    }).join("");
  }

  document.addEventListener("DOMContentLoaded", function () {
    initSearch();
    initClock();
    initWeather();
    initNews();
    initLinks();
  });

  // Exposed for testing and for Phase 2 debugging.
  window.UrwinSearch = { runSearch: runSearch, queryLocalApi: queryLocalApi, engineUrl: engineUrl, getEngine: getEngine };
})();
