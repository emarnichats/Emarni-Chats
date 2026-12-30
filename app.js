// Emarni: app shell. Loader, sign-in, navigation, friends, groups, notifications, and the feature modules.
import * as fb from "./firebase.js";
import { $, $$, esc, toast, busy, errMsg, avatarHTML, wireDialogs, openDialog, confirmBox } from "./ui.js";
import { icon, hydrate } from "./icons.js";
import { mountBrands } from "./brand.js";
import { setBadgeCache, badgeInlineHTML } from "./badges.js";
import { applyLanguage } from "./i18n.js?v=28";
import { initFeed, refreshFeed } from "./feed.js";
import { initMarket, refreshMarket, onMarketShow } from "./market.js";
import { initProfile, onProfileShow } from "./profile.js";
import { initCalls } from "./call.js";
import { initChat, openDm, openGroup, openNewGroup, refreshChatHead } from "./chat.js";
import { initPeople, openUser, refreshPeople } from "./people.js";
import { initMonitor, onMonitorShow } from "./monitor.js";
import { initPostbox } from "./postbox.js";
import { initPrefs, getPref } from "./prefs.js?v=9";
import { initSettings, onSettingsShow } from "./settings.js?v=15";
import { initSounds, playSound } from "./sounds.js";
import { initEnvironment } from "./environment.js?v=28";
import { initNotify, syncRooms, unreadFor, totalUnread, enableNotifications, permissionState, startBroadcasts, registerSW } from "./notify.js";


const STATE_CACHE_KEY = "emarni-state-cache-v1:";
function loadStateCache(uid) {
  try { return JSON.parse(localStorage.getItem(STATE_CACHE_KEY + uid) || "{}"); } catch { return {}; }
}
function saveStateCache(uid) {
  try {
    localStorage.setItem(STATE_CACHE_KEY + uid, JSON.stringify({
      me: S.me,
      dir: S.dir,
      friends: S.friends,
      groups: S.groups
    }));
  } catch {}
}

const S = {
  me: null,
  isAdmin: false,
  booted: null,
  bootAt: Date.now(),
  dir: {}, // emarniId -> public profile
  byUid: {}, // uid -> public profile
  friends: {}, // uid -> { status }
  sent: {}, // uid -> request I sent
  requests: {}, // uid -> request sent to me
  groups: {}, // gid -> { name, color }
  unsubs: []
};

// ---------- Loader ----------
const SPLASH_LINES = ["Warming up", "Securing your connection", "Syncing chats and friends", "Almost there"];
const SPLASH_SHOWN_KEY = "emarni-splash-shown-v1";
let splashTimer = 0;
let splashRotating = false;

// Repeat reloads inside the same tab skip the loader entirely; the page simply refreshes.
function splashWasShown() {
  try { return sessionStorage.getItem(SPLASH_SHOWN_KEY) === "1"; } catch { return false; }
}
function markSplashShown() {
  try { sessionStorage.setItem(SPLASH_SHOWN_KEY, "1"); } catch { /* storage unavailable */ }
}
const RAIL_KEY = "emarni-rail-collapsed-v1";

function paintRailState(collapsed) {
  document.documentElement.classList.toggle("rail-collapsed", collapsed);
  const button = $("#railToggle");
  if (!button) return;
  const label = collapsed ? "Expand sidebar" : "Collapse sidebar";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.setAttribute("aria-expanded", String(!collapsed));
  const text = button.querySelector("span");
  if (text) text.textContent = collapsed ? "Expand" : "Collapse";
}

function initRail() {
  let collapsed = false;
  try { collapsed = localStorage.getItem(RAIL_KEY) === "1"; } catch { /* storage may be unavailable */ }
  paintRailState(collapsed);
  $("#railToggle")?.addEventListener("click", () => {
    collapsed = !document.documentElement.classList.contains("rail-collapsed");
    paintRailState(collapsed);
    try { localStorage.setItem(RAIL_KEY, collapsed ? "1" : "0"); } catch { /* keep the current-session state */ }
  });
}

function buildBrand() {
  const el = $("#brand");
  if (!el || el.querySelector(".xm-xi-glide")) return;
  el.classList.add("splash-wordmark-stage");
  el.innerHTML = `<span class="xm-xi-glide"><img src="assets/xmarni-xi-white.png" alt="ξ"></span><span class="xm-marni-reveal">marni</span>`;
}

