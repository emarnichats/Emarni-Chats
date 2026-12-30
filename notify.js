// Notifications: new messages and calls, unread counts, a short sound, in-app cards,
// a grouped Notification Center (chat / calls / pets / ads / system), and browser
// or phone OS notifications with Accept/Decline call actions.
import * as fb from "./firebase.js";
import { $, esc, toast } from "./ui.js";
import { icon } from "./icons.js";
import { playSound } from "./sounds.js";
import { getPref } from "./prefs.js?v=9";

let ctx = null;
let onChange = () => {};
let activeKey = null;
const listeners = new Map(); // room key -> unsubscribe
const unread = {}; // room key -> count
const seen = new Set(); // message ids already handled
const bootAt = Date.now();
let lastPing = 0;

export function registerSW() {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register("sw.js?v=27", { updateViaCache: "none" }).catch(() => null);
}

export function initNotify(context, changed) {
  ctx = context;
  onChange = changed || (() => {});
  registerSW();
  initCenter();
}

// ---------- Notification Center (persistent, grouped by source) ----------
const CENTER_KEY = "emarni-center-v1";
const CATS = {
  chat: { label: "Chat", icon: "chat" },
  call: { label: "Calls", icon: "phone" },
  pet: { label: "Pets", icon: "paw" },
  ad: { label: "Ads", icon: "megaphone" },
  system: { label: "System", icon: "megaphone" }
};
let centerItems = [];
let centerFilter = "all";

function uid() {
  return ctx?.me()?.uid || "anon";
}
function loadCenter() {
  try {
    const all = JSON.parse(localStorage.getItem(CENTER_KEY) || "{}");
    centerItems = Array.isArray(all[uid()]) ? all[uid()] : [];
  } catch { centerItems = []; }
}
function saveCenter() {
  try {
    const all = JSON.parse(localStorage.getItem(CENTER_KEY) || "{}");
    all[uid()] = centerItems.slice(0, 80);
    localStorage.setItem(CENTER_KEY, JSON.stringify(all));
  } catch { /* storage unavailable */ }
}

export function pushNotify({ cat = "system", title = "Emarni", body = "", action = null }) {
  loadCenter();
  const item = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    cat: CATS[cat] ? cat : "system",
    title: String(title || "Emarni").slice(0, 80),
    body: String(body || "").slice(0, 220),
    time: Date.now(),
    read: false,
    action
  };
  centerItems.unshift(item);
  centerItems = centerItems.slice(0, 80);
  saveCenter();
  renderCenter();
  updateCenterBadge();
}

function centerUnread() {
  return centerItems.filter(n => !n.read).length;
}
function updateCenterBadge() {
  const badge = $("#centerBadge");
  if (!badge) return;
  const n = centerUnread();
  badge.textContent = n > 99 ? "99+" : String(n);
  badge.classList.toggle("hidden", n === 0);
}

function fmtTime(ts) {
  const s = (Date.now() - Number(ts || Date.now())) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return new Date(Number(ts)).toLocaleDateString([], { day: "numeric", month: "short" });
}

function renderCenter() {
  const list = $("#cpList");
  if (!list) return;
  const items = centerFilter === "all" ? centerItems : centerItems.filter(n => n.cat === centerFilter);
  const unreadTotal = centerUnread();
  const count = $("#cpCount");
  if (count) count.textContent = unreadTotal ? `${unreadTotal} unread` : "You are all caught up";
  list.innerHTML = items.length
    ? items.map(n => {
        const meta = CATS[n.cat] || CATS.system;
        return `<li>
          <button class="cp-item ${n.read ? "" : "unread"}" type="button" data-id="${esc(n.id)}">
            <span class="cp-ic">${icon(meta.icon)}</span>
            <span class="cp-txt">
              <b>${esc(n.title)}</b>
              ${n.body ? `<p>${esc(n.body)}</p>` : ""}
              <span class="cp-time">${esc(meta.label)} · ${fmtTime(n.time)}</span>
            </span>
          </button>
        </li>`;
      }).join("")
    : `<li class="cp-empty">No notifications here yet.<br>New chats, calls, pet requests and ad updates will appear in their own groups.</li>`;
}

function openCenter(open) {
  const panel = $("#centerPanel");
  const scrim = $("#cpScrim");
  if (!panel) return;
  panel.classList.toggle("open", open);
  if (scrim) scrim.hidden = !open;
  if (open) {
    renderCenter();
    panel.querySelector(".cp-item")?.focus?.();
  }
}

