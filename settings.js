// Settings: profile, screen layout and appearance, notifications, media checks, and account.
import * as fb from "./firebase.js";
import { $, esc, toast, errMsg, busy, avatarHTML, openDialog, confirmBox, askText } from "./ui.js";
import { icon } from "./icons.js";
import { getPref, setPref, resetPrefs, onPrefs, currentDevice } from "./prefs.js?v=9";
import { applyLanguage } from "./i18n.js";
import { formatBDT } from "./badges.js";
import { enableNotifications, permissionState } from "./notify.js";
import { requestLocation } from "./environment.js?v=15";
import { playSound } from "./sounds.js";

let ctx = null;
let built = false;

export function initSettings(context) {
  ctx = context;
  onPrefs(() => {
    if (built) paint();
  });
}

export function onSettingsShow() {
  if (!built) build();
  paint();
}

const toggle = (key, label, hint) => `
  <div class="set-item">
    <div class="set-text"><b>${label}</b>${hint ? `<small>${hint}</small>` : ""}</div>
    <button type="button" class="switch" role="switch" data-pref="${key}" aria-label="${label}" aria-checked="false"><span></span></button>
  </div>`;

function build() {
  built = true;
  $("#settingsView").innerHTML = `
    <div class="page settings">
      <header class="page-head">
        <div>
          <h1>Settings</h1>
          <p class="hint">Saved on this device. Changes apply straight away.</p>
        </div>
      </header>

      <section class="set-card card-glass">
        <h3>${icon("user")}Profile</h3>
        <div class="set-profile" id="setProfile"></div>
        <div class="set-grid">
          <label>Display name <input id="setName" maxlength="32" autocomplete="name"></label>
          <label>Status <input id="setStatus" maxlength="60" placeholder="Studying, Busy, Available"></label>
        </div>
        <div class="set-actions">
          <button class="btn sm" type="button" data-act="saveQuick">Save profile</button>
          <button class="btn sm ghost" type="button" data-go="me">Photo and cover</button>
          <button class="btn sm ghost" type="button" data-act="copyId">Copy my Emarni ID</button>
        </div>
      </section>

      <section class="set-card card-glass">
        <h3>${icon("device")}Screen and appearance</h3>
        <div class="set-item" style="display:grid;gap:10px">
          <div class="set-text"><b>Color theme (17 themes)</b><small>Instant preview &amp; switching — saved on this device with zero reload.</small></div>
          <div class="seg ten" aria-label="Color theme">
            <button type="button" data-pref="theme" data-value="weather">Weather Adaptive</button>
            <button type="button" data-pref="theme" data-value="whitered">White &amp; Red</button>
            <button type="button" data-pref="theme" data-value="blackred">Black &amp; Red</button>
            <button type="button" data-pref="theme" data-value="pureblack">Pure Black OLED</button>
            <button type="button" data-pref="theme" data-value="graphite">Graphite Crimson</button>
            <button type="button" data-pref="theme" data-value="crimson">Slate &amp; Crimson</button>
            <button type="button" data-pref="theme" data-value="midnight">Midnight</button>
            <button type="button" data-pref="theme" data-value="violet">Midnight Violet</button>
            <button type="button" data-pref="theme" data-value="ocean">Ocean Blue</button>
            <button type="button" data-pref="theme" data-value="emerald">Emerald Slate</button>
            <button type="button" data-pref="theme" data-value="aurora">Aurora Glass</button>
            <button type="button" data-pref="theme" data-value="coral">Coral Sunset</button>
            <button type="button" data-pref="theme" data-value="glow">ξmarni Glow</button>
            <button type="button" data-pref="theme" data-value="minimal">Minimal White</button>
            <button type="button" data-pref="theme" data-value="cream">Warm Cream</button>
            <button type="button" data-pref="theme" data-value="contrast">High Contrast</button>
            <button type="button" data-pref="theme" data-value="custom">Custom</button>
          </div>
        </div>
        <div class="set-item">
          <div class="set-text"><b>Custom accent &amp; polarity</b><small>Used when Custom Theme is selected.</small></div>
          <div style="display:flex;align-items:center;gap:8px">
            <input type="color" id="setCustomAccent" aria-label="Custom accent color" style="width:42px;height:36px;padding:2px;cursor:pointer">
            <div class="seg" style="display:flex">
              <button type="button" data-pref="customPolarity" data-value="dark">Dark</button>
              <button type="button" data-pref="customPolarity" data-value="light">Light</button>
            </div>
          </div>
        </div>
        <div class="set-item">
          <div class="set-text"><b>Chat bubble style</b><small>Applies smoothly across private and group conversations.</small></div>
          <div class="seg tri">
            <button type="button" data-pref="bubbleStyle" data-value="rounded">Rounded</button>
            <button type="button" data-pref="bubbleStyle" data-value="sharp">Crisp</button>
            <button type="button" data-pref="bubbleStyle" data-value="pill">Pill</button>
          </div>
        </div>
        <div class="set-item">
          <div class="set-text"><b>Language / ভাষা</b><small>Switch core interface labels between English and Bangla.</small></div>
          <div class="seg">
            <button type="button" data-pref="lang" data-value="en">English</button>
            <button type="button" data-pref="lang" data-value="bn">বাংলা</button>
          </div>
        </div>
        <div class="set-item">
          <div class="set-text"><b>Screen layout</b><small>Showing now: <span id="setDevice"></span>. Auto follows the size of the window.</small></div>
          <div class="seg tri">
            <button type="button" data-pref="layout" data-value="auto">Auto</button>
            <button type="button" data-pref="layout" data-value="phone">Phone</button>
            <button type="button" data-pref="layout" data-value="desktop">Desktop</button>
          </div>
        </div>
        ${toggle("fog", "Red fog background", "The soft, slowly moving red glow behind every screen")}
        ${toggle("reduceMotion", "Reduce motion", "Turns off most animations")}
        ${toggle("compact", "Compact spacing", "Fits more on the screen")}
        ${toggle("largeText", "Larger text", "Makes text and buttons a little bigger")}
      </section>

      <section class="set-card card-glass">
        <h3>${icon("bell")}Notifications</h3>
        <div class="set-item">
          <div class="set-text"><b>Notifications on this device</b><small id="setNotifyState"></small></div>
          <button class="btn sm" type="button" data-act="notify">Turn on</button>
        </div>
        ${toggle("sound", "Sound for new messages", "A short chime when something arrives")}
        ${toggle("cards", "In-app cards", "A card at the top right when something arrives")}
        ${toggle("osNotify", "Phone and desktop notifications", "Shown when Emarni is in the background")}
        ${toggle("preview", "Show message text", "Off hides the text and shows New message")}
      </section>

      <section class="set-card card-glass">
        <h3>${icon("sparkle")}Atmosphere, location and sound</h3>
        ${toggle("envTheme", "Time and weather atmosphere", "Used by the Weather Adaptive theme: subtle shifts with the time of day and the weather.")}
        ${toggle("wxFx", "Weather visual effects", "Rain, snow, storm and mist appear only when the real weather code supports them, near the screen edges.")}
        ${toggle("wxSound", "Thunder sound", "Off by default. Soft rumble only during storms when this is enabled.")}
        <div class="set-item">
          <div class="set-text"><b>Location for weather</b><small>Shared only when you tap the button. Otherwise choose a city from the location button at the top.</small></div>
          <button class="btn sm ghost" type="button" data-act="envLocate">Use my location</button>
        </div>
        ${toggle("soundMaster", "All sounds", "Turns every sound off at once")}
        ${toggle("soundUi", "Interface sounds", "Clicks, navigation, dialogs, likes and confirmations")}
        ${toggle("soundCalls", "Call sounds", "Call connected and call ended")}
        <div class="set-actions"><button class="btn sm ghost" type="button" data-act="testSound">Test a sound</button></div>
      </section>

      <section class="set-card card-glass">
        <h3>${icon("sparkle")}Photos and voice notes</h3>
        <p class="hint">The platform uses the Realtime Database only: photos are compressed before saving and voice notes must be short. Videos and files are not accepted. A failed check shows the exact reason.</p>
        <div class="set-actions">
          <button class="btn sm ghost" type="button" data-act="testImage">Test photo record</button>
          <button class="btn sm ghost" type="button" data-act="testAudio">Test voice note</button>
          <button class="btn sm" type="button" data-act="fullCheck">Full setup check</button>
        </div>
        <ul class="diag" id="setDiag"></ul>
      </section>

      <section class="set-card card-glass">
        <h3>${icon("shield")}ξmarni Badges &amp; Membership</h3>
        <p class="hint">Badges are granted only after manual verification by Raflido Studios (BDT). Users can never self-activate a badge.</p>
        <div class="badge-tier-grid">
          <div class="badge-tier-card"><span class="xm-badge-pill vip">V Red VIP</span><b>${formatBDT(500)} / 30 days</b><small>Priority VIP badge across profile, chat &amp; feed.</small></div>
          <div class="badge-tier-card"><span class="xm-badge-pill verified">Blue Verified</span><b>${formatBDT(300)} / 30 days</b><small>Verified-style identity mark after manual review.</small></div>
          <div class="badge-tier-card"><span class="xm-badge-pill member">M Green Member</span><b>${formatBDT(150)} / 30 days</b><small>Community membership badge supporting ξmarni.</small></div>
        </div>
        <div class="set-grid" style="margin-top:8px">
          <label>Badge tier
            <select id="setBadgeTier">
              <option value="vip">Red VIP (৳500 / 30d)</option>
              <option value="verified">Blue Verified (৳300 / 30d)</option>
              <option value="member">Green Membership (৳150 / 30d)</option>
            </select>
          </label>
          <label>Payment Transaction ID <input id="setBadgeTxn" maxlength="80" placeholder="bKash / Nagad / Bank Txn ID"></label>
        </div>
        <div class="set-actions"><button class="btn sm" type="button" data-act="requestBadge">Submit badge request for manual review</button></div>
      </section>

      <section class="set-card card-glass">
        <h3>${icon("key")}Account</h3>
        <div class="set-item">
          <div class="set-text"><b>Email</b><small id="setEmail"></small></div>
        </div>
        <div class="set-actions">
          <button class="btn sm ghost" type="button" data-act="resetPw">Change password by email</button>
          <button class="btn sm ghost" type="button" data-act="exportData">Export my data</button>
          <button class="btn sm danger" type="button" data-act="deleteAccount">Delete account</button>
          <button class="btn sm danger" type="button" data-act="signout">Sign out</button>
        </div>
      </section>

      <section class="set-card card-glass">
        <h3>${icon("info")}About and data</h3>
        <div class="set-actions">
          <button class="btn sm ghost" type="button" data-go="about">About Emarni</button>
          <button class="btn sm ghost" type="button" data-act="privacy">Privacy notice</button>
          <button class="btn sm ghost" type="button" data-act="resetPrefs">Reset settings to default</button>
        </div>
      </section>
    </div>`;

  const root = $("#settingsView");
  root.addEventListener("input", event => { if (event.target.id === "setCustomAccent") { setPref("customAccent", event.target.value); setPref("theme", "custom"); } });
  root.addEventListener("click", event => {
    const seg = event.target.closest("[data-pref][data-value]");
    if (seg) { setPref(seg.dataset.pref, seg.dataset.value); if (seg.dataset.pref === "lang") applyLanguage(seg.dataset.value); return; }
    const sw = event.target.closest(".switch[data-pref]");
    if (sw) return setPref(sw.dataset.pref, !getPref(sw.dataset.pref));
    const act = event.target.closest("[data-act]");
    if (act) runAction(act.dataset.act, act);
  });
}

