/* Align — S2 Link to existing event */
(function () {
  const A = window.Align, S = A.store, U = A.ui;
  U.requireUser();

  U.renderShell({ title: "Link to existing event", back: { href: "events.html", label: "My Events" } });

  const screen = document.getElementById("screen");
  screen.innerHTML = `
    <form id="link-form" class="stack" novalidate>
      <div class="field">
        <label for="link-input">Event link</label>
        <input class="input" type="text" id="link-input" name="link" placeholder="align.app/e/…" autofocus autocomplete="off" aria-describedby="link-help">
        <p class="field-error" id="link-error" role="alert" hidden></p>
        <p class="muted small" id="link-help">Ask the organizer for the event's link, then paste it here.</p>
      </div>
      <button type="submit" class="btn btn-primary btn-block">Link event</button>
      <p class="muted small">Trying the demo? Tap to fill in <button type="button" class="btn btn-ghost btn-sm" id="demo-link" style="padding:0 var(--s-1); min-height:auto; height:auto; display:inline;">align.app/e/bio</button></p>
    </form>
  `;

  const input = document.getElementById("link-input");
  const error = document.getElementById("link-error");

  function setError(msg) {
    if (msg) { error.textContent = msg; error.hidden = false; input.classList.add("invalid"); }
    else { error.hidden = true; input.classList.remove("invalid"); }
  }

  document.getElementById("demo-link").addEventListener("click", () => {
    input.value = "align.app/e/bio";
    input.focus();
  });

  document.getElementById("link-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const value = input.value.trim();
    if (!value) { setError("Enter an event link to continue."); return; }
    const found = S.resolveLink(value);
    const ev = found && found.ev;
    if (!ev) { setError("We couldn't find an event with that link. Check the link and try again."); return; }
    setError(null);
    const wasOrganizer = S.isOrganizer(ev);
    S.joinEvent(ev, found.role);
    U.flash(found.role === "organizer" && !wasOrganizer
      ? `You're now an organizer of ${ev.title}`
      : `${ev.title} added to My Events`);
    U.go(`availability.html?id=${encodeURIComponent(ev.id)}`);
  });
})();
