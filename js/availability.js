/* Availability screen (S5) — My Availability tab.
   State machine: VIEW (submitted, read-only) -> EDIT -> REVIEW -> DONE -> (Change availability) -> EDIT
*/
(function () {
  const S = window.Align.store;
  const U = window.Align.ui;

  let ev, me, dayIdx = 0, screenMode = null, pendingSlots = [];

  // Block size for entering availability (display/input only; storage is always 15-min base slots).
  const BLOCK_OPTIONS = [
    { mins: 15, label: "15 min" },
    { mins: 30, label: "30 min" },
    { mins: 60, label: "1 hour" },
    { mins: 120, label: "2 hours" },
  ];
  const BLOCK_PREF_KEY = "align-block-mins";
  let blockMins = 30;
  function loadBlockPref() {
    const saved = Number(localStorage.getItem(BLOCK_PREF_KEY));
    const fallback = BLOCK_OPTIONS.some((o) => o.mins === ev.incrementMins) ? ev.incrementMins : 30;
    blockMins = BLOCK_OPTIONS.some((o) => o.mins === saved) ? saved : fallback;
  }
  function blockLabel(m) { const o = BLOCK_OPTIONS.find((x) => x.mins === m); return o ? o.label : m + " min"; }

  /** Selection state of a displayed block: "on" (all covered), "partial", or "off". */
  function blockState(key, selected) {
    const keys = S.blockKeys(ev, key, blockMins);
    const n = keys.filter((k) => selected.has(k)).length;
    return n === 0 ? "off" : n === keys.length ? "on" : "partial";
  }

  function orgFirstName() {
    const u = S.user(ev.organizerId);
    return u ? u.name.split(" ")[0] : "the organizer";
  }

  // ---------- pieces ----------
  function infoCardHtml() {
    const isOrg = S.isOrganizer(ev, me);
    const rows = [];
    const orgs = S.organizers(ev);
    const others = orgs.filter((u) => u !== me).map((u) => `<span class="av-organizer">${U.esc(U.nameOf(u))}</span>`);
    const orgText = isOrg ? (others.length ? "You and " + others.join(", ") : "You're organizing") : others.join(", ");
    rows.push(`<dt>${orgs.length > 1 ? "Organizers" : "Organizer"}</dt><dd>${orgText}</dd>`);
    rows.push(`<dt>Repeating</dt><dd>${U.esc(ev.repeating)}</dd>`);
    if (ev.location) rows.push(`<dt>Location</dt><dd>${U.esc(ev.location)}</dd>`);
    if (ev.virtualLink) rows.push(`<dt>Virtual link</dt><dd class="av-link-trunc">${U.esc(ev.virtualLink)}</dd>`);
    return `<div class="card av-info-card">
      <dl class="kv av-info-kv">${rows.join("")}</dl>
      ${isOrg ? `<button type="button" class="icon-btn" id="av-share" aria-label="Share event link">${U.icons.share}</button>` : ""}
    </div>`;
  }

  function bannersHtml() {
    const inv = S.invitee(ev, me);
    const r = S.response(ev, me);
    const out = [];
    if (inv && inv.required) out.push(`<div class="banner banner-info av-banner-compact">${U.icons.info}<p>You're a required attendee</p></div>`);
    if (!r.submitted && S.remindersFor(ev, me).length) out.push(`<div class="banner banner-warn">${U.icons.alert}<p>Reminder from ${U.esc(orgFirstName())}: you haven't added your availability yet.</p></div>`);
    if (ev.confirmed) out.push(`<div class="banner banner-success">${U.icons.check}<p>Meeting set: ${U.esc(S.fmtRange(ev.confirmed.start, ev.confirmed.durationMins))}</p></div>`);
    return out.join("");
  }

  function dayBlocksHtml(slotKeys) {
    const ranges = S.toRanges(slotKeys, S.BASE_MINS);
    const byDay = {};
    ranges.forEach((rg) => { (byDay[rg.date] = byDay[rg.date] || []).push(rg); });
    const days = Object.keys(byDay).sort();
    if (!days.length) return `<p class="av-empty">No availability added.</p>`;
    return days.map((d) => `
      <div class="av-day-block">
        <div class="section-title">${U.esc(S.fmtDate(d, { long: true }))}</div>
        <ul class="list">${byDay[d].map((rg) => `<li>${U.esc(S.fmtTime(rg.startMins))} – ${U.esc(S.fmtTime(rg.endMins))}</li>`).join("")}</ul>
      </div>`).join("");
  }

  function hoursText(n) {
    const mins = n * S.BASE_MINS, h = Math.floor(mins / 60), m = mins % 60;
    return (h ? h + (h === 1 ? " hour" : " hours") : "") + (h && m ? " " : "") + (m ? m + " min" : "") || "0 hours";
  }

  function footerHtml() {
    const isOrg = S.isOrganizer(ev, me);
    return `<div class="av-danger">${isOrg
      ? `<button type="button" class="btn btn-danger btn-block" id="av-delete">${U.icons.trash}<span>Delete event</span></button>`
      : `<button type="button" class="btn btn-danger btn-block" id="av-remove-me">${U.icons.trash}<span>Remove from my events</span></button>`}</div>`;
  }

  // ---------- modes ----------
  function viewHtml() {
    const r = S.response(ev, me);
    return `
      <div class="card">
        <div class="av-view-head"><span class="status status-ok">${U.icons.check} Submitted</span></div>
        ${dayBlocksHtml(r.slots)}
        <button type="button" class="btn btn-secondary btn-block" id="av-change">Change availability</button>
      </div>`;
  }

  function editHtml() {
    const date = ev.dates[dayIdx];
    const slots = S.daySlots(ev, date, blockMins);
    const selected = new Set(pendingSlots);
    const chips = ev.dates.map((d, i) => {
      const dow = S.fmtDate(d).split(" ")[0];
      const dayNum = new Date(d + "T12:00:00").getDate();
      const edited = S.daySlots(ev, d, S.BASE_MINS).some((k) => selected.has(k));
      return `<button type="button" class="av-chip" data-day="${i}" data-edited="${edited}" aria-pressed="${i === dayIdx}">
        <span class="av-chip-day">${U.esc(dow)} ${dayNum}</span>
      </button>`;
    }).join("");
    const rows = slots.map((k) => {
      const p = S.parseKey(k);
      const st = blockState(k, selected);
      const endMins = Math.min(p.mins + blockMins, ev.dayEndH * 60);
      return `<div class="av-row">
        <span class="av-time">${U.esc(S.fmtTime(p.mins))}</span>
        <button type="button" class="slot" data-key="${k}" aria-pressed="${st === "on" ? "true" : st === "partial" ? "mixed" : "false"}"
          aria-label="${U.esc(S.fmtTime(p.mins) + " to " + S.fmtTime(endMins))}">${slotInner(st)}</button>
      </div>`;
    }).join("");
    const total = pendingSlots.length;
    const blockSelect = `<label class="av-block-size" for="av-block-size">
        <span class="sr-only">Time block size</span>
        <select class="select" id="av-block-size">${BLOCK_OPTIONS.map((o) =>
          `<option value="${o.mins}" ${o.mins === blockMins ? "selected" : ""}>${U.esc(o.label)} blocks</option>`).join("")}</select>
      </label>`;
    return `
      <h2>When are you free?</h2>
      <div class="av-pager">
        <button type="button" class="icon-btn" id="av-prev" aria-label="Previous day" ${dayIdx === 0 ? "disabled" : ""}>${U.icons.chevL}</button>
        <span class="av-pager-label">${U.esc(S.fmtDate(date, { long: true }))}</span>
        <button type="button" class="icon-btn" id="av-next" aria-label="Next day" ${dayIdx === ev.dates.length - 1 ? "disabled" : ""}>${U.icons.chevR}</button>
      </div>
      <div class="seg av-chiprow" role="group" aria-label="Days">${chips}</div>
      <div class="av-edit-actions">
        <button type="button" class="btn btn-secondary btn-sm" id="av-import">${U.icons.calendar}<span>Import calendar</span></button>
        <button type="button" class="btn btn-ghost btn-sm" id="av-clear-day">Clear day</button>
        ${blockSelect}
      </div>
      <div class="av-grid" id="av-grid">${rows}</div>
      <div class="av-stickybar">
        <div class="av-counter-wrap">
          <span class="av-counter num" id="av-counter" aria-live="polite">${counterText(total)}</span>
          <span class="av-helper">Tap or drag to mark when you're free</span>
        </div>
        <button type="button" class="btn btn-primary" id="av-review" ${total === 0 ? "disabled" : ""}>Review times</button>
      </div>`;
  }

  function reviewHtml() {
    const total = pendingSlots.length;
    return `
      <h2>Review your availability</h2>
      <div class="card av-review-card">${dayBlocksHtml(pendingSlots)}<p class="av-review-total">${hoursText(total)} in total</p></div>
      <div class="av-review-actions">
        <button type="button" class="btn btn-secondary" id="av-edit-times">Edit times</button>
        <button type="button" class="btn btn-primary" id="av-submit">Submit availability</button>
      </div>`;
  }

  function doneHtml() {
    const r = S.response(ev, me);
    const msg = r.updatedAfterSubmit ? "Your updated availability was shared" : `Availability shared with ${U.esc(orgFirstName())}`;
    return `
      <div class="card av-confirmed">
        <span class="status status-ok">${U.icons.check} ${msg}</span>
        ${dayBlocksHtml(r.slots)}
        <div class="av-review-actions">
          <button type="button" class="btn btn-primary" id="av-results">See group results</button>
          <button type="button" class="btn btn-secondary" id="av-change-done">Change availability</button>
        </div>
      </div>`;
  }

  function slotInner(st) { return st === "on" ? "<span>Available</span>" : st === "partial" ? "<span>Partly free</span>" : ""; }
  function counterText(n) { return n ? hoursText(n) + " selected" : "No times selected"; }

  // ---------- slot mutation ----------
  /** Turn a whole displayed block (all of its 15-min base slots) on or off. */
  function setSlot(key, on) {
    const keys = S.blockKeys(ev, key, blockMins);
    const set = new Set(pendingSlots);
    keys.forEach((k) => (on ? set.add(k) : set.delete(k)));
    S.setSlots(ev, me, Array.from(set));
    pendingSlots = S.response(ev, me).slots.slice();
    const selected = new Set(pendingSlots);
    const btn = document.querySelector(`.slot[data-key="${key}"]`);
    if (btn) {
      const st = blockState(key, selected);
      btn.setAttribute("aria-pressed", st === "on" ? "true" : st === "partial" ? "mixed" : "false");
      btn.innerHTML = slotInner(st);
    }
    const chip = document.querySelector(`.av-chip[data-day="${dayIdx}"]`);
    if (chip) chip.dataset.edited = String(S.daySlots(ev, ev.dates[dayIdx], S.BASE_MINS).some((k) => selected.has(k)));
    const counter = document.getElementById("av-counter");
    if (counter) counter.textContent = counterText(pendingSlots.length);
    const reviewBtn = document.getElementById("av-review");
    if (reviewBtn) { reviewBtn.disabled = pendingSlots.length === 0; }
  }

  // ---------- render / bind ----------
  function render() {
    const screen = document.getElementById("screen");
    let body;
    if (screenMode === "VIEW") body = viewHtml();
    else if (screenMode === "EDIT") body = editHtml();
    else if (screenMode === "REVIEW") body = reviewHtml();
    else body = doneHtml();
    // Edit mode: page is locked to the viewport and only the time grid scrolls.
    screen.classList.toggle("av-fixed", screenMode === "EDIT");
    document.getElementById("app").classList.toggle("av-locked", screenMode === "EDIT");
    if (render.lastMode && render.lastMode !== screenMode) { screen.scrollTop = 0; window.scrollTo(0, 0); }
    render.lastMode = screenMode;
    screen.innerHTML = `<div class="av-stack">${infoCardHtml()}${bannersHtml()}${body}${footerHtml()}</div>`;
    bind();
  }

  function bind() {
    const $ = (id) => document.getElementById(id);
    if ($("av-share")) $("av-share").addEventListener("click", openShareSheet);
    if ($("av-change")) $("av-change").addEventListener("click", () => { screenMode = "EDIT"; render(); });
    document.querySelectorAll(".av-chip").forEach((c) => c.addEventListener("click", () => { dayIdx = Number(c.dataset.day); render(); }));
    if ($("av-block-size")) $("av-block-size").addEventListener("change", (e) => {
      blockMins = Number(e.target.value);
      localStorage.setItem(BLOCK_PREF_KEY, String(blockMins));
      render();
    });
    if ($("av-prev")) $("av-prev").addEventListener("click", () => { if (dayIdx > 0) { dayIdx--; render(); } });
    if ($("av-next")) $("av-next").addEventListener("click", () => { if (dayIdx < ev.dates.length - 1) { dayIdx++; render(); } });
    if ($("av-import")) $("av-import").addEventListener("click", onImport);
    if ($("av-clear-day")) $("av-clear-day").addEventListener("click", onClearDay);
    if ($("av-review")) $("av-review").addEventListener("click", () => { screenMode = "REVIEW"; render(); });
    if ($("av-edit-times")) $("av-edit-times").addEventListener("click", () => { screenMode = "EDIT"; render(); });
    if ($("av-submit")) $("av-submit").addEventListener("click", () => { S.submit(ev, me); screenMode = "DONE"; render(); });
    if ($("av-results")) $("av-results").addEventListener("click", () => U.go("results.html?id=" + ev.id));
    if ($("av-change-done")) $("av-change-done").addEventListener("click", () => { screenMode = "EDIT"; render(); });
    if ($("av-delete")) $("av-delete").addEventListener("click", onDelete);
    if ($("av-remove-me")) $("av-remove-me").addEventListener("click", onRemoveMe);
    bindGridDrag();
  }

  /* Tap/click/keyboard toggles a block (click event). Secondary gesture: mouse press-and-drag,
     or touch long-press (250ms, no movement) then drag, paints blocks. Normal touch scrolling
     is preserved because we only block scrolling once a long-press has started painting. */
  function isOn(key) { return blockState(key, new Set(pendingSlots)) === "on"; }

  function bindGridDrag() {
    const grid = document.getElementById("av-grid");
    if (!grid) return;
    let dragging = false, paintValue = false, holdTimer = null, suppressClick = false, startX = 0, startY = 0;
    function slotAtPoint(x, y) { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest(".slot") : null; }
    function paintAt(x, y) {
      const el = slotAtPoint(x, y);
      if (el && grid.contains(el) && isOn(el.dataset.key) !== paintValue) setSlot(el.dataset.key, paintValue);
    }
    function onMove(e) {
      if (dragging) { paintAt(e.clientX, e.clientY); return; }
      if (holdTimer && Math.hypot(e.clientX - startX, e.clientY - startY) > 8) { clearTimeout(holdTimer); holdTimer = null; }
    }
    function blockScroll(e) { if (dragging) e.preventDefault(); }
    function end() {
      clearTimeout(holdTimer); holdTimer = null;
      if (dragging) { dragging = false; grid.classList.remove("is-painting"); }
      document.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerup", end);
      document.removeEventListener("pointercancel", end);
      document.removeEventListener("touchmove", blockScroll);
    }
    grid.addEventListener("pointerdown", (e) => {
      const el = e.target.closest(".slot");
      if (!el || e.button > 0) return;
      const k = el.dataset.key;
      paintValue = !isOn(k);
      startX = e.clientX; startY = e.clientY; suppressClick = false;
      document.addEventListener("pointermove", onMove);
      document.addEventListener("pointerup", end);
      document.addEventListener("pointercancel", end);
      if (e.pointerType === "mouse") {
        e.preventDefault(); // avoid text selection while dragging
        dragging = true; suppressClick = true; grid.classList.add("is-painting");
        setSlot(k, paintValue);
      } else {
        document.addEventListener("touchmove", blockScroll, { passive: false });
        holdTimer = setTimeout(() => {
          holdTimer = null; dragging = true; suppressClick = true; grid.classList.add("is-painting");
          setSlot(k, paintValue);
          if (navigator.vibrate) navigator.vibrate(10);
        }, 250);
      }
    });
    grid.addEventListener("click", (e) => {
      const el = e.target.closest(".slot");
      if (!el) return;
      if (suppressClick) { suppressClick = false; return; }
      setSlot(el.dataset.key, !isOn(el.dataset.key));
    });
    grid.addEventListener("contextmenu", (e) => { if (e.target.closest(".slot")) e.preventDefault(); });
  }

  function onImport() {
    U.confirmDialog({
      title: "Import from calendar",
      body: "This adds sample free hours as available times for this event. Review and adjust before submitting.",
      confirmLabel: "Import",
    }).then((ok) => {
      if (!ok) return;
      const sample = S.load().calendarSamples[me] || [];
      const before = pendingSlots.length;
      pendingSlots = Array.from(new Set([...pendingSlots, ...sample]));
      const added = pendingSlots.length - before;
      S.setSlots(ev, me, pendingSlots);
      pendingSlots = S.response(ev, me).slots.slice();
      render();
<<<<<<< HEAD
      U.toast(`Added ${hoursText(added)} of free time from your calendar — review before submitting`);
=======
      U.toast(`Added ${added} free times from your calendar. Review before submitting`);
>>>>>>> d3c73bc2a579dc79ac10b1853d47d9a5d42471d0
    });
  }

  function onClearDay() {
    const date = ev.dates[dayIdx];
    const daySet = new Set(S.daySlots(ev, date, S.BASE_MINS));
    pendingSlots = pendingSlots.filter((k) => !daySet.has(k));
    S.setSlots(ev, me, pendingSlots);
    pendingSlots = S.response(ev, me).slots.slice();
    render();
  }

  /** Organizers can share a participant link (add availability) or a co-organizer link (full control). */
  const SHARE_ROLES = {
    participant: {
      label: "Participant",
      desc: "Can add their availability and see group results.",
      link: () => ev.shareLink,
    },
    organizer: {
      label: "Co-organizer",
      desc: "Can also track responses, send reminders, confirm the time and delete the event. Only share with people you trust.",
      link: () => S.organizerLink(ev),
    },
  };
  function openShareSheet() {
    let role = "participant";
    const options = Object.entries(SHARE_ROLES).map(([id, r]) => `
      <label class="av-share-option">
        <input type="radio" name="av-share-role" value="${id}" ${id === role ? "checked" : ""}>
        <span><strong>${U.esc(r.label)}</strong><span class="av-share-desc">${U.esc(r.desc)}</span></span>
      </label>`).join("");
    U.openSheet({
      title: "Share event",
      html: `<fieldset class="av-share-roles"><legend>People who open this link join as</legend>${options}</fieldset>
             <div class="av-share-row"><span class="av-share-link" id="av-share-link">${U.esc(SHARE_ROLES[role].link())}</span></div>
             <button type="button" class="btn btn-primary btn-block" id="av-copy">Copy participant link</button>`,
      onMount(sheet) {
        const linkEl = sheet.querySelector("#av-share-link");
        const copyBtn = sheet.querySelector("#av-copy");
        sheet.querySelectorAll('input[name="av-share-role"]').forEach((inp) => inp.addEventListener("change", () => {
          role = inp.value;
          linkEl.textContent = SHARE_ROLES[role].link();
          copyBtn.textContent = "Copy " + SHARE_ROLES[role].label.toLowerCase() + " link";
        }));
        copyBtn.addEventListener("click", () => {
          const link = SHARE_ROLES[role].link();
          if (navigator.clipboard) navigator.clipboard.writeText(link);
          U.toast(SHARE_ROLES[role].label + " link copied");
        });
      },
    });
  }

  function onDelete() {
    U.confirmDialog({
      danger: true, title: "Delete " + ev.title + "?",
      body: "This removes the event for everyone. This can\u2019t be undone.", confirmLabel: "Delete",
    }).then((ok) => {
      if (!ok) return;
      S.deleteEvent(ev);
      U.flash("Event deleted");
      U.go("events.html");
    });
  }

  function onRemoveMe() {
    U.confirmDialog({
      danger: true, title: "Remove " + ev.title + "?",
      body: "You'll stop seeing this event in My Events.", confirmLabel: "Remove",
    }).then((ok) => {
      if (!ok) return;
      S.removeEventForMe(ev);
      U.flash("Removed from your events");
      U.go("events.html");
    });
  }

  // ---------- init ----------
  const user = U.requireUser();
  me = user.id;
  ev = U.requireEvent();
  loadBlockPref();
  U.renderShell({ title: ev.title, back: { href: "events.html", label: "My Events" }, tabs: "event", event: ev, activeTab: "availability" });
  const r0 = S.response(ev, me);
  screenMode = r0.submitted ? "VIEW" : "EDIT";
  pendingSlots = r0.slots.slice();
  render();
})();