function paint() {
  const root = $("#settingsView");
  root.querySelectorAll("[data-pref][data-value]").forEach(b => b.classList.toggle("on", getPref(b.dataset.pref) === b.dataset.value));
  root.querySelectorAll(".switch[data-pref]").forEach(s => {
    const on = Boolean(getPref(s.dataset.pref));
    s.classList.toggle("on", on);
    s.setAttribute("aria-checked", String(on));
  });
  $("#setDevice").textContent = currentDevice() === "phone" ? "Phone" : "Desktop";
  const ca = $("#setCustomAccent"); if (ca) ca.value = getPref("customAccent") || "#F23963";
  const state = permissionState();
  $("#setNotifyState").textContent =
    state === "granted"
      ? "On"
      : state === "denied"
        ? "Blocked in the browser settings"
        : state === "unsupported"
          ? "Not supported in this browser"
          : "Off";
  const user = fb.getCurrentUser();
  $("#setEmail").textContent = user?.email || "Signed in with an Emarni ID, so there is no email on this account";
  const me = ctx?.me();
  if (me) {
    $("#setProfile").innerHTML = `${avatarHTML(me, "xl")}<div class="set-who"><b>${esc(me.displayName)}</b><small>Emarni ID ${esc(me.emarniId)}</small></div>`;
    if (document.activeElement?.id !== "setName") $("#setName").value = me.displayName || "";
    if (document.activeElement?.id !== "setStatus") $("#setStatus").value = me.status || "";
  }
}

