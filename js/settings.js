/* Align — S4 Account settings */
(function () {
  const A = window.Align, S = A.store, U = A.ui;
  const me = U.requireUser();

  U.renderShell({ title: "Account settings", back: { href: "events.html", label: "My Events" }, hideSettings: true });

  const screen = document.getElementById("screen");
  const users = Object.values(S.load().users);

  screen.innerHTML = `
    <div class="card row">
      <span class="avatar" aria-hidden="true" style="width:48px;height:48px;font-size:var(--fs-lg);">${U.esc(me.initials)}</span>
      <div class="stack" style="gap:2px;">
        <strong>${U.esc(me.name)}</strong>
        <span class="muted small">${U.esc(me.email)}</span>
      </div>
    </div>

    <section class="stack">
      <h2 class="section-title">Notifications</h2>
      <div class="card stack" style="gap:var(--s-2);">
        <label class="check">
          <input type="checkbox" id="notif-inapp" checked>
          <span>In-app</span>
        </label>
        <label class="check">
          <input type="checkbox" id="notif-push" checked>
          <span>Mobile push</span>
        </label>
        <label class="check">
          <input type="checkbox" id="notif-email" disabled>
          <span>Email <span class="muted small">(Coming soon)</span></span>
        </label>
      </div>
    </section>

    <section class="stack">
      <h2 class="section-title">Demo</h2>
      <div class="card stack">
        <div class="field">
          <label for="switch-user">Switch account</label>
          <select class="select" id="switch-user">
            ${users.map((u) => `<option value="${u.id}" ${u.id === me.id ? "selected" : ""}>${U.esc(u.name)}</option>`).join("")}
          </select>
        </div>
        <button type="button" class="btn btn-danger btn-block" id="reset-data">Reset demo data</button>
      </div>
    </section>

    <button type="button" class="btn btn-secondary btn-block" id="sign-out">Sign out</button>
  `;

  document.getElementById("switch-user").addEventListener("change", (e) => {
    S.setCurrentUser(e.target.value);
    U.go("events.html");
  });

  document.getElementById("reset-data").addEventListener("click", async () => {
    const ok = await U.confirmDialog({
      title: "Reset demo data?",
      body: "This clears every event, response and reminder and restores the original demo data. This can't be undone.",
      confirmLabel: "Reset",
      danger: true,
    });
    if (ok) {
      S.reset();
      U.toast("Demo data reset");
      U.go("events.html");
    }
  });

  document.getElementById("sign-out").addEventListener("click", () => {
    S.signOut();
    U.go("index.html");
  });
})();
