/* Align prototype — S7 Response Tracker (organizer only). */
(function () {
  const S = () => window.Align.store;
  const U = () => window.Align.ui;

  const me = U().requireUser();
  const ev = U().requireEvent();

  if (!S().isOrganizer(ev, me.id)) {
    location.replace("availability.html?id=" + ev.id);
    return;
  }

  U().renderShell({
    title: ev.title,
    back: { href: "events.html", label: "My Events" },
    tabs: "event",
    event: ev,
    activeTab: "tracker",
  });

  const screen = document.getElementById("screen");

  function firstName(uid) {
    const name = U().nameOf(uid);
    return name.split(" ")[0];
  }

  function renderRows() {
    const total = ev.invitees.length;
    const done = S().submittedCount(ev);
    const pct = total ? Math.round((done / total) * 100) : 0;

    screen.innerHTML = `
      <section class="card">
        <div class="tr-progress-head">
          <h2 style="margin:0">Invitees</h2>
          <span class="tr-progress-count">(${done}/${total} submitted)</span>
        </div>
        <div class="tr-progress-track">
          <div class="tr-progress-fill" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Responses submitted" style="width:${pct}%"></div>
        </div>
      </section>
      <ul class="list" id="tr-list"></ul>
      <div class="tr-footer">
        <button type="button" class="btn btn-secondary" id="tr-copy-link">${U().icons.link}<span>Copy invite link</span></button>
        <p class="tr-footer-note">Anyone with this link can join the event and submit their availability.</p>
      </div>
    `;

    const list = document.getElementById("tr-list");
    list.innerHTML = ev.invitees.map((inv) => rowHtml(inv)).join("");

    ev.invitees.forEach((inv) => {
      const uid = inv.userId;
      const tagBtn = list.querySelector(`[data-tag="${uid}"]`);
      if (tagBtn) tagBtn.addEventListener("click", () => toggleRequired(uid));
      const viewBtn = list.querySelector(`[data-view="${uid}"]`);
      if (viewBtn) viewBtn.addEventListener("click", () => openViewSheet(uid));
      const remindBtn = list.querySelector(`[data-remind="${uid}"]`);
      if (remindBtn) remindBtn.addEventListener("click", () => openRemindSheet(uid));
    });

    document.getElementById("tr-copy-link").addEventListener("click", copyLink);
  }

  function rowHtml(inv) {
    const uid = inv.userId;
    const r = S().response(ev, uid);
    const isMe = uid === me.id;
    const name = U().nameOf(uid) + (isMe ? " (you)" : "");
    const reminders = S().remindersFor(ev, uid);

    const statusHtml = r.submitted
      ? `<span class="status status-ok">${U().icons.check}<span>Submitted</span></span>`
      : `<span class="status status-missing">${U().icons.x}<span>Not submitted</span></span>`;

    const metaBits = [];
    if (r.updatedAfterSubmit) metaBits.push(`<span class="tr-updated"><span class="dot" style="background:var(--accent)"></span>Availability updated</span>`);
    if (reminders.length) metaBits.push(`<span class="tr-reminded">Reminded (in-app)</span>`);

    let action = "";
    if (r.submitted) {
      action = `<button type="button" class="btn btn-secondary btn-sm" data-view="${uid}">${U().icons.eye}<span>View times</span></button>`;
    } else if (!isMe) {
      const label = reminders.length ? "Remind again" : "Send reminder";
      action = `<button type="button" class="btn btn-primary btn-sm" data-remind="${uid}">${U().icons.bell}<span>${label}</span></button>`;
    }

    return `
      <li class="tr-row">
        ${U().avatar(uid)}
        <div class="tr-row-main">
          <div class="tr-row-name-line">
            <span class="tr-row-name">${U().esc(name)}</span>
            <button type="button" class="tr-tag-btn" data-tag="${uid}" aria-label="Toggle required/optional for ${U().esc(U().nameOf(uid))}">
              ${U().requiredTag(inv.required)}
            </button>
          </div>
          ${statusHtml}
          ${metaBits.length ? `<div class="tr-row-meta">${metaBits.join("")}</div>` : ""}
        </div>
        <div class="tr-row-action">${action}</div>
      </li>
    `;
  }

  function toggleRequired(uid) {
    const inv = S().invitee(ev, uid);
    const next = !inv.required;
    S().setRequired(ev, uid, next);
    U().toast(`${firstName(uid)} is now ${next ? "required" : "optional"}`);
    renderRows();
  }

  function openViewSheet(uid) {
    const r = S().response(ev, uid);
    const ranges = S().toRanges(r.slots, S().BASE_MINS);
    const groups = {};
    ranges.forEach((rg) => { (groups[rg.date] = groups[rg.date] || []).push(rg); });
    const dates = Object.keys(groups).sort();
    const html = dates.length
      ? dates.map((d) => `
          <div class="tr-sheet-group">
            <h3 class="tr-sheet-date">${U().esc(S().fmtDate(d, { long: true }))}</h3>
            ${groups[d].map((rg) => `<p class="tr-sheet-range">${U().esc(S().fmtTime(rg.startMins))} – ${U().esc(S().fmtTime(rg.endMins))}</p>`).join("")}
          </div>
        `).join("")
      : `<p class="tr-sheet-range">No availability submitted.</p>`;

    U().openSheet({ title: U().nameOf(uid) + " — availability", html });
  }

  function openRemindSheet(uid) {
    const u = S().user(uid);
    const first = firstName(uid);
    const hasEmail = !!(u && u.email);
    const html = `
      <div class="tr-remind-row">
        <span class="tr-remind-icon">${U().icons.bell}</span>
        <div class="tr-remind-label"><strong>In-app notification</strong></div>
        <button type="button" class="btn btn-primary btn-sm" data-channel="in-app">Send</button>
      </div>
      <div class="tr-remind-row">
        <span class="tr-remind-icon">${U().icons.phone}</span>
        <div class="tr-remind-label"><strong>Mobile notification</strong></div>
        <button type="button" class="btn btn-primary btn-sm" data-channel="mobile">Send</button>
      </div>
      <div class="tr-remind-row">
        <span class="tr-remind-icon">${U().icons.mail}</span>
        <div class="tr-remind-label">
          <strong>Email</strong>
          <span class="tr-remind-helper">${U().esc(first)} hasn't added an email</span>
        </div>
        <button type="button" class="btn btn-secondary btn-sm" disabled aria-disabled="true">Unavailable</button>
      </div>
    `;
    const close = U().openSheet({
      title: "Remind " + U().nameOf(uid) + "?",
      html,
      onMount: (sheet) => {
        sheet.querySelectorAll("[data-channel]").forEach((btn) => {
          btn.addEventListener("click", () => {
            S().sendReminder(ev, uid, btn.getAttribute("data-channel"));
            close();
            U().toast("Reminder sent to " + first);
            renderRows();
          });
        });
      },
    });
    void hasEmail;
  }

  function copyLink() {
    const link = ev.shareLink;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(link).then(
        () => U().toast("Invite link copied"),
        () => U().toast("Invite link: " + link)
      );
    } else {
      U().toast("Invite link: " + link);
    }
  }

  renderRows();
})();
