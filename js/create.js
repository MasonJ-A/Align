// New Event page (S3), for organizers
(function () {
  const A = window.Align, S = A.store, U = A.ui;
  U.requireUser();

  U.renderShell({ title: "New Event", back: { href: "events.html", label: "My Events" } });

  const DOW = ["S", "M", "T", "W", "T", "F", "S"];
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

  function isoOf(y, m, d) {
    return y + "-" + String(m + 1).padStart(2, "0") + "-" + String(d).padStart(2, "0");
  }

  // get today's date (local time, not UTC)
  const now = new Date();
  const TODAY_ISO = isoOf(now.getFullYear(), now.getMonth(), now.getDate());

  const selected = new Set();     // dates the organizer picked, can be from different months
  let viewYear = now.getFullYear(), viewMonth = now.getMonth(); // start on the current month (months are 0-11)
  let durationMins = 60;
  const DURATION_MIN = 30, DURATION_MAX = 240, DURATION_STEP = 30;

  const screen = document.getElementById("screen");
  screen.innerHTML = `
    <form id="create-form" class="stack" novalidate>
      <div class="field">
        <label for="f-title">Event title</label>
        <input class="input" type="text" id="f-title" name="title" placeholder="e.g. Biology Project" autocomplete="off">
        <p class="field-error" id="err-title" role="alert" hidden>Give your event a title.</p>
      </div>

      <div class="field">
        <label for="f-repeat">Repeating</label>
        <select class="select" id="f-repeat" name="repeating">
          <option value="Never">Never</option>
          <option value="Weekly">Weekly</option>
          <option value="Biweekly">Biweekly</option>
          <option value="Monthly">Monthly</option>
        </select>
      </div>

      <div class="field">
        <span class="label">Pick possible dates</span>
        <div class="cal" id="cal">
          <div class="cal-head">
            <button type="button" class="icon-btn" id="cal-prev" aria-label="Previous month">${U.icons.chevL}</button>
            <strong id="cal-label" class="num"></strong>
            <button type="button" class="icon-btn" id="cal-next" aria-label="Next month">${U.icons.chevR}</button>
          </div>
          <div class="cal-dow" aria-hidden="true">${DOW.map((d) => `<span>${d}</span>`).join("")}</div>
          <div class="cal-grid" id="cal-grid" role="group" aria-label="Possible dates"></div>
        </div>
        <p class="field-error" id="err-dates" role="alert" hidden>Pick at least one possible date.</p>
        <p class="muted small" id="dates-count">0 dates selected</p>
      </div>

      <div class="row" style="gap:var(--s-4); flex-wrap:wrap;">
        <div class="field" style="flex:1; min-width:140px;">
          <label for="f-start">Earliest time</label>
          <select class="select" id="f-start" name="dayStartH"></select>
        </div>
        <div class="field" style="flex:1; min-width:140px;">
          <label for="f-end">Latest time</label>
          <select class="select" id="f-end" name="dayEndH"></select>
        </div>
      </div>

      <div class="field">
        <span class="label" id="dur-label">Meeting length</span>
        <div class="stepper" role="group" aria-labelledby="dur-label">
          <button type="button" id="dur-minus" aria-label="Decrease meeting length">−</button>
          <output id="dur-output" class="num">1:00</output>
          <button type="button" id="dur-plus" aria-label="Increase meeting length">+</button>
        </div>
      </div>

      <div class="stack" style="gap:var(--s-2);">
        <label class="check">
          <input type="checkbox" id="chk-location">
          <span>In-person location</span>
        </label>
        <div class="field" id="field-location" hidden>
          <label for="f-location" class="visually-hidden">Location</label>
          <input class="input" type="text" id="f-location" placeholder="e.g. Room 204, library" autocomplete="off">
        </div>

        <label class="check">
          <input type="checkbox" id="chk-virtual">
          <span>Virtual meeting link</span>
        </label>
        <div class="field" id="field-virtual" hidden>
          <label for="f-virtual" class="visually-hidden">Virtual meeting link</label>
          <input class="input" type="url" id="f-virtual" placeholder="https://meet.example.com/…" autocomplete="off">
        </div>
      </div>

      <button type="submit" class="btn btn-primary btn-block">+ Create event</button>
    </form>
  `;

  // Time selects
  function fillTimeSelect(sel, defaultHour) {
    for (let h = 0; h < 24; h++) {
      const opt = document.createElement("option");
      opt.value = String(h);
      opt.textContent = S.fmtTime(h * 60);
      if (h === defaultHour) opt.selected = true;
      sel.appendChild(opt);
    }
  }
  fillTimeSelect(document.getElementById("f-start"), 8);
  fillTimeSelect(document.getElementById("f-end"), 22);

  // Duration stepper
  const durOutput = document.getElementById("dur-output");
  function renderDuration() { durOutput.textContent = S.fmtDuration(durationMins); }
  document.getElementById("dur-minus").addEventListener("click", () => {
    durationMins = Math.max(DURATION_MIN, durationMins - DURATION_STEP);
    renderDuration();
  });
  document.getElementById("dur-plus").addEventListener("click", () => {
    durationMins = Math.min(DURATION_MAX, durationMins + DURATION_STEP);
    renderDuration();
  });
  renderDuration();

  // Reveal checkboxes
  function wireReveal(chkId, fieldId, inputId) {
    const chk = document.getElementById(chkId);
    const field = document.getElementById(fieldId);
    chk.addEventListener("change", () => {
      field.hidden = !chk.checked;
      if (chk.checked) document.getElementById(inputId).focus();
      else document.getElementById(inputId).value = "";
    });
  }
  wireReveal("chk-location", "field-location", "f-location");
  wireReveal("chk-virtual", "field-virtual", "f-virtual");

  // Calendar
  const calLabel = document.getElementById("cal-label");
  const calGrid = document.getElementById("cal-grid");
  const datesCount = document.getElementById("dates-count");

  function renderCalendar() {
    calLabel.textContent = MONTHS[viewMonth] + " " + viewYear;
    const firstDow = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    let html = "";
    for (let i = 0; i < firstDow; i++) html += `<span class="cal-day is-empty" aria-hidden="true"></span>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = isoOf(viewYear, viewMonth, d);
      const isPast = iso < TODAY_ISO;
      const isToday = iso === TODAY_ISO;
      const isSelected = selected.has(iso);
      html += `<button type="button" class="cal-day${isToday ? " is-today" : ""}" data-date="${iso}"
        aria-pressed="${isSelected}" ${isPast ? "disabled" : ""}>${d}</button>`;
    }
    calGrid.innerHTML = html;
    calGrid.querySelectorAll(".cal-day[data-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const iso = btn.dataset.date;
        if (selected.has(iso)) selected.delete(iso);
        else selected.add(iso);
        btn.setAttribute("aria-pressed", selected.has(iso));
        datesCount.textContent = selected.size + (selected.size === 1 ? " date selected" : " dates selected");
      });
    });
    datesCount.textContent = selected.size + (selected.size === 1 ? " date selected" : " dates selected");
  }
  renderCalendar();

  document.getElementById("cal-prev").addEventListener("click", () => {
    viewMonth--; if (viewMonth < 0) { viewMonth = 11; viewYear--; }
    renderCalendar();
  });
  document.getElementById("cal-next").addEventListener("click", () => {
    viewMonth++; if (viewMonth > 11) { viewMonth = 0; viewYear++; }
    renderCalendar();
  });

  // Submit
  document.getElementById("create-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const title = document.getElementById("f-title").value.trim();
    const errTitle = document.getElementById("err-title");
    const errDates = document.getElementById("err-dates");
    let ok = true;
    if (!title) { errTitle.hidden = false; document.getElementById("f-title").classList.add("invalid"); ok = false; }
    else { errTitle.hidden = true; document.getElementById("f-title").classList.remove("invalid"); }
    if (selected.size === 0) { errDates.hidden = false; ok = false; }
    else { errDates.hidden = true; }
    if (!ok) return;

    const ev = S.createEvent({
      title,
      repeating: document.getElementById("f-repeat").value,
      dates: Array.from(selected).sort(),
      dayStartH: Number(document.getElementById("f-start").value),
      dayEndH: Number(document.getElementById("f-end").value),
      durationMins,
      location: document.getElementById("chk-location").checked ? document.getElementById("f-location").value.trim() : "",
      virtualLink: document.getElementById("chk-virtual").checked ? document.getElementById("f-virtual").value.trim() : "",
    });

    U.openSheet({
      title: "Event created. Share this link",
      html: `
        <p class="muted small">Anyone with this link can add themselves to ${U.esc(ev.title)}.</p>
        <div class="row" style="background:var(--surface-alt); border:1px solid var(--border-soft); border-radius:var(--r-md); padding:var(--s-3);">
          <strong class="num" id="share-link" style="flex:1; word-break:break-all;">${U.esc(ev.shareLink)}</strong>
        </div>
        <div class="stack" style="margin-top:var(--s-4);">
          <button type="button" class="btn btn-secondary btn-block" id="copy-link">Copy link</button>
          <button type="button" class="btn btn-primary btn-block" id="go-event">Go to event</button>
        </div>
      `,
      onMount(sheet) {
        sheet.querySelector("#copy-link").addEventListener("click", async () => {
          try {
            await navigator.clipboard.writeText(ev.shareLink);
            U.toast("Link copied");
          } catch (err) {
            U.toast("Link: " + ev.shareLink);
          }
        });
        sheet.querySelector("#go-event").addEventListener("click", () => {
          U.go(`availability.html?id=${encodeURIComponent(ev.id)}`);
        });
      },
    });
  });
})();