function initCenter() {
  loadCenter();
  const btn = $("#centerBtn");
  const close = $("#cpClose");
  const scrim = $("#cpScrim");
  if (btn) btn.addEventListener("click", () => openCenter(!$("#centerPanel").classList.contains("open")));
  if (close) close.addEventListener("click", () => openCenter(false));
  if (scrim) scrim.addEventListener("click", () => openCenter(false));

  const filters = $("#cpFilters");
  if (filters) filters.addEventListener("click", event => {
    const chip = event.target.closest("[data-cat]");
    if (!chip) return;
    centerFilter = chip.dataset.cat;
    filters.querySelectorAll(".chip").forEach(c => c.classList.toggle("on", c === chip));
    renderCenter();
  });

  const readAll = $("#cpReadAll");
  if (readAll) readAll.addEventListener("click", () => {
    centerItems.forEach(n => { n.read = true; });
    saveCenter();
    renderCenter();
    updateCenterBadge();
  });

  const list = $("#cpList");
  if (list) list.addEventListener("click", event => {
    const row = event.target.closest(".cp-item");
    if (!row) return;
    const item = centerItems.find(n => n.id === row.dataset.id);
    if (!item) return;
    item.read = true;
    saveCenter();
    renderCenter();
    updateCenterBadge();
    if (item.action?.view && ctx?.go) ctx.go(item.action.view);
    openCenter(false);
  });

  updateCenterBadge();
}

// Admin announcements and targeted system notices delivered to userNotifications/<uid>.
let broadcastOff = null;
export function startBroadcasts() {
  const me = ctx?.me()?.uid;
  if (!me || broadcastOff) return;
  broadcastOff = fb.watchMyNotifications(
    me,
    list => {
      list.forEach(n => {
        const key = `bc:${n.id}`;
        if (n.read || seen.has(key)) return;
        seen.add(key);
        card(n.title, n.body || "", "megaphone", () => {
          fb.markMyNotificationRead(n.id).catch(() => {});
        });
        pushNotify({ cat: "system", title: n.title, body: n.body || "", action: { view: "me" } });
        if (getPref("sound") && Date.now() - lastPing > 800) {
          playSound("receive");
          lastPing = Date.now();
        }
        if (getPref("osNotify")) {
          osNotify(n.title, n.body || "", `bc-${n.id}`, { data: { kind: "system" } });
        }
      });
    },
    () => {}
  );
}

export function stopBroadcasts() {
  broadcastOff?.();
  broadcastOff = null;
}

export function permissionState() {
  if (window.EmarniNative && typeof window.EmarniNative.notificationPermission === "function") {
    return window.EmarniNative.notificationPermission();
  }
  if (!("Notification" in window)) return "unsupported";
  return Notification.permission;
}

// Asks for permission. Must be called from a button tap.
export async function enableNotifications() {
  // Native Android app: drive the system POST_NOTIFICATIONS permission through the bridge.
  if (window.EmarniNative && typeof window.EmarniNative.requestNotificationPermission === "function") {
    window.EmarniNative.requestNotificationPermission();
    for (let i = 0; i < 20; i += 1) {
      await new Promise(resolve => setTimeout(resolve, 200));
      const state = permissionState();
      if (state === "granted" || state === "denied") break;
    }
    if (permissionState() === "granted") {
      toast("Notifications are ON! Sending a test notification...");
      await osNotify("EMARNI Notifications Active", "You will now get message and call alerts on this device.", "xm-test", { force: true });
    } else {
      toast("Notifications were blocked. Allow them in app settings.");
    }
    onChange();
    return permissionState() === "granted";
  }
  if (!("Notification" in window)) {
    toast("Notifications are not supported in this browser. Use Chrome, Edge, Firefox or the EMARNI app.");
    return false;
  }
  const result = await Notification.requestPermission();
  if (result === "granted") {
    toast("Notifications are ON! Sending a test notification...");
    await osNotify("EMARNI Notifications Active", "You will now get message and call alerts on this device.", "xm-test", { force: true });
  } else {
    toast("Notifications were blocked. Allow them in browser site settings.");
  }
  onChange();
  return result === "granted";
}

// Attach message listeners for ALL rooms immediately in parallel (no blocking loop).
export async function syncRooms(rooms) {
  const me = ctx?.me()?.uid;
  if (!me) return;
  const wanted = new Set(rooms.map(room => room.key));
  listeners.forEach((off, key) => {
    if (!wanted.has(key)) {
      try { off(); } catch {}
      listeners.delete(key);
    }
  });
  for (const room of rooms) {
    if (listeners.has(room.key)) continue;
    listen(room, me);
  }
}

function listen(room, me) {
  const path = room.kind === "dm" ? `privateRooms/${room.id}/messages` : `groupMessages/${room.id}`;
  const q = fb.query(fb.ref(fb.db, path), fb.orderByChild("createdAt"), fb.limitToLast(1));
  const off = fb.onChildAdded(q, snap => handle(room, snap.key, snap.val(), me), () => {});
  listeners.set(room.key, off);
}

function handle(room, id, msg, me) {
  if (!msg || msg.uid === me || seen.has(id)) return;
  if (Number(msg.createdAt) < bootAt - 5000) return; // old history, not a new message
  seen.add(id);
  const focusedHere = activeKey === room.key && !document.hidden && document.hasFocus();
  if (focusedHere) return;

  unread[room.key] = (unread[room.key] || 0) + 1;
  onChange();

  const sender = msg.senderName || "Emarni";
  const title = room.kind === "group" ? room.title : sender;
  const body = room.kind === "group" ? `${sender}: ${preview(msg)}` : preview(msg);
  pushNotify({ cat: "chat", title, body, action: { view: "chats" } });
  if (getPref("sound") && Date.now() - lastPing > 800) {
    playSound("receive");
    lastPing = Date.now();
  }
  if (getPref("cards")) card(title, body, "chat", room.open);
  if (getPref("osNotify")) {
    osNotify(title, body, room.key, {
      data: { kind: "chat", roomKey: room.key, roomType: room.kind, uid: room.uid || "", gid: room.id || "" }
    });
  }
}

