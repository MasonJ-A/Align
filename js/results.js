/* Align prototype — Results screen (S6): group availability heatmap + choosing a time.
   Classic script, no modules. Depends on js/store.js + js/ui.js being loaded first. */
(function () {
  const S = Align.store, U = Align.ui;

  const me = U.requireUser();
  const ev = U.requireEvent();
  const org = S.isOrganizer(ev);
  const n = ev.invitees.length;

  // ---------- local state ----------
  let dur = ev.durationMins;
  let requireRequired = false;
  let mode = "3days"; // "3days" | "week"
  let dayIdx = 0; // start index into ev.dates for 3-day window

  U.renderShell({
    title: ev.title,
    back: { href: "events.html", label: "My Events" },
    tabs: "event", event: ev, activeTab: "results",
  });

  const screen = document.getElementById("screen");

  // ---------- helpers ----------
  function firstName(uid) { const full = U.nameOf(uid); return full.split(" ")[0]; }
  function hourLabel(mins) {
    if (mins % 60 !== 0) return "";
    const h = Math.floor(mins / 60) % 24, ap = h < 12 ? "AM" : "PM";
    return ((h + 11) % 12 + 1) + " " + ap;
  }
  function dayHeader(iso) {
    const d = new Date(iso + "T12:00:00");
    const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    return DOW[d.getDay()] + " " + d.getDate();
  }
  function visibleDays() {
    if (mode === "week") return ev.dates;
    return ev.dates.slice(dayIdx, dayIdx + 3);
  }
  /** Per-invitee availability across an entire duration window starting at startKey. */
  function windowStatus(startKey, durationMins) {
    const p = S.parseKey(startKey);
    const steps = Math.ceil(durationMins / ev.incrementMins);
    const slots = [];
    for (let i = 0; i < steps; i++) slots.push(S.key(p.date, p.mins + i * ev.incrementMins));
    return ev.invitees.map((inv) => {
      let available = true;
      for (const sk of slots) { if (!S.whoAt(ev, sk).available.includes(inv.userId)) { available = false; break; } }
      return { userId: inv.userId, required: inv.required, available };
    });
  }
  function confirmedCellActive(date, mins) {
    if (!ev.confirmed) return false;
    const p = S.parseKey(ev.confirmed.start);
    return p.date === date && mins >= p.mins && mins < p.mins + ev.confirmed.durationMins;
  }

  // ---------- sections ----------
  function renderBanner() {
    if (!ev.confirmed) return "";
    const range = U.esc(S.fmtRange(ev.confirmed.start, ev.confirmed.durationMins));
    return `
      <div class="banner banner-success">
        ${U.icons.check}
        <div class="res-banner-row">
          <span>Meeting set: ${range}</span>
          ${org ? `<button class="btn btn-ghost btn-sm" id="res-change" style="color:var(--on-primary)">Change time</button>` : ""}
        </div>
      </div>`;
  }

  function renderSummary() {
    const submitted = S.submittedCount(ev);
    const notSubmitted = ev.invitees.filter((i) => !(ev.responses[i.userId] && ev.responses[i.userId].submitted));
    let waiting = "";
    if (notSubmitted.length) {
      const names = notSubmitted.map((i) => U.esc(firstName(i.userId))).join(", ");
      waiting = `<p class="res-waiting">Waiting on ${names}.${org ? ` <a href="tracker.html?id=${ev.id}">Send a reminder</a>` : ""}</p>`;
    }
    return `
      <section class="stack">
        <h2>Group availability</h2>
        <p class="small muted">${submitted} of ${n} responded</p>
        ${waiting}
      </section>`;
  }

  function renderControls() {
    return `
      <section class="res-controls">
        <div class="spread">
          <span class="label">Duration</span>
          <span class="stepper">
            <button type="button" id="res-dur-minus" aria-label="Decrease duration">–</button>
            <output id="res-dur-out">${U.esc(S.fmtDuration(dur)+" hours")}</output>
            <button type="button" id="res-dur-plus" aria-label="Increase duration">+</button>
          </span>
        </div>
        <label class="check">
          <input type="checkbox" id="res-require-required" ${requireRequired ? "checked" : ""}>
          <span>Only times all required people can make</span>
        </label>
      </section>`;
  }

  function bestTimeCardHtml(bt) {
    const people = windowStatus(bt.start, dur);
    const cantMake = people.filter((p) => !p.available);
    const range = U.esc(S.fmtRange(bt.start, dur));
    const sub = `${bt.minCount}/${n} available`;
    const who = (bt.minCount < n && cantMake.length)
      ? `<p class="res-best-who">Can't make it: ${cantMake.map((p) => U.esc(U.nameOf(p.userId))).join(", ")}</p>`
      : "";
    const inner = `<div class="res-best-time">${range}</div><div class="res-best-sub">${sub}</div>${who}`;
    if (org) return `<button type="button" class="card best-card" data-start="${U.esc(bt.start)}"><span class="res-best-main">${inner}</span><span class="res-best-cta">Choose ${U.icons.chevR}</span></button>`;
    return `<div class="card best-static">${inner}</div>`;
  }

  function renderBestTimes() {
    const bts = S.bestTimes(ev, dur, { requireRequired });
    const body = bts.length
      ? `<div class="res-best-list">${bts.map(bestTimeCardHtml).join("")}</div>`
      : `<p class="res-empty">No times fit yet. Try a shorter duration or wait for more responses.</p>`;
    return `<section class="stack"><h2>Best times</h2>${body}</section>`;
  }

  function renderHeatmap() {
    const days = visibleDays();
    const atStart = dayIdx <= 0;
    const atEnd = dayIdx + 3 >= ev.dates.length;
    const pager = mode === "3days" ? `
      <div class="res-pager">
        <button type="button" id="res-prev" ${atStart ? "disabled" : ""} aria-label="Previous days">${U.icons.chevL}</button>
        <span class="res-pager-label">${U.esc(dayHeader(days[0]))}&nbsp;–&nbsp;${U.esc(dayHeader(days[days.length - 1]))}</span>
        <button type="button" id="res-next" ${atEnd ? "disabled" : ""} aria-label="Next days">${U.icons.chevR}</button>
      </div>` : `<span></span>`;

    const cols = days.length;
    const slotCount = Math.round((ev.dayEndH - ev.dayStartH) * 60 / ev.incrementMins);
    let cells = `<div class="res-col-time"></div>` + days.map((d) => `<div class="res-col-head">${U.esc(dayHeader(d))}</div>`).join("");
    for (let i = 0; i < slotCount; i++) {
      const mins = ev.dayStartH * 60 + i * ev.incrementMins;
      const label = hourLabel(mins);
      cells += `<div class="res-col-time">${label ? U.esc(label) : ""}</div>`;
      for (const d of days) {
        const k = S.key(d, mins);
        const w = S.whoAt(ev, k);
        const level = S.heatLevel(w.available.length, n);
        const selected = confirmedCellActive(d, mins);
        const label2 = S.fmtSlot(k) + ": " + w.available.length + " of " + n + " available";
        cells += `<button type="button" class="heat" data-level="${level}" data-key="${U.esc(k)}" aria-selected="${selected}" aria-label="${U.esc(label2)}"><span class="count">${w.available.length}/${n}</span></button>`;
      }
    }

    return `
      <section class="stack">
        <div class="res-heat-head">
          <div class="seg" role="group" aria-label="Heatmap grouping">
            <button type="button" id="res-seg-3" aria-pressed="${mode === "3days"}">3 days</button>
            <button type="button" id="res-seg-week" aria-pressed="${mode === "week"}">Week</button>
          </div>
          ${pager}
        </div>
        <div class="res-heatwrap">
          <div class="heatgrid mode-${mode}" style="grid-template-columns: 56px repeat(${cols}, 1fr);">${cells}</div>
        </div>
        <div class="legend" aria-label="Colour key">
          <span><i class="heat" data-level="3"></i>Everyone (${n}/${n})</span>
          <span><i class="heat" data-level="2"></i>Most</span>
          <span><i class="heat" data-level="1"></i>A few</span>
          <span><i class="heat" data-level="0"></i>No one</span>
        </div>
      </section>`;
  }

  // ---------- actions ----------
  async function chooseMeeting(startKey) {
    const people = windowStatus(startKey, dur);
    const cantMake = people.filter((p) => !p.available);
    const missingRequired = cantMake.filter((p) => p.required);
    const range = S.fmtRange(startKey, dur);
    const listHtml = `<ul class="res-dialog-list">${people.map((p) => `<li>${U.esc(U.nameOf(p.userId))} — ${p.available ? "can attend" : "can't make it"}</li>`).join("")}</ul>`;
    const warn = missingRequired.length
      ? `<p class="small" style="color:var(--danger)">Heads up: ${missingRequired.map((p) => U.esc(U.nameOf(p.userId))).join(", ")} (required) can't make this time.</p>`
      : "";
    const ok = await U.confirmDialog({
      title: `Set meeting for ${range}?`,
      body: listHtml + warn,
      confirmLabel: "Set meeting",
    });
    if (!ok) return;
    S.confirmMeeting(ev, startKey, dur);
    U.toast("Meeting set — everyone has been notified");
    renderAll();
  }

  function openCellSheet(k) {
    const w = S.whoAt(ev, k);
    const rows = ev.invitees.map((inv) => {
      let status;
      if (w.available.includes(inv.userId)) status = `<span class="status status-ok">${U.icons.check}Available</span>`;
      else if (w.unavailable.includes(inv.userId)) status = `<span class="status status-missing">${U.icons.x}Can't make it</span>`;
      else status = `<span class="small muted">No response yet</span>`;
      return `<div class="res-sheet-row"><span class="res-sheet-who">${U.avatar(inv.userId)}<span>${U.esc(U.nameOf(inv.userId))}</span>${U.requiredTag(inv.required)}</span>${status}</div>`;
    }).join("");
    const chooseBtn = org ? `<button type="button" class="btn btn-primary btn-block res-sheet-choose" id="sheet-choose">Choose ${U.esc(S.fmtRange(k, dur))}</button>` : "";
    U.openSheet({
      title: S.fmtSlot(k),
      html: rows + chooseBtn,
      onMount: (sheet, close) => {
        const btn = sheet.querySelector("#sheet-choose");
        if (btn) btn.addEventListener("click", () => { close(); chooseMeeting(k); });
      },
    });
  }

  // ---------- render + wire ----------
  function renderAll() {
    screen.innerHTML = `${renderBanner()}${renderSummary()}${renderControls()}${renderBestTimes()}${renderHeatmap()}`;
    wire();
  }

  function wire() {
    const changeBtn = document.getElementById("res-change");
    if (changeBtn) changeBtn.addEventListener("click", () => { S.clearConfirmation(ev); renderAll(); });

    document.getElementById("res-dur-minus").addEventListener("click", () => { dur = Math.max(30, dur - 30); syncDur(); });
    document.getElementById("res-dur-plus").addEventListener("click", () => { dur = Math.min(240, dur + 30); syncDur(); });
    document.getElementById("res-require-required").addEventListener("change", (e) => { requireRequired = e.target.checked; renderAll(); });

    document.getElementById("res-seg-3").addEventListener("click", () => { mode = "3days"; renderAll(); });
    document.getElementById("res-seg-week").addEventListener("click", () => { mode = "week"; renderAll(); });
    const prev = document.getElementById("res-prev");
    const next = document.getElementById("res-next");
    if (prev) prev.addEventListener("click", () => { dayIdx = Math.max(0, dayIdx - 3); renderAll(); });
    if (next) next.addEventListener("click", () => { dayIdx = Math.min(ev.dates.length - 1, dayIdx + 3); renderAll(); });

    U.$$(".best-card").forEach((b) => b.addEventListener("click", () => chooseMeeting(b.dataset.start)));
    U.$$(".heat[data-key]").forEach((b) => b.addEventListener("click", () => openCellSheet(b.dataset.key)));

    function syncDur() {
      const out = document.getElementById("res-dur-out");
      if (out) out.textContent = S.fmtDuration(dur)+" hours";
      renderAll();
    }
  }

  renderAll();
})();