function showDiag(rows) {
  $("#setDiag").innerHTML = rows
    .map(
      r => `<li class="diag-row ${r.ok ? "ok" : "bad"}">
        <span class="pill ${r.ok ? "green" : "red"}">${r.ok ? "OK" : "Fix"}</span>
        <div><b>${esc(r.name)}</b><small>${esc(r.message)}</small></div>
      </li>`
    )
    .join("");
}

async function runAction(name, btn) {
  try {
    if (name === "requestBadge") {
      const tier = $("#setBadgeTier")?.value || "vip";
      const txnId = ($("#setBadgeTxn")?.value || "").trim();
      const prices = { vip: 500, verified: 300, member: 150 };
      if (!txnId) return toast("Enter your payment transaction ID first.");
      await fb.submitBadgeRequest({ type: tier, amount: prices[tier] || 300, days: 30, txnId });
      $("#setBadgeTxn").value = "";
      return toast("Badge request submitted for manual admin verification.");
    }
    if (name === "saveQuick") return await saveQuick(btn);
    if (name === "copyId") {
      navigator.clipboard?.writeText(ctx.me().emarniId);
      return toast("Emarni ID copied");
    }
    if (name === "envLocate") return requestLocation();
    if (name === "testSound") return playSound("accepted", { force: true });
    if (name === "notify") {
      await enableNotifications();
      return paint();
    }
    if (name === "testImage" || name === "testAudio") {
      const kind = name.replace("test", "").toLowerCase();
      return await runTest(btn, kind);
    }
    if (name === "fullCheck") return await fullCheck(btn);
    if (name === "resetPw") return await resetPassword();
    if (name === "exportData") return await exportMyData();
    if (name === "deleteAccount") return await deleteMyAccount();
    if (name === "signout") {
      const ok = await confirmBox({
        title: "Sign out?",
        message: "Are you sure you want to sign out of ξmarni?",
        okText: "Sign out",
        cancelText: "Cancel",
        danger: true
      });
      if (!ok) return;
      await fb.signOutAccount().catch(() => {});
      return location.reload();
    }
    if (name === "privacy") return openDialog("#dlgNotice");
    if (name === "resetPrefs") {
      if (await confirmBox({ title: "Reset settings?", message: "Every setting on this device will return to default.", okText: "Reset", cancelText: "Cancel", danger: true })) {
        resetPrefs();
        toast("Settings reset");
      }
    }
  } catch (err) {
    toast(errMsg(err));
  }
}