function startSplash() {
  if (splashRotating) return;
  splashRotating = true;
  let i = 0;
  splashTimer = setInterval(() => {
    i = (i + 1) % SPLASH_LINES.length;
    const el = $("#splashMsg");
    if (!el) return;
    el.classList.remove("swap");
    void el.offsetWidth;
    el.textContent = SPLASH_LINES[i];
    el.classList.add("swap");
  }, 950);
}

// Fast boot: the loader stays on screen at most about one second, and disappears
// as soon as the app is ready. Repeat reloads skip it via sessionStorage.
function hideSplash() {
  clearInterval(splashTimer);
  splashRotating = false;
  markSplashShown();
  const el = $("#splash");
  if (el) el.classList.add("done");
}

// ---------- Views ----------
function showAuth() {
  $("#appView").classList.add("hidden");
  $("#authView").classList.remove("hidden");
}

function showApp() {
  $("#authView").classList.add("hidden");
  $("#appView").classList.remove("hidden");
}

const LAST_VIEW_KEY = "emarni-last-view-v1";
const VALID_VIEWS = ["chats", "feed", "adopt", "ads", "me", "settings", "about", "monitor"];

function saveActiveView(view) {
  if (!VALID_VIEWS.includes(view)) return;
  try { sessionStorage.setItem(LAST_VIEW_KEY, view); } catch {}
  try { history.replaceState(null, "", `#view=${view}`); } catch {}
}

function getSavedView() {
  try {
    const m = location.hash.match(/view=([a-z]+)/i);
    if (m && VALID_VIEWS.includes(m[1])) return m[1];
    const saved = sessionStorage.getItem(LAST_VIEW_KEY);
    if (saved && VALID_VIEWS.includes(saved)) return saved;
  } catch {}
  return "chats";
}

function go(view) {
  if (!VALID_VIEWS.includes(view)) view = "chats";
  saveActiveView(view);
  $$("[data-nav]").forEach(btn => btn.classList.toggle("on", btn.dataset.nav === view));
  $$("[data-view]").forEach(section => section.classList.toggle("on", section.dataset.view === view));
  if (view === "me") onProfileShow();
  if (view === "adopt" || view === "ads") onMarketShow(view);
  if (view === "monitor") onMonitorShow();
  if (view === "settings") onSettingsShow();
}

// ---------- Sign in and register ----------
let authMode = "login";

function setAuthMode(mode) {
  authMode = mode;
  const reg = mode === "register";
  $$("[data-mode]").forEach(btn => btn.classList.toggle("on", btn.dataset.mode === mode));
  $("#fName").classList.toggle("hidden", !reg);
  $("#fEmail").classList.toggle("hidden", !reg);
  $("#fPassConfirm").classList.toggle("hidden", !reg);
  if (!reg) $("#fPassConfirm").value = "";
  $("#fLogin").classList.toggle("hidden", reg);
  $("#forgot").classList.toggle("hidden", reg);
  $("#authTitle").textContent = reg ? "Create your account" : "Welcome back";
  $("#authHint").textContent = reg ? "You get an Emarni ID automatically." : "Sign in with your email or Emarni ID.";
  $("#authBtn").textContent = reg ? "Create account" : "Sign in";
  $("#fPass").autocomplete = reg ? "new-password" : "current-password";
  $("#authErr").textContent = "";
}

async function submitAuth(event) {
  event.preventDefault();
  const errorBox = $("#authErr");
  errorBox.textContent = "";
  const btn = $("#authBtn");
  busy(btn, true, "Please wait");
  try {
    const password = $("#fPass").value;
    if (authMode === "register") {
      const name = $("#fName").value.trim();
      const email = $("#fEmail").value.trim();
      if (name.length < 2) throw new Error("Enter your name (2 or more characters).");
      if (!email.includes("@")) throw new Error("Enter a valid email address.");
      if (password.length < 6) throw new Error("Password must be at least 6 characters.");
      const confirmPass = $("#fPassConfirm").value;
      if (!confirmPass) throw new Error("Please confirm your password.");
      if (password !== confirmPass) throw new Error("Passwords do not match. Please check and try again.");
      const user = await fb.registerAccount({ email, password, displayName: name });
      showVerifyScreen(user.email || email, 60);
      toast("Verification link sent! Please check your email.");
    } else {
      await fb.signInAccount($("#fLogin").value, password);
    }
  } catch (err) {
    errorBox.textContent = err.code === "auth/invalid-credential" ? "Wrong login or password." : errMsg(err);
    playSound("loginFail");
  } finally {
    busy(btn, false);
  }
}


