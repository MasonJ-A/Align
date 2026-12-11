/* Align — S0 Sign in */
(function () {
  const A = window.Align, S = A.store, U = A.ui;

  // Already signed in? Skip straight to My Events.
  if (S.currentUser()) { U.go("events.html"); return; }

  U.renderShell({ title: "Welcome", hideSettings: true });

  const screen = document.getElementById("screen");
  screen.innerHTML = `
    <div class="card stack" style="align-items:center; text-align:center;">
      <span class="avatar" aria-hidden="true" style="width:56px;height:56px;font-size:var(--fs-xl);">A</span>
      <h2>Sign in or create an account to see your events</h2>
      <p class="muted small">Align keeps your team's availability in one place.</p>
    </div>
    <div class="stack">
      <button type="button" class="btn btn-secondary btn-block" data-provider="Apple">Continue with Apple</button>
      <button type="button" class="btn btn-secondary btn-block" data-provider="Google">Continue with Google</button>
      <button type="button" class="btn btn-primary btn-block" data-provider="email">Continue with email</button>
    </div>
  `;

  function openAccountChooser() {
    U.openSheet({
      title: "Choose a demo account",
      html: `
        <p class="muted small">This prototype signs you in as one of three demo users.</p>
        <ul class="list" id="account-list"></ul>
      `,
      onMount(sheet) {
        const users = [
          { id: "alex", desc: "Organizer of Biology Project" },
          { id: "jordan", desc: "Invited participant" },
          { id: "sam", desc: "Participant" },
        ];
        const list = sheet.querySelector("#account-list");
        list.innerHTML = users.map((u) => {
          const user = S.user(u.id);
          return `
            <li>
              <button type="button" class="btn btn-ghost btn-block" data-user="${u.id}" style="justify-content:flex-start; height:auto; padding:var(--s-2) 0;">
                <span class="row" style="width:100%;">
                  ${U.avatar(u.id)}
                  <span class="stack" style="gap:0; text-align:left;">
                    <strong>${U.esc(user.name)}</strong>
                    <span class="muted small">${U.esc(u.desc)}</span>
                  </span>
                </span>
              </button>
            </li>`;
        }).join("");
        list.querySelectorAll("[data-user]").forEach((btn) => {
          btn.addEventListener("click", () => {
            S.setCurrentUser(btn.dataset.user);
            U.go("events.html");
          });
        });
      },
    });
  }

  screen.querySelectorAll("[data-provider]").forEach((btn) => {
    btn.addEventListener("click", openAccountChooser);
  });
})();