async function saveQuick(btn) {
  const displayName = $("#setName").value.trim();
  const status = $("#setStatus").value.trim().slice(0, 60);
  if (displayName.length < 2 || displayName.length > 32) return toast("Display name must be 2 to 32 characters");
  busy(btn, true, "Saving");
  try {
    const next = await fb.saveProfile({ displayName, status });
    ctx.setMe(next);
    toast("Profile saved");
  } finally {
    busy(btn, false);
  }
}

async function runTest(btn, kind) {
  busy(btn, true, "Testing");
  showDiag([{ name: `${kind} upload`, ok: true, message: "Testing..." }]);
  try {
    const row = await checkMedia(kind);
    showDiag([row]);
    toast(row.ok ? `${kind} upload works` : `${kind} upload failed. See the reason below.`);
  } finally {
    busy(btn, false);
  }
}

// Saves a tiny test record of the given kind and removes it again.
async function checkMedia(kind) {
  const label = { image: "Photo record", audio: "Voice note record" }[kind] || "Media record";
  try {
    const row = await fb.testMediaUpload(kind);
    return { name: label, ok: true, message: row.message || "Works." };
  } catch (err) {
    return { name: label, ok: false, message: errMsg(err) };
  }
}

async function fullCheck(btn) {
  busy(btn, true, "Checking");
  showDiag([{ name: "Full setup check", ok: true, message: "Checking the database, the feed and the media records..." }]);
  try {
    const rows = await fb.runHealthCheck();
    rows.push(await checkMedia("audio"));
    showDiag(rows);
  } catch (err) {
    showDiag([{ name: "Full setup check", ok: false, message: errMsg(err) }]);
  } finally {
    busy(btn, false);
  }
}

async function resetPassword() {
  const email = fb.getCurrentUser()?.email;
  if (!email) return toast("This account has no email. Password reset works for email accounts only.");
  await fb.sendResetEmail(email);
  toast("Password reset link sent to your email");
}

function downloadJSON(filename, data) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// Personal data export: only the signed-in user's own records; other members' content excluded.
async function exportMyData() {
  const data = await fb.exportAccountData();
  downloadJSON(`emarni-export-${data.uid || "account"}.json`, data);
  toast.success("Personal data export downloaded as JSON.");
}

// Secure self-service deletion: export prompt -> password reauthentication -> explicit
// confirmation -> server/client cleanup -> Auth identity removal. Idempotent and audited.
async function deleteMyAccount() {
  const wantExport = await confirmBox({
    title: "Export your data before deletion?",
    message: "You can download a personal JSON copy now. Messages you sent to other people's groups are kept for them.",
    okText: "Download export",
    cancelText: "Continue without export",
    danger: false
  });
  if (wantExport) {
    const data = await fb.exportAccountData();
    downloadJSON(`emarni-export-${data.uid || "account"}.json`, data);
  }
  const password = await askText({
    title: "Enter your current password to continue",
    placeholder: "Current password",
    okText: "Continue"
  });
  if (!password) return;
  const ok = await confirmBox({
    title: "Delete this account permanently?",
    message: "Your profile, posts, badges and personal records will be removed and the sign-in identity deleted. This cannot be undone.",
    okText: "Delete account",
    cancelText: "Cancel",
    danger: true
  });
  if (!ok) return;
  await fb.deleteAccountSelf(password);
  toast.success("Your account has been deleted.");
  setTimeout(() => location.reload(), 900);
}