let verifyResendTimer = 0;

function stopVerifyTimer() {
  clearInterval(verifyResendTimer);
  verifyResendTimer = 0;
}

function showVerifyScreen(email, resendAfterSec = 60) {
  stopVerifyTimer();
  showAuth();
  $("#authForm")?.classList.add("hidden");
  $("#verifyForm")?.classList.remove("hidden");
  const hint = $("#verifyHint");
  if (hint) {
    hint.textContent = `We sent a verification link to ${email || "your email"}. Click the link in your inbox (or Spam folder), then tap "I've verified my email".`;
  }
  const errBox = $("#verifyErr");
  if (errBox) errBox.textContent = "";

  let cd = resendAfterSec;
  const btn = $("#otpResend");
  if (btn) {
    const paintCd = () => {
      if (cd > 0) {
        btn.disabled = true;
        btn.textContent = `Resend email in ${cd}s`;
        cd -= 1;
      } else {
        clearInterval(verifyResendTimer);
        btn.disabled = false;
        btn.textContent = "Resend verification email";
      }
    };
    paintCd();
    verifyResendTimer = setInterval(paintCd, 1000);
  }
}

function hideVerifyScreen() {
  stopVerifyTimer();
  $("#verifyForm")?.classList.add("hidden");
  $("#authForm")?.classList.remove("hidden");
}

async function submitVerifyCheck(event) {
  event.preventDefault();
  const errBox = $("#verifyErr");
  if (errBox) errBox.textContent = "";
  const btn = $("#verifyBtn");
  busy(btn, true, "Checking");
  try {
    const res = await fb.checkEmailVerified();
    if (!res.verified) {
      if (errBox) errBox.textContent = "Email not verified yet. Please click the link we sent to your inbox, then try again.";
      playSound("loginFail");
      return;
    }
    hideVerifyScreen();
    S.booted = res.user.uid;
    await enter(res.user);
    playSound("loginOk");
    toast("Email verified! Welcome to ξmarni.");
  } catch (err) {
    if (errBox) errBox.textContent = errMsg(err);
  } finally {
    busy(btn, false);
  }
}

async function resendVerification() {
  const errBox = $("#verifyErr");
  if (errBox) errBox.textContent = "";
  const btn = $("#otpResend");
  if (btn) btn.disabled = true;
  try {
    const res = await fb.resendVerificationEmail();
    if (res.alreadyVerified) {
      hideVerifyScreen();
      toast("Your email is already verified! Signing you in...");
      location.reload();
      return;
    }
    toast("Verification email sent again. Check your inbox or Spam folder.");
    const u = fb.getCurrentUser();
    showVerifyScreen(u?.email || "", 60);
  } catch (err) {
    if (errBox) errBox.textContent = errMsg(err);
    if (btn) btn.disabled = false;
  }
}

async function backFromVerify() {
  hideVerifyScreen();
  await fb.signOutAccount().catch(() => {});
  setAuthMode("login");
}

async function forgotPassword() {
  const email = $("#fLogin").value.trim();
  if (!email.includes("@")) return toast("Type your email above first");
  try {
    await fb.sendResetEmail(email);
    toast("Reset link sent to your email");
  } catch (err) {
    toast(errMsg(err));
  }
}

// ---------- Relationships ----------
function friendUids() {
  return Object.keys(S.friends).filter(uid => S.friends[uid]?.status === "accepted");
}

function friendProfiles() {
  return friendUids()
    .map(uid => S.byUid[uid])
    .filter(Boolean)
    .sort((a, b) => a.displayName.localeCompare(b.displayName));
}

// How I relate to another user: me, friend, incoming request, request I sent, or none.
function relation(uid) {
  if (uid === S.me?.uid) return "me";
  if (S.friends[uid]?.status === "accepted") return "friend";
  if (S.requests[uid]?.status === "pending") return "incoming";
  if (S.sent[uid]?.status === "pending") return "sent";
  return "none";
}

