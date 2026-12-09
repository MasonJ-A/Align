/* Align prototype — shared UI helpers. Exposes window.Align.ui.
   Page contract:
     <body data-page="events">
       <div class="app" id="app">
         <!-- ui.renderShell() injects .app-header + .page-bar before #screen, and .tabbar after it -->
         <main class="screen" id="screen"> ... </main>
       </div>
       <script src="js/store.js"></script><script src="js/ui.js"></script><script src="js/<page>.js"></script>
*/
(function () {
  const S = () => window.Align.store;

  // ---------- icons (inline SVG, stroke = currentColor) ----------
  const p = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const icons = {
    gear: p('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    back: p('<path d="M15 18l-6-6 6-6"/>'),
    chevL: p('<path d="M15 18l-6-6 6-6"/>'),
    chevR: p('<path d="M9 18l6-6-6-6"/>'),
    plus: p('<path d="M12 5v14M5 12h14"/>'),
    link: p('<path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>'),
    check: p('<path d="M20 6L9 17l-5-5"/>'),
    x: p('<path d="M18 6L6 18M6 6l12 12"/>'),
    bell: p('<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>'),
    eye: p('<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>'),
    share: p('<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M16 6l-4-4-4 4M12 2v13"/>'),
    calendar: p('<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>'),
    grid: p('<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>'),
    users: p('<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>'),
    alert: p('<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>'),
    info: p('<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'),
    trash: p('<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>'),
    edit: p('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
    video: p('<path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/>'),
    pin: p('<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'),
    repeat: p('<path d="M17 1l4 4-4 4"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>'),
    clock: p('<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>'),
    mail: p('<path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M22 6l-10 7L2 6"/>'),
    phone: p('<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M12 18h.01"/>'),
  };

  // ---------- basics ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  function param(name) { return new URLSearchParams(location.search).get(name); }
  function esc(str) { return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function go(url) { location.href = url; }
  function appRoot() { return document.getElementById("app") || document.body; }

  /** Redirect to sign-in if no user. Returns the current user. */
  function requireUser() {
    const u = S().currentUser();
    if (!u) { go("index.html"); throw new Error("redirecting to sign-in"); }
    return u;
  }
  /** Load ?id= event or bounce to My Events. */
  function requireEvent() {
    const ev = S().event(param("id"));
    if (!ev) { go("events.html"); throw new Error("event not found"); }
    return ev;
  }

  // ---------- shell ----------
  /**
   * renderShell({ title, back: {href, label} | null, tabs: "event" | null, event, activeTab })
   * activeTab: "availability" | "results" | "tracker"
   */
  function renderShell(opts = {}) {
    const app = appRoot();
    const screen = document.getElementById("screen");
    const header = document.createElement("header");
    header.className = "app-header";
    header.innerHTML = `
      <span></span>
      <a class="wordmark" href="${S().currentUser() ? "events.html" : "index.html"}" aria-label="Align home">ALIGN</a>
      ${opts.hideSettings ? "<span></span>" : `<a class="icon-btn" href="settings.html" aria-label="Account settings">${icons.gear}</a>`}`;
    const bar = document.createElement("div");
    bar.className = "page-bar" + (opts.back ? " has-back" : "");
    bar.innerHTML = `
      ${opts.back ? `<a class="back" href="${esc(opts.back.href)}">${icons.back}<span>${esc(opts.back.label || "Back")}</span></a>` : "<span></span>"}
      <h1>${esc(opts.title || "")}</h1><span></span>`;
    app.insertBefore(header, screen);
    app.insertBefore(bar, screen);

    if (opts.tabs === "event" && opts.event) {
      const ev = opts.event, org = S().isOrganizer(ev);
      const tabs = [
        { id: "availability", href: `availability.html?id=${ev.id}`, label: "My Availability", icon: icons.calendar },
        { id: "results", href: `results.html?id=${ev.id}`, label: org ? "Schedule Results" : "Results", icon: icons.grid },
      ];
      if (org) tabs.push({ id: "tracker", href: `tracker.html?id=${ev.id}`, label: "Response Tracker", icon: icons.users });
      const nav = document.createElement("nav");
      nav.className = "tabbar"; nav.setAttribute("aria-label", "Event sections");
      nav.innerHTML = tabs.map((t) => `<a href="${t.href}" ${t.id === opts.activeTab ? 'aria-current="page"' : ""}>${t.icon}<span>${t.label}</span></a>`).join("");
      app.appendChild(nav);
    } else {
      screen.classList.add("no-tabs");
    }
    renderProtoControls();
  }

  // ---------- toast ----------
  let toastRegion;
  function toast(msg, ms = 2600) {
    if (!toastRegion) {
      toastRegion = document.createElement("div");
      toastRegion.className = "toast-region"; toastRegion.setAttribute("role", "status"); toastRegion.setAttribute("aria-live", "polite");
      appRoot().appendChild(toastRegion);
    }
    const t = document.createElement("div");
    t.className = "toast"; t.innerHTML = `${icons.check}<span>${esc(msg)}</span>`;
    t.querySelector("svg").style.cssText = "width:16px;height:16px";
    toastRegion.appendChild(t);
    setTimeout(() => t.remove(), ms);
  }
  /** Show a toast on the NEXT page (after navigation). */
  function flash(msg) { sessionStorage.setItem("align-flash", msg); }
  function consumeFlash() { const m = sessionStorage.getItem("align-flash"); if (m) { sessionStorage.removeItem("align-flash"); setTimeout(() => toast(m), 150); } }

  // ---------- confirm dialog ----------
  /**
   * confirmDialog({ title, body, confirmLabel, cancelLabel, danger }) -> Promise<boolean>
   * body may contain HTML (caller escapes user data).
   */
  function confirmDialog({ title, body = "", confirmLabel = "Confirm", cancelLabel = "Cancel", danger = false }) {
    return new Promise((resolve) => {
      const d = document.createElement("dialog");
      d.className = "modal";
      d.innerHTML = `
        <form method="dialog">
          <div class="modal-head"><h2>${esc(title)}</h2></div>
          <div class="modal-body">${body}</div>
          <div class="modal-actions">
            <button class="btn btn-ghost" value="cancel">${esc(cancelLabel)}</button>
            <button class="btn ${danger ? "btn-danger solid" : "btn-primary"}" value="ok" autofocus>${esc(confirmLabel)}</button>
          </div>
        </form>`;
      document.body.appendChild(d);
      // Resolve from the button click directly; don't depend on the async "close" event,
      // which some browsers delay or drop for background tabs.
      let done = false;
      const finish = (ok) => { if (done) return; done = true; if (d.open) d.close(); d.remove(); resolve(ok); };
      d.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); finish(!!(e.submitter && e.submitter.value === "ok")); });
      d.addEventListener("cancel", (e) => { e.preventDefault(); finish(false); });
      d.addEventListener("click", (e) => { if (e.target === d) finish(false); }); // backdrop click
      d.addEventListener("close", () => finish(d.returnValue === "ok"));
      d.showModal();
    });
  }

  // ---------- bottom sheet ----------
  /** openSheet({ title, html, onMount(sheetEl, close) }) -> close() */
  function openSheet({ title, html, onMount }) {
    const app = appRoot();
    const backdrop = document.createElement("div"); backdrop.className = "sheet-backdrop";
    const sheet = document.createElement("section");
    sheet.className = "sheet"; sheet.setAttribute("role", "dialog"); sheet.setAttribute("aria-modal", "true"); sheet.setAttribute("aria-label", title);
    sheet.innerHTML = `<div class="sheet-head"><h2>${esc(title)}</h2><button class="icon-btn" data-close aria-label="Close">${icons.x}</button></div><div class="sheet-body">${html}</div>`;
    const prevFocus = document.activeElement;
    function close() { backdrop.remove(); sheet.remove(); document.removeEventListener("keydown", onKey); prevFocus && prevFocus.focus && prevFocus.focus(); }
    function onKey(e) { if (e.key === "Escape") close(); }
    backdrop.addEventListener("click", close);
    sheet.querySelector("[data-close]").addEventListener("click", close);
    document.addEventListener("keydown", onKey);
    app.appendChild(backdrop); app.appendChild(sheet);
    sheet.querySelector("[data-close]").focus();
    if (onMount) onMount(sheet, close);
    return close;
  }

  // ---------- small renderers ----------
  function avatar(uid) { const u = S().user(uid); return `<span class="avatar" aria-hidden="true">${esc(u ? u.initials : "?")}</span>`; }
  function nameOf(uid) { const u = S().user(uid); return u ? u.name : uid; }
  function requiredTag(required) { return required ? `<span class="tag tag-required">Required</span>` : `<span class="tag tag-optional">Optional</span>`; }

  // ---------- prototype controls (desktop only, outside the phone frame) ----------
  function renderProtoControls() {
    if (document.getElementById("proto-controls")) return;
    const box = document.createElement("aside");
    box.id = "proto-controls";
    const me = S().currentUser();
    box.innerHTML = `
      <strong>Prototype controls</strong>
      <label>View as
        <select id="pc-user">
          ${Object.values(S().load().users).map((u) => `<option value="${u.id}" ${me && me.id === u.id ? "selected" : ""}>${esc(u.name)}${u.id === "alex" ? " (organizer)" : ""}</option>`).join("")}
        </select>
      </label>
      <button type="button" id="pc-reset">Reset demo data</button>`;
    document.body.appendChild(box);
    box.querySelector("#pc-user").addEventListener("change", (e) => { S().setCurrentUser(e.target.value); location.reload(); });
    box.querySelector("#pc-reset").addEventListener("click", () => { S().reset(); location.reload(); });
  }

  window.Align = window.Align || {};
  window.Align.ui = {
    icons, $, $$, param, esc, go, requireUser, requireEvent,
    renderShell, toast, flash, consumeFlash, confirmDialog, openSheet,
    avatar, nameOf, requiredTag,
  };
  document.addEventListener("DOMContentLoaded", () => { if (window.Align.ui) consumeFlash(); });
})();
