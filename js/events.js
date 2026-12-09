/* Align — S1 My Events */
(function () {
  const A = window.Align, S = A.store, U = A.ui;
  const me = U.requireUser();

  U.renderShell({ title: "My Events", hideSettings: false });

  const screen = document.getElementById("screen");
  const events = S.myEvents();

  function statusLine(ev) {
    if (ev.confirmed) {
      return `<p class="status status-ok">${U.icons.check}<span>Meeting set: ${U.esc(S.fmtRange(ev.confirmed.start, ev.confirmed.durationMins))}</span></p>`;
    }
    const resp = S.response(ev, me.id);
    if (resp.submitted && S.isOrganizer(ev, me.id)) {
      const waiting = ev.invitees.filter((i) => !(ev.responses[i.userId] && ev.responses[i.userId].submitted));
      if (waiting.length) return `<p class="small muted">Waiting on ${waiting.map((i) => U.esc(U.nameOf(i.userId).split(" ")[0])).join(", ")}</p>`;
      return `<span class="tag tag-info">Everyone has responded — pick a time</span>`;
    }
    if (!resp.submitted) {
      const reminders = S.remindersFor(ev, me.id);
      let html = `<span class="tag tag-required">Add your availability</span>`;
      if (reminders.length) {
        html += `<p class="banner banner-warn small" style="margin-top:var(--s-2); padding:var(--s-2) var(--s-3);">${U.icons.bell}<span>Reminder sent — the organizer is waiting on your response.</span></p>`;
      }
      return html;
    }
    return "";
  }

  function cardHtml(ev) {
    const total = ev.invitees.length;
    const submitted = S.submittedCount(ev);
    const organizerLine = S.isOrganizer(ev, me.id)
      ? "You're organizing"
      : `Organizer: ${U.esc(U.nameOf(ev.organizerId))}`;
    const feature = ev.id === "bio" ? " card-feature" : "";
    return `
      <a class="card${feature} stack" href="availability.html?id=${encodeURIComponent(ev.id)}">
        <h3>${U.esc(ev.title)}</h3>
        <p class="muted small">${organizerLine}</p>
        <p class="muted small">${submitted}/${total} responses · Repeats: ${U.esc(ev.repeating)}</p>
        <div>${statusLine(ev)}</div>
      </a>`;
  }

  const actions = `
    <div class="stack">
      <a class="btn btn-primary btn-block" href="create.html">${U.icons.plus}<span>Create new event</span></a>
      <a class="btn btn-secondary btn-block" href="link.html">${U.icons.link}<span>Link to existing event</span></a>
    </div>`;

  if (events.length === 0) {
    screen.innerHTML = `
      <div class="card stack" style="align-items:center; text-align:center;">
        <h2>No events yet</h2>
        <p class="muted">Create an event for your group, or link to one you were invited to.</p>
      </div>
      ${actions}`;
  } else {
    screen.innerHTML = `
      ${actions}
      <div class="stack" id="event-list">${events.map(cardHtml).join("")}</div>`;
  }
})();