// ---------- Entering the app ----------
async function enter(user) {
  const cached = loadStateCache(user.uid);
  if (cached.me?.uid === user.uid) {
    S.me = cached.me;
    S.dir = cached.dir || {};
    S.byUid = {};
    Object.values(S.dir).forEach(p => { if (p?.uid) S.byUid[p.uid] = p; });
    S.friends = cached.friends || {};
    S.groups = cached.groups || {};
  } else {
    S.me = {
      uid: user.uid,
      displayName: user.displayName || (user.email || "User").split("@")[0],
      emarniId: "loading...",
      photoURL: user.photoURL || ""
    };
  }
  showApp();
  hideSplash();
  try { const rv = getSavedView(); if (rv && rv !== "chats") go(rv); } catch {}
  watchLists(user.uid);

  // Sync profile and admin role in background without blocking the UI.
  fb.ensureUserProfile(user).then(profile => {
    S.me = profile;
    saveStateCache(user.uid);
    renderMe();
    refreshFeed();
  }).catch(() => {});
  fb.syncAccount(user).catch(() => {});
  fb.checkAdmin(user).then(res => {
    S.isAdmin = res === "ok";
    $("#adminNav").hidden = !S.isAdmin;
    $("#monitorBtn").hidden = !S.isAdmin;
  }).catch(() => {});

  // Reliable presence: online flag + last-seen, with an automatic offline record on disconnect.
  try {
    fb.establishPresence();
    setInterval(() => fb.heartbeatPresence(), 60000);
  } catch { /* presence is best-effort */ }

  const ctx = {
    me: () => S.me,
    dir: () => S.dir,
    author: uid => S.byUid[uid] || null,
    isAdmin: () => S.isAdmin,
    friendIds: friendUids,
    relation,
    openUser,
    go,
    setMe: profile => {
      S.me = profile;
      renderMe();
      refreshFeed();
    }
  };
  initFeed(ctx);
  initMarket(ctx);
  initProfile(ctx);
  initChat({
    me: ctx.me,
    byUid: uid => S.byUid[uid] || null,
    friends: friendProfiles,
    groupColor: gid => S.groups[gid]?.color || "#ef4444",
    openUser
  });
  initCalls(ctx);
  initPeople(ctx);
  initMonitor(ctx);
  initPostbox(ctx);
  initSettings(ctx);
  initNotify(ctx, refreshBadges);
  startBroadcasts();
  S.unsubs.push(fb.watchAllBadges(all => { setBadgeCache(all); try { renderMe?.(); renderFriends?.(); refreshBadges?.(); refreshChatHead?.(); refreshPeople?.(); refreshFeed?.(); } catch {} }, () => {}));
  go("chats");
  renderMe();
  paintNotifyButton();

  fb.needsNotice().then(need => { if (need) openDialog("#dlgNotice"); }).catch(() => {});
}

function watchLists(uid) {
  S.unsubs.push(
    fb.watchUserDirectory(dir => {
      S.dir = dir;
      S.byUid = {};
      saveStateCache(uid);
      Object.values(dir).forEach(profile => {
        if (profile?.uid) S.byUid[profile.uid] = profile;
      });
      renderMe();
      renderFriends();
      renderGroups();
      refreshFeed();
      refreshMarket();
      refreshChatHead();
      refreshPeople();
      syncRoomsNow();
    })
  );
  S.unsubs.push(
    fb.watchFriendships(uid, friends => {
      S.friends = friends;
      saveStateCache(uid);
      renderFriends();
      refreshPeople();
      refreshFeed();
      syncRoomsNow();
    })
  );
  S.unsubs.push(
    fb.watchSentRequests(uid, sent => {
      S.sent = sent;
      refreshPeople();
    })
  );
  S.unsubs.push(
    fb.watchIncomingRequests(uid, requests => {
      S.requests = requests;
      renderRequests();
      refreshPeople();
    })
  );
  S.unsubs.push(
    fb.watchUserGroups(uid, groups => {
      S.groups = groups;
      saveStateCache(uid);
      renderGroups();
      refreshChatHead();
      syncRoomsNow();
    })
  );
}

// Every friend conversation and group is watched for new messages, so notifications work in any chat.
function syncRoomsNow() {
  if (!S.me) return;
  const rooms = [];
  friendUids().forEach(uid => {
    const id = fb.roomIdFor(S.me.uid, uid);
    rooms.push({
      key: `dm:${id}`,
      kind: "dm",
      id,
      uid,
      title: S.byUid[uid]?.displayName || "Friend",
      open: () => {
        go("chats");
        openDm(uid);
      }
    });
  });
  Object.entries(S.groups).forEach(([gid, g]) => {
    rooms.push({
      key: `group:${gid}`,
      kind: "group",
      id: gid,
      title: g.name || "Group",
      open: () => {
        go("chats");
        openGroup(gid, g.name || "Group");
      }
    });
  });
  syncRooms(rooms).catch(() => {});
}