function preview(m) {
  if (!getPref("preview")) return "New message";
  if (m.type === "image") return "Photo";
  if (m.type === "video") return "Video";
  if (m.type === "audio") return "Voice message";
  if (m.type && m.type !== "text") return `File: ${m.fileName || "file"}`;
  return String(m.text || "").slice(0, 120);
}

// Announces an incoming call with OS notification + Accept/Decline buttons.
export function notifyIncoming(invite, rid = "") {
  const kind = invite.type === "video" ? "video call" : "audio call";
  const who = invite.fromName || "Someone";
  pushNotify({ cat: "call", title: `${who} is calling`, body: `Incoming ${kind}`, action: { view: "chats" } });
  if (getPref("cards")) card(`${who} is calling`, `Incoming ${kind}`, "phone", null);
  if (getPref("osNotify")) {
    osNotify(`Incoming ${kind}`, `${who} is calling you on ξmarni`, `call-${rid || invite.from}`, {
      requireInteraction: true,
      vibrate: [400, 200, 400, 200, 400],
      actions: rid
        ? [
            { action: "accept", title: "Accept" },
            { action: "decline", title: "Decline" }
          ]
        : [],
      data: { kind: "call", rid, from: invite.from, type: invite.type }
    });
  }
}

export function notifyMissed(invite) {
  const kind = invite.type === "video" ? "video" : "audio";
  const who = invite.fromName || "someone";
  pushNotify({ cat: "call", title: "Missed call", body: `From ${who} (${kind} call)`, action: { view: "chats" } });
  if (getPref("cards")) card(`Missed ${kind} call`, `From ${who}`, "phone", null);
  if (getPref("osNotify")) {
    osNotify(`Missed ${kind} call`, `From ${who}`, `missed-${invite.from}`, {
      data: { kind: "missed" }
    });
  }
}

export function setActiveRoom(key) {
  activeKey = key;
}

export function markRead(key) {
  if (unread[key]) {
    delete unread[key];
    onChange();
  }
}

export function unreadFor(key) {
  return unread[key] || 0;
}

export function totalUnread() {
  return Object.values(unread).reduce((sum, n) => sum + n, 0);
}

// In-app floating card at the top right. Clicking it opens the conversation.
function card(title, body, iconName, onClick) {
  const stack = $("#noticeStack");
  if (!stack) return;
  const el = document.createElement("button");
  el.type = "button";
  el.className = "ncard";
  el.innerHTML = `<span class="nc-ic">${icon(iconName)}</span><span class="nc-txt"><b>${esc(title)}</b><small>${esc(body)}</small></span>`;
  el.addEventListener("click", () => {
    el.remove();
    onClick?.();
  });
  stack.appendChild(el);
  while (stack.children.length > 4) stack.firstElementChild.remove();
  setTimeout(() => el.classList.add("out"), 5200);
  setTimeout(() => el.remove(), 5700);
}

// Browser, service-worker or native phone OS notification.
// FIXED: previously had `if (!document.hidden || !document.hasFocus()) return;` which blocked
// ALL notifications. The Android WebView has no Notification constructor/service-worker push,
// so calls are routed to the native EmarniNative bridge which renders real FCM/OS notifications.
async function osNotify(title, body, tag, extra = {}) {
  if (window.EmarniNative && typeof window.EmarniNative.notify === "function") {
    try {
      window.EmarniNative.notify(title, JSON.stringify({
        body,
        tag,
        requireInteraction: Boolean(extra.requireInteraction),
        actions: Array.isArray(extra.actions) ? extra.actions : [],
        data: extra.data || {}
      }));
    } catch { /* ignore */ }
    return;
  }
  if (!("Notification" in window)) return;
  if (Notification.permission !== "granted") return;
  if (!extra.force && !document.hidden && document.hasFocus()) return;
  const options = {
    body,
    tag,
    renotify: true,
    icon: "assets/icon-192.png",
    badge: "assets/favicon-64.png",
    vibrate: extra.vibrate || [200, 100, 200],
    requireInteraction: Boolean(extra.requireInteraction),
    data: extra.data || {}
  };
  if (Array.isArray(extra.actions) && extra.actions.length) {
    options.actions = extra.actions;
  }
  try {
    const reg = "serviceWorker" in navigator
      ? (await navigator.serviceWorker.getRegistration()) || (await navigator.serviceWorker.ready.catch(() => null))
      : null;
    if (reg?.showNotification) {
      await reg.showNotification(title, options);
    } else {
      const n = new Notification(title, options);
      n.onclick = () => { window.focus(); n.close(); };
    }
  } catch {
    try {
      const n = new Notification(title, { body, tag, icon: "assets/icon-192.png", data: options.data });
      n.onclick = () => { window.focus(); n.close(); };
    } catch { /* ignore */ }
  }
}
