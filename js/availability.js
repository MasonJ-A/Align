/* Availability screen (S5) — My Availability tab.
   State machine: VIEW (submitted, read-only) -> EDIT -> REVIEW -> DONE -> (Change availability) -> EDIT
*/
(function () {
  const S = window.Align.store;
  const U = window.Align.ui;

  let ev, me, dayIdx = 0, screenMode = null, pendingSlots = [];

  function orgFirstName() {
    const u = S.user(ev.organizerId);
    return u ? u.name.split(" ")[0] : "the organizer";
  }

  // ---------- pieces ----------
  function infoCardHtml() {
    const isOrg = S.isOrganizer(ev, me);
    const rows = [];
    rows.push(`<dt>Organizer</dt><dd>${isOrg ? "You're organizing" : `<span class="av-organizer">${U.esc(U.nameOf(ev.organizerId))}</span>`}</dd>`);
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
    if (inv && inv.required) out.push(`<div class="banner banner-info">${U.icons.info}<p>You're a required attendee for this meeting.</p></div>`);
    if (!r.submitted && S.remindersFor(ev, me).length) out.push(`<div class="banner banner-warn">${U.icons.alert}<p>Reminder from ${U.esc(orgFirstName())}: you haven't added your availability yet.</p></div>`);
    if (ev.confirmed) out.push(`<div class="banner banner-success">${U.icons.check}<p>Meeting set: ${U.esc(S.fmtRange(ev.confirmed.start, ev.confirmed.durationMins))}</p></div>`);
    return out.join("");
  }

  function dayBlocksHtml(slotKeys) {
    const ranges = S.toRanges(slotKeys, ev.incrementMins);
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
    const mins = n * ev.incrementMins, h = Math.floor(mins / 60), m = mins % 60;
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
    const slots = S.daySlots(ev, date);
    const selected = new Set(pendingSlots);
    const chips = ev.dates.map((d, i) => {
      const dow = S.fmtDate(d).split(" ")[0];
      const dayNum = new Date(d + "T12:00:00").getDate();
      const cnt = S.daySlots(ev, d).filter((k) => selected.has(k)).length;
      return `<button type="button" class="av-chip" data-day="${i}" aria-pressed="${i === dayIdx}">
        <span class="av-chip-day">${U.esc(dow)} ${dayNum}</span><span class="av-chip-count">${cnt}</span>
      </button>`;
    }).join("");
    const rows = slots.map((k) => {
      const p = S.parseKey(k);
      const on = selected.has(k);
      return `<div class="av-row">
        <span class="av-time">${U.esc(S.fmtTime(p.mins))}</span>
        <button type="button" class="slot" data-key="${k}" aria-pressed="${on}">${on ? "<span>Available</span>" : ""}</button>
      </div>`;
    }).join("");
    const total = pendingSlots.length;
    return `
      <h2>When are you free?</h2>
      <div class="av-pager">
        <button type="button" class="icon-btn" id="av-prev" aria-label="Previous day" ${dayIdx === 0 ? "disabled" : ""}>${U.icons.chevL}</button>
        <span class="av-pager-label">${U.esc(S.fmtDate(date, { long: true }))}</span>
        <button type="button" class="icon-btn" id="av-next" aria-label="Next day" ${dayIdx === ev.dates.length - 1 ? "disabled" : ""}>${U.icons.chevR}</button>
      </div>
      <div class="seg av-chiprow" role="group" aria-label="Days">${chips}</div>
      <div class="av-edit-actions">
        <button type="button" class="btn btn-secondary" id="av-import">${U.icons.calendar}<span>Import from calendar</span></button>
        <button type="button" class="btn btn-ghost" id="av-clear-day">Clear day</button>
      </div>
      <p class="av-helper">Tap each half-hour you're free. Tap a time again to remove it.</p>
      <div class="av-grid" id="av-grid">${rows}</div>
      <div class="av-stickybar">
        <div class="av-counter-wrap">
          <span class="av-counter num" id="av-counter" aria-live="polite">${total} ${total === 1 ? "time" : "times"} selected</span>
          <span class="av-helper">Tap a time again to remove it</span>
        </div>
        <button type="button" class="btn btn-primary" id="av-review" ${total === 0 ? "disabled" : ""}>Review times</button>
      </div>`;
  }

  function reviewHtml() {
    const total = pendingSlots.length;
    return `
      <h2>Review your availability</h2>
      <div class="card">${dayBlocksHtml(pendingSlots)}<p class="av-review-total">${hoursText(total)} in total</p></div>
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

  // ---------- slot mutation ----------
  function setSlot(key, on) {
    const has = pendingSlots.includes(key);
    if (on && !has) pendingSlots.push(key);
    if (!on && has) pendingSlots = pendingSlots.filter((k) => k !== key);
    S.setSlots(ev, me, pendingSlots);
    pendingSlots = S.response(ev, me).slots.slice();
    const btn = document.querySelector(`.slot[data-key="${key}"]`);
    if (btn) { btn.setAttribute("aria-pressed", on ? "true" : "false"); btn.innerHTML = on ? "<span>Available</span>" : ""; }
    const chip = document.querySelector(`.av-chip[data-day="${dayIdx}"] .av-chip-count`);
    if (chip) chip.textContent = S.daySlots(ev, ev.dates[dayIdx]).filter((k) => pendingSlots.includes(k)).length;
    const counter = document.getElementById("av-counter");
    if (counter) counter.textContent = pendingSlots.length + (pendingSlots.length === 1 ? " time" : " times") + " selected";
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
    screen.classList.toggle("has-av-stickybar", screenMode === "EDIT");
    if (render.lastMode && render.lastMode !== screenMode) { screen.scrollTop = 0; window.scrollTo(0, 0); }
    render.lastMode = screenMode;
    screen.innerHTML = `<div class="av-stack">${infoCardHtml()}${bannersHtml()}${body}${footerHtml()}</div>`;
    bind();
  }

  function bind() {
    const $ = (id) => document.getElementById(id);
    if ($("av-share")) $("av-share").addEventListener("click", openShareSheet);
    if ($("av-change")) $("av-change").addEventListener("click", () => { screenMode = "EDIT"; render(); });
    if ($("av-prev")) $("av-prev").addEventListener("click", () => { if (dayIdx > 0) { dayIdx--; render(); } });
    if ($("av-next")) $("av-next").addEventListener("click", () => { if (dayIdx < ev.dates.length - 1) { dayIdx++; render(); } });
    document.querySelectorAll(".av-chip").forEach((c) => c.addEventListener("click", () => { dayIdx = Number(c.dataset.day); render(); }));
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
  function bindGridDrag() {
    const grid = document.getElementById("av-grid");
    if (!grid) return;
    let dragging = false, paintValue = false, holdTimer = null, suppressClick = false, startX = 0, startY = 0;
    function slotAtPoint(x, y) { const el = document.elementFromPoint(x, y); return el && el.closest ? el.closest(".slot") : null; }
    function paintAt(x, y) {
      const el = slotAtPoint(x, y);
      if (el && grid.contains(el) && pendingSlots.includes(el.dataset.key) !== paintValue) setSlot(el.dataset.key, paintValue);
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
      paintValue = !pendingSlots.includes(k);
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
      setSlot(el.dataset.key, !pendingSlots.includes(el.dataset.key));
    });
    grid.addEventListener("contextmenu", (e) => { if (e.target.closest(".slot")) e.preventDefault(); });
  }

  function onImport() {
    U.confirmDialog({
      title: "Import from calendar",
      body: "We'll add sample free hours from your calendar as available times for this event. Review and adjust before submitting.",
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
      U.toast(`Added ${added} free times from your calendar — review before submitting`);
    });
  }

  function onClearDay() {
    const date = ev.dates[dayIdx];
    const daySet = new Set(S.daySlots(ev, date));
    pendingSlots = pendingSlots.filter((k) => !daySet.has(k));
    S.setSlots(ev, me, pendingSlots);
    pendingSlots = S.response(ev, me).slots.slice();
    render();
  }

  function openShareSheet() {
    U.openSheet({
      title: "Share event",
      html: `<div class="av-share-row"><span class="av-share-link">${U.esc(ev.shareLink)}</span></div>
             <button type="button" class="btn btn-primary btn-block" id="av-copy">Copy link</button>`,
      onMount(sheet) {
        sheet.querySelector("#av-copy").addEventListener("click", () => {
          if (navigator.clipboard) navigator.clipboard.writeText(ev.shareLink);
          U.toast("Link copied");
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
  U.renderShell({ title: ev.title, back: { href: "events.html", label: "My Events" }, tabs: "event", event: ev, activeTab: "availability" });
  const r0 = S.response(ev, me);
  screenMode = r0.submitted ? "VIEW" : "EDIT";
  pendingSlots = r0.slots.slice();
  render();
})();