// Called when unread counts change.
function refreshBadges() {
  renderFriends();
  renderGroups();
  updateNavBadge();
}

function updateNavBadge() {
  const n = totalUnread();
  const badge = $("#chatsBadge");
  badge.textContent = n > 99 ? "99+" : String(n);
  badge.classList.toggle("hidden", n === 0);
}

function paintNotifyButton() {
  const state = permissionState();
  const btn = $("#notifyBtn");
  btn.classList.toggle("on", state === "granted");
  btn.title =
    state === "granted"
      ? "Notifications are on"
      : state === "denied"
        ? "Notifications are blocked. Allow them in the browser settings."
        : "Turn on notifications";
}

// ---------- Side panel rendering ----------
function renderMe() {
  const p = S.me;
  if (!p) return;
  $("#meBox").innerHTML = `${avatarHTML(p)}
    <div class="me-info">
      <b>${esc(p.displayName)}${badgeInlineHTML(p.uid || S.me?.uid)}</b>
      <button class="copy-id" id="copyId" type="button" title="Copy your Emarni ID">${esc(p.emarniId)} ${icon("copy")}</button>
    </div>`;
  $("#copyId").addEventListener("click", () => {
    navigator.clipboard?.writeText(p.emarniId);
    toast("Emarni ID copied");
  });
}

function renderRequests() {
  const pending = Object.entries(S.requests).filter(([, req]) => req?.status === "pending");
  $("#reqWrap").classList.toggle("hidden", pending.length === 0);
  $("#reqList").innerHTML = pending
    .map(
      ([uid, req]) => `<li class="item">
        <div class="grow"><b>${esc(req.fromName)}</b><small>${esc(req.fromEmarniId)}</small></div>
        <button class="btn sm" type="button" data-req="accept" data-uid="${esc(uid)}">Accept</button>
        <button class="btn sm ghost" type="button" data-req="decline" data-uid="${esc(uid)}">Decline</button>
      </li>`
    )
    .join("");
}

const badgeHTML = n => (n ? `<span class="ubadge">${n > 99 ? "99+" : n}</span>` : "");

function renderGroups() {
  const entries = Object.entries(S.groups).sort((a, b) => String(a[1].name).localeCompare(String(b[1].name)));
  $("#groupList").innerHTML = entries.length
    ? entries
        .map(
          ([gid, g]) => `<li class="item" data-gid="${esc(gid)}">
            <span class="dot" style="background:${esc(g.color || "#ef4444")}"></span>
            <div class="grow"><b>${esc(g.name)}</b><small>Group chat</small></div>
            ${badgeHTML(unreadFor(`group:${gid}`))}
          </li>`
        )
        .join("")
    : `<li class="none">No groups yet</li>`;
  updateNavBadge();
}

function renderFriends() {
  const list = friendProfiles();
  const me = S.me?.uid;
  $("#friendList").innerHTML = list.length
    ? list
        .map(
          p => `<li class="item" data-uid="${esc(p.uid)}">
            ${avatarHTML(p, "sm")}
            <div class="grow"><b>${esc(p.displayName)}${badgeInlineHTML(p.uid || S.me?.uid)}</b><small>${esc(p.status || p.emarniId)}</small></div>
            ${badgeHTML(unreadFor(`dm:${fb.roomIdFor(me, p.uid)}`))}
          </li>`
        )
        .join("")
    : `<li class="none">No friends yet. Search for people above to add them.</li>`;
}

