/* Align prototype — data store (mock backend in localStorage).
   Classic script: exposes window.Align.store. No modules / fetch so file:// works.

   Slot key format: "YYYY-MM-DDTHH:MM" (local, 30-min granularity), e.g. "2026-12-08T16:30".
*/
(function () {
  const KEY = "align-v2";
  const pad = (n) => String(n).padStart(2, "0");

  // ---------- time helpers ----------
  function minsToHHMM(m) { return pad(Math.floor(m / 60)) + ":" + pad(m % 60); }
  function hhmmToMins(s) { const [h, m] = s.split(":").map(Number); return h * 60 + m; }
  function key(date, mins) { return date + "T" + minsToHHMM(mins); }
  function parseKey(k) { const [date, t] = k.split("T"); return { date, mins: hhmmToMins(t) }; }
  function range(date, fromH, toH, step = 30) {
    const out = []; for (let m = fromH * 60; m < toH * 60; m += step) out.push(key(date, m)); return out;
  }
  function addDays(iso, n) {
    const d = new Date(iso + "T12:00:00"); d.setDate(d.getDate() + n);
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  // ---------- seed data (Biology Project, week of Mon Dec 7 2026) ----------
  const WEEK = Array.from({ length: 7 }, (_, i) => addDays("2026-12-07", i)); // Mon..Sun
  const [MON, TUE, WED, THU, FRI] = WEEK;

  function seed() {
    return {
      version: 1,
      currentUserId: null, // set at sign-in
      users: {
        alex: { id: "alex", name: "Alex Chen", initials: "AC", email: "alex@example.com" },
        jordan: { id: "jordan", name: "Jordan Patel", initials: "JP", email: "jordan@example.com" },
        sam: { id: "sam", name: "Sam Rivera", initials: "SR", email: "sam@example.com" },
      },
      // Sample "free hours" used by the Import calendar button (no real calendar sync)
      calendarSamples: {
        alex: [...range(TUE, 10, 19), ...range(THU, 15, 21)],
        jordan: [...range(TUE, 13, 18), ...range(THU, 17, 21), ...range(FRI, 11, 14)],
        sam: [...range(TUE, 10, 17), ...range(THU, 16, 22)],
      },
      events: [
        {
          id: "bio",
          title: "Biology Project",
          organizerId: "alex",
          repeating: "Weekly", // "Never" | "Weekly"
          location: "",
          virtualLink: "https://meet.example.com/bio-project",
          shareLink: "align.app/e/bio",
          dates: WEEK.slice(),
          dayStartH: 8,
          dayEndH: 22,
          incrementMins: 30,
          durationMins: 90,
          invitees: [
            { userId: "alex", required: true },
            { userId: "jordan", required: true },
            { userId: "sam", required: false },
          ],
          responses: {
            alex: {
              submitted: true, submittedAt: "2026-12-05T18:20", updatedAfterSubmit: false,
              slots: [...range(MON, 12, 14), ...range(TUE, 10, 19), ...range(WED, 8, 11), ...range(THU, 15, 21), ...range(FRI, 10, 18)],
            },
            sam: {
              submitted: true, submittedAt: "2026-12-06T21:05", updatedAfterSubmit: true,
              slots: [...range(MON, 14, 22), ...range(TUE, 10, 17), ...range(WED, 14, 16), ...range(THU, 16, 22), ...range(FRI, 12, 19)],
            },
            jordan: { submitted: false, submittedAt: null, updatedAfterSubmit: false, slots: [] },
          },
          reminders: [], // { toUserId, channel: "in-app"|"mobile", at }
          confirmed: null, // { start: slotKey, durationMins }
          removedBy: [], // participant "Remove event" (view-only removal)
        },
      ],
    };
  }

  // ---------- persistence ----------
  let state = null;
  function load() {
    if (state) return state;
    try { state = JSON.parse(localStorage.getItem(KEY)); } catch (e) { state = null; }
    if (!state || state.version !== 1) { state = seed(); save(); }
    return state;
  }
  function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
  function reset() { const u = state && state.currentUserId; state = seed(); state.currentUserId = u; save(); return state; }

  // ---------- queries ----------
  const s = () => load();
  function user(id) { return s().users[id]; }
  function currentUser() { return s().currentUserId ? user(s().currentUserId) : null; }
  function setCurrentUser(id) { s().currentUserId = id; save(); }
  function signOut() { s().currentUserId = null; save(); }
  function event(id) { return s().events.find((e) => e.id === id) || null; }
  function eventByLink(link) {
    const clean = String(link).trim().replace(/^https?:\/\//, "").replace(/\/$/, "");
    return s().events.find((e) => e.shareLink === clean || clean.endsWith("/e/" + e.id)) || null;
  }
  function myEvents() {
    const me = s().currentUserId;
    return s().events.filter((e) => e.invitees.some((i) => i.userId === me) && !e.removedBy.includes(me));
  }
  function isOrganizer(ev, uid = s().currentUserId) { return ev.organizerId === uid; }
  function invitee(ev, uid) { return ev.invitees.find((i) => i.userId === uid) || null; }
  function response(ev, uid) {
    if (!ev.responses[uid]) ev.responses[uid] = { submitted: false, submittedAt: null, updatedAfterSubmit: false, slots: [] };
    return ev.responses[uid];
  }
  function submittedCount(ev) { return ev.invitees.filter((i) => ev.responses[i.userId] && ev.responses[i.userId].submitted).length; }

  /** All slot keys for one date, in order. */
  function daySlots(ev, date) {
    const out = []; for (let m = ev.dayStartH * 60; m < ev.dayEndH * 60; m += ev.incrementMins) out.push(key(date, m)); return out;
  }
  /** Who is available at a slot. Only submitted responses count. */
  function whoAt(ev, slotKey) {
    const available = [], unavailable = [], noResponse = [];
    for (const inv of ev.invitees) {
      const r = ev.responses[inv.userId];
      if (!r || !r.submitted) noResponse.push(inv.userId);
      else if (r.slots.includes(slotKey)) available.push(inv.userId);
      else unavailable.push(inv.userId);
    }
    return { available, unavailable, noResponse, total: ev.invitees.length };
  }
  /** Heat level 0..3 for CSS (data-level). */
  function heatLevel(count, total) {
    if (count <= 0) return 0;
    if (count >= total) return 3;
    return count / total >= 0.5 ? 2 : 1;
  }
  /**
   * Ranked meeting windows of `durationMins`.
   * opts.requireRequired: only windows where every required invitee is free throughout.
   * Returns [{ start, end, date, minCount, allRequired }] best first, non-overlapping.
   */
  function bestTimes(ev, durationMins = ev.durationMins, opts = {}) {
    const steps = Math.ceil(durationMins / ev.incrementMins);
    const required = ev.invitees.filter((i) => i.required).map((i) => i.userId);
    const cands = [];
    for (const date of ev.dates) {
      const slots = daySlots(ev, date);
      for (let i = 0; i + steps <= slots.length; i++) {
        const win = slots.slice(i, i + steps);
        let minCount = Infinity, allRequired = true;
        for (const k of win) {
          const w = whoAt(ev, k);
          minCount = Math.min(minCount, w.available.length);
          if (!required.every((u) => w.available.includes(u))) allRequired = false;
        }
        if (minCount === 0) continue;
        if (opts.requireRequired && !allRequired) continue;
        cands.push({ start: win[0], date, startMins: parseKey(win[0]).mins, minCount, allRequired });
      }
    }
    cands.sort((a, b) => (b.allRequired - a.allRequired) || (b.minCount - a.minCount) || a.date.localeCompare(b.date) || a.startMins - b.startMins);
    const picked = [];
    for (const c of cands) {
      const end = c.startMins + durationMins;
      if (picked.some((p) => p.date === c.date && c.startMins < p.startMins + durationMins && p.startMins < end)) continue;
      picked.push({ ...c, end: key(c.date, end) });
      if (picked.length >= (opts.limit || 3)) break;
    }
    return picked;
  }

  // ---------- mutations ----------
  function setSlots(ev, uid, slots) {
    const r = response(ev, uid);
    r.slots = Array.from(new Set(slots)).sort();
    save();
  }
  function submit(ev, uid) {
    const r = response(ev, uid);
    if (r.submitted) r.updatedAfterSubmit = true;
    r.submitted = true; r.submittedAt = new Date().toISOString().slice(0, 16);
    save();
  }
  function sendReminder(ev, toUserId, channel) {
    ev.reminders.push({ toUserId, channel, at: new Date().toISOString().slice(0, 16) });
    save();
  }
  function remindersFor(ev, uid) { return ev.reminders.filter((r) => r.toUserId === uid); }
  function confirmMeeting(ev, startKey, durationMins) { ev.confirmed = { start: startKey, durationMins }; save(); }
  function clearConfirmation(ev) { ev.confirmed = null; save(); }
  function setRequired(ev, uid, required) { const i = invitee(ev, uid); if (i) { i.required = required; save(); } }
  function deleteEvent(ev) { s().events = s().events.filter((e) => e.id !== ev.id); save(); }
  function removeEventForMe(ev) { ev.removedBy.push(s().currentUserId); save(); }
  function createEvent(data) {
    const me = s().currentUserId;
    const id = "ev" + Date.now().toString(36);
    const ev = Object.assign({
      id, title: "Untitled event", organizerId: me, repeating: "Never", location: "", virtualLink: "",
      shareLink: "align.app/e/" + id, dates: [], dayStartH: 8, dayEndH: 22, incrementMins: 30, durationMins: 60,
      invitees: [{ userId: me, required: true }], responses: {}, reminders: [], confirmed: null, removedBy: [],
    }, data);
    s().events.push(ev); save(); return ev;
  }
  /** Join an event via link: adds the current user as an optional invitee. */
  function joinEvent(ev) {
    const me = s().currentUserId;
    if (!invitee(ev, me)) ev.invitees.push({ userId: me, required: false });
    ev.removedBy = ev.removedBy.filter((u) => u !== me);
    save();
  }

  // ---------- formatting ----------
  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const MON_ = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function fmtDate(iso, opts = {}) {
    const d = new Date(iso + "T12:00:00");
    return (opts.long ? ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"][d.getDay()] : DOW[d.getDay()]) + " " + MON_[d.getMonth()] + " " + d.getDate();
  }
  function fmtTime(mins) {
    const h = Math.floor(mins / 60) % 24, m = mins % 60, ap = h < 12 ? "AM" : "PM";
    return ((h + 11) % 12 + 1) + ":" + pad(m) + " " + ap;
  }
  function fmtSlot(k) { const p = parseKey(k); return fmtDate(p.date) + ", " + fmtTime(p.mins); }
  function fmtRange(startKey, durationMins) {
    const p = parseKey(startKey); return fmtDate(p.date) + ", " + fmtTime(p.mins) + " – " + fmtTime(p.mins + durationMins);
  }
  function fmtDuration(mins) { return Math.floor(mins / 60) + ":" + pad(mins % 60); }
  /** Group a sorted list of slot keys into contiguous ranges per date: [{date, startMins, endMins}] */
  function toRanges(slotKeys, step = 30) {
    const out = [];
    for (const k of [...slotKeys].sort()) {
      const p = parseKey(k), last = out[out.length - 1];
      if (last && last.date === p.date && last.endMins === p.mins) last.endMins += step;
      else out.push({ date: p.date, startMins: p.mins, endMins: p.mins + step });
    }
    return out;
  }

  window.Align = window.Align || {};
  window.Align.store = {
    load, save, reset, seed,
    user, currentUser, setCurrentUser, signOut,
    event, eventByLink, myEvents, isOrganizer, invitee, response, submittedCount,
    daySlots, whoAt, heatLevel, bestTimes,
    setSlots, submit, sendReminder, remindersFor, confirmMeeting, clearConfirmation, setRequired,
    deleteEvent, removeEventForMe, createEvent, joinEvent,
    key, parseKey, minsToHHMM, hhmmToMins, addDays,
    fmtDate, fmtTime, fmtSlot, fmtRange, fmtDuration, toRanges,
  };
})();