// ---------- Wiring ----------
function wire() {
  $$("[data-mode]").forEach(btn => btn.addEventListener("click", () => setAuthMode(btn.dataset.mode)));
  $("#authForm").addEventListener("submit", submitAuth);
  $("#verifyForm")?.addEventListener("submit", submitVerifyCheck);
  $("#otpResend")?.addEventListener("click", resendVerification);
  $("#verifyBack")?.addEventListener("click", backFromVerify);
  $("#forgot").addEventListener("click", forgotPassword);

  $$("[data-nav]").forEach(btn => btn.addEventListener("click", () => go(btn.dataset.nav)));
  // Any element with data-go (for example the About link on the profile) opens that view.
  document.addEventListener("click", event => {
    const target = event.target.closest("[data-go]");
    if (target) go(target.dataset.go);
  });
  $$("[data-signout]").forEach(btn =>
    btn.addEventListener("click", async () => {
      const ok = await confirmBox({
        title: "Sign out?",
        message: "Are you sure you want to sign out of ξmarni?",
        okText: "Sign out",
        cancelText: "Cancel",
        danger: true
      });
      if (!ok) return;
      await fb.signOutAccount().catch(() => {});
      location.reload();
    })
  );
  $("#adminNav").addEventListener("click", () => {
    location.href = "admin.html";
  });
  $("#monitorBtn").addEventListener("click", () => go("monitor"));
  $("#settingsBtn").addEventListener("click", () => go("settings"));

  $("#notifyBtn").addEventListener("click", async () => {
    if (permissionState() === "granted") return toast("Notifications are already on");
    await enableNotifications();
    paintNotifyButton();
  });

  $("#reqList").addEventListener("click", async event => {
    const btn = event.target.closest("[data-req]");
    if (!btn) return;
    try {
      await fb.respondFriendRequest(btn.dataset.uid, btn.dataset.req === "accept");
      playSound(btn.dataset.req === "accept" ? "accepted" : "click");
      toast(btn.dataset.req === "accept" ? "Friend added" : "Request declined");
    } catch (err) {
      toast(errMsg(err));
    }
  });

  $("#friendList").addEventListener("click", event => {
    const row = event.target.closest("[data-uid]");
    if (row) openUser(row.dataset.uid);
  });
  $("#groupList").addEventListener("click", event => {
    const row = event.target.closest("[data-gid]");
    if (row) openGroup(row.dataset.gid, S.groups[row.dataset.gid]?.name || "Group");
  });
  $("#newGroup").addEventListener("click", openNewGroup);

  $("#noticeOk").addEventListener("click", async () => {
    const btn = $("#noticeOk");
    busy(btn, true, "Saving");
    try {
      await fb.acknowledgeNotice();
      $("#dlgNotice").close();
    } catch (err) {
      toast(errMsg(err));
    } finally {
      busy(btn, false);
    }
  });

  wireDialogs();
}

// ---------- Boot ----------
function boot() {
  registerSW();
  initPrefs();
  // Restore the chosen UI language (preference store first, legacy localStorage key second).
  const savedLang = getPref("lang") || (() => { try { return localStorage.getItem("emarni-lang"); } catch { return null; } })();
  if (savedLang) applyLanguage(savedLang);
  // Global connectivity banners; listeners only fire on state changes, not on load.
  window.addEventListener("online", () => toast.network(true));
  window.addEventListener("offline", () => toast.network(false));
  initRail();
  initSounds();
  initEnvironment();
  buildBrand();
  if (splashWasShown()) {
    // Reload inside the same tab: drop the loader immediately, no repeat splash.
    document.documentElement.classList.add("splash-skip");
    const el = $("#splash");
    if (el) el.classList.add("done");
  } else {
    startSplash();
  }
  hydrate();
  mountBrands();
  wire();
  // Safety cap: never trap the user on the loader if the network or auth is slow.
  setTimeout(() => {
    const el = $("#splash");
    if (el && !el.classList.contains("done")) {
      clearInterval(splashTimer);
      el.classList.add("done");
      markSplashShown();
    }
  }, 500);
  fb.watchAuth(async user => {
    if (!user) {
      S.booted = null;
      showAuth();
      hideSplash();
      return;
    }
    if (fb.needsEmailVerification(user)) {
      S.booted = null;
      showVerifyScreen(user.email || "", 0);
      hideSplash();
      return;
    }
    if (!user.emailVerified) {
      const hasProfile = await fb.hasUserProfile(user.uid);
      if (!hasProfile) {
        fb.markNeedsVerification(user.uid);
        S.booted = null;
        showVerifyScreen(user.email || "", 0);
        hideSplash();
        return;
      }
    }
    if (S.booted === user.uid) return;
    S.booted = user.uid;
    try {
      await enter(user);
      playSound("loginOk");
    } catch (err) {
      toast(errMsg(err));
      S.booted = null;
      showAuth();
    }
    hideSplash();
  });
}

boot();
