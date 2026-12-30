function xmAdminConfirm(title, message, okText = "Sign out") {
  return new Promise(resolve => {
    const d = document.createElement("dialog");
    d.style.cssText = "padding:0;border:1px solid rgba(255,255,255,0.14);border-radius:16px;background:#141418;color:#f8fafc;max-width:360px;width:92vw;box-shadow:0 24px 60px rgba(0,0,0,0.5)";
    d.innerHTML = `<form method="dialog" style="padding:20px;display:grid;gap:12px"><h3 style="margin:0;font-size:17px">${title}</h3><p style="margin:0;font-size:13.5px;color:#cbd5e1">${message}</p><div style="display:flex;gap:8px;justify-content:flex-end"><button type="submit" value="cancel" style="padding:8px 14px;border-radius:10px;border:1px solid rgba(255,255,255,0.18);background:transparent;color:#e2e8f0;cursor:pointer">Cancel</button><button type="submit" value="ok" style="padding:8px 14px;border-radius:10px;border:0;background:#ef4444;color:#fff;font-weight:600;cursor:pointer">${okText}</button></div></form>`;
    document.body.appendChild(d);
    d.addEventListener("close", () => { const ok = d.returnValue === "ok"; d.remove(); resolve(ok); });
    d.showModal();
  });
}
// EMARNI Master Admin — bootstrap, secure gate, router and shell behaviour.
import * as fb from "../firebase.js";
import { $, $$, esc, toast, icon, busy , confirmDialog } from "./ui.js";
import { hydrate } from "../icons.js";
import { WatcherSet } from "./data.js";
import { ADMIN_ROLES, hasPermission } from "./rbac.js";

const NAV = [
  { group: "Overview", items: [["overview", "Dashboard overview", "grid"]] },
  {
    group: "Manage",
    items: [
      ["users", "User management", "users"],
      ["messages", "Messages", "chat"],
      ["groups", "Groups", "circle"],
      ["posts", "Posts & content", "sparkle"],
      ["media", "Media", "image"],
      ["calls", "Calls", "phone"]
    ]
  },
  {
    group: "Moderation",
    items: [
      ["reports", "Reports & moderation", "flag"],
      ["ads", "Advertisements", "megaphone"],
      ["badges", "Badges & membership", "shield"],
      ["adoption", "Pet adoption", "paw"]
    ]
  },
  {
    group: "Engagement",
    items: [
      ["notifications", "Notifications", "bell"],
      ["analytics", "Analytics & exports", "line"]
    ]
  },
  {
    group: "System",
    items: [
      ["monitoring", "System monitoring", "device"],
      ["database", "Database management", "database"],
      ["audit", "Admin activity & audit logs", "shield"],
      ["themes", "Theme management", "sun"],
      ["settings", "General settings", "gear"],
      ["security", "Security settings", "lock"],
      ["about", "About ξmarni", "info"]
    ]
  }
];

const state = { user: null, section: "overview", mod: null, watchers: new WatcherSet(), searchTimer: 0 };

const store = {
  get(k, fallback) { try { return localStorage.getItem(`em-admin-${k}`) ?? fallback; } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem(`em-admin-${k}`, v); } catch { /* private mode */ } }
};

const TITLES = Object.fromEntries(NAV.flatMap(g => g.items.map(([k, label]) => [k, label])));

// Maps dashboard sections to the permission required to open them. Client-side filtering improves
// the UX; authoritative enforcement lives in Firebase Security Rules and Cloud Functions.
const SECTION_PERMISSIONS = {
  overview: "analytics.read", users: "users.read", messages: "users.read.basic", groups: "users.read",
  posts: "content.moderate", media: "users.read", calls: "users.read",
  reports: "reports.read", ads: "announcements.global", badges: "users.moderate", adoption: "content.moderate",
  notifications: "announcements.global", analytics: "analytics.read",
  monitoring: "health.read", database: "analytics.read", audit: "reports.read",
  themes: "users.moderate", settings: "analytics.read", security: "users.moderate", about: "analytics.read"
};

// ---------- theme ----------
function applyTheme(theme) {
  const t = theme || "whitered";
  const isLight = t === "whitered" || t === "minimal";
  const root = document.documentElement;
  root.dataset.atheme = t;
  root.dataset.theme = isLight ? "light" : "dark";
  root.dataset.themeKey = t;
  root.style.colorScheme = isLight ? "light" : "dark";
  const sel = $("#themeSelect");
  if (sel) sel.value = t;
  store.set("theme", t);
}

// ---------- shell ----------
function renderNav() {
  $("#sideNav").innerHTML = NAV.map(g => {
    const items = g.items.filter(([key]) => hasPermission(state.roleRecord, SECTION_PERMISSIONS[key] || "analytics.read"));
    if (!items.length) return "";
    return `
    <div class="nav-group">
      <small>${esc(g.group)}</small>
      ${items.map(([key, label, ic]) => `
        <button class="nav-item" data-nav="${key}">${icon(ic)}<span>${esc(label)}</span></button>`).join("")}
    </div>`;
  }).join("");
  $$("#sideNav [data-nav]").forEach(btn =>
    btn.addEventListener("click", () => {
      route(btn.dataset.nav);
      closeMobileNav();
    })
  );
}

async function route(key) {
  if (!TITLES[key]) key = "overview";
  const required = SECTION_PERMISSIONS[key] || "analytics.read";
  if (!hasPermission(state.roleRecord, required)) {
    toast.warning("Your admin role cannot open this section.");
    key = "overview";
  }
  state.section = key;
  store.set("section", key);
  state.watchers.clear();
  if (state.mod?.unmount) { try { state.mod.unmount(); } catch { /* ignore */ } }
  state.mod = null;
  $$("#sideNav .nav-item").forEach(b => b.classList.toggle("on", b.dataset.nav === key));
  $("#crumbName").textContent = TITLES[key];
  $("#pageTitle").textContent = TITLES[key];
  $("#pageActions").innerHTML = "";
  $("#view").innerHTML = `<div class="sk" style="height:18px;width:36%;margin-bottom:12px"></div><div class="sk sk-row"></div><div class="sk sk-row"></div><div class="sk sk-row"></div>`;
  try {
    const mod = await import(`./sections/${key}.js`);
    state.mod = mod;
    $("#pageSub").textContent = mod.sub || "";
    await mod.mount($("#view"), ctx, actions => { $("#pageActions").innerHTML = actions || ""; });
  } catch (err) {
    console.error(err);
    $("#view").innerHTML = `<div class="empty-state">${icon("info")}<b>Section failed to load</b><small>${esc(err.message)}</small></div>`;
  }
}

function remount() {
  route(state.section);
  toast("Dashboard data reloaded");
}

const ctx = {
  get fb() { return fb; },
  get user() { return state.user; },
  go: route,
  remount,
  watchers: state.watchers
};

function setActions(html) { $("#pageActions").innerHTML = html || ""; }
const actions = setActions;

// ---------- auth gate ----------
async function boot(user) {
  state.user = user;
  // Role record: read the optional adminRoles/<uid> node; legacy allowlist admins keep full access
  // as super_admin until role claims are migrated server-side.
  try {
    const snap = await fb.ref(fb.db, `adminRoles/${user.uid}`).once("value");
    const rec = snap.val();
    state.roleRecord = rec && rec.role
      ? { role: rec.role, regions: Array.isArray(rec.regions) ? rec.regions : [] }
      : { role: "super_admin" };
  } catch {
    state.roleRecord = { role: "super_admin" };
  }
  $("#loginView").hidden = true;
  $("#shell").hidden = false;
  $("#adminName").textContent = user.displayName || "Administrator";
  $("#adminEmail").textContent = user.email || user.uid;
  const roleDef = Object.values(ADMIN_ROLES).find(r => r.id === state.roleRecord.role);
  const emailEl = $("#adminEmail");
  if (emailEl && roleDef) {
    const tag = document.createElement("small");
    tag.style.cssText = "display:block;opacity:.65;font-size:11px;";
    tag.textContent = roleDef.label;
    emailEl.insertAdjacentElement("afterend", tag);
  }
  const initial = (user.email || "A")[0].toUpperCase();
  $("#adminAv").innerHTML = `<span>${esc(initial)}</span>`;
  try { fb.establishPresence(); } catch { /* best effort */ }
  renderNav();
  await route(store.get("section", "overview"));
  fb.logAdmin("login", user.uid, { email: user.email || "" }).catch(() => {});
}

function showDeny(code, user) {
  $("#shell").hidden = true;
  $("#loginView").hidden = false;
  $("#loginForm").hidden = true;
  $("#denyCard").hidden = false;
  const uid = user?.uid || "unknown";
  const list = {
    no: [
      `Account <b>${esc(user?.email || uid)}</b> is not an administrator.`,
      `The authorized admin email is <b>infochats@emarni.com</b>.`,
      "In the Firebase Realtime Database, the authorized account must have <code>admins/&lt;uid&gt; = true</code>.",
      `This account UID: <span class="mono">${esc(uid)}</span>`
    ],
    email: [
      "The allowlist entry exists, but this account's email does not match the authorized admin email.",
      `Expected: <b>infochats@emarni.com</b>. This account: <b>${esc(user?.email || "no email")}</b>`
    ],
    rules: [
      "Security rules have not been published yet, so admin paths cannot be checked.",
      "Deploy <code>database.rules.json</code> in the Firebase Console, then set <code>admins/&lt;uid&gt; = true</code>.",
      `This account UID: <span class="mono">${esc(uid)}</span>`
    ]
  }[code] || ["Access denied."];
  $("#denyText").textContent = code === "rules" ? "Rules are not reachable." : "You are signed in, but this dashboard remains locked.";
  $("#denyList").innerHTML = list.map(l => `<li>${l}</li>`).join("");
}

async function submitLogin(event) {
  event.preventDefault();
  const btn = $("#loginBtn");
  busy(btn, true, "Signing in…");
  $("#loginError").textContent = "";
  try {
    const user = await fb.signInEmail($("#loginEmail").value.trim(), $("#loginPass").value);
    const code = await fb.checkAdmin(user);
    if (code === "ok") await boot(user);
    else showDeny(code, user);
  } catch (err) {
    $("#loginError").textContent =
      err?.code === "auth/invalid-credential" ? "Wrong admin email or password." :
      err?.code === "auth/too-many-requests" ? "Too many attempts. Wait a minute and try again." :
      err?.message || "Sign-in failed.";
  } finally {
    busy(btn, false);
  }
}

// ---------- wiring ----------
function closeMobileNav() {
  $("#side").classList.remove("open");
  $("#scrim").classList.remove("show");
}

function wire() {
  $("#loginForm").addEventListener("submit", submitLogin);
  $("#loginReset").addEventListener("click", async () => {
    const email = $("#loginEmail").value.trim();
    if (!email.includes("@")) return toast("Type the admin email first");
    try { await fb.sendResetEmail(email); toast("Reset email sent"); } catch (err) { toast(err.message || "Reset failed"); }
  });
  $("#denyBack").addEventListener("click", async () => {
    if (!(await xmAdminConfirm("Sign out?", "Are you sure you want to sign out of ξmarni?", "Sign out"))) return;
    await fb.signOutAccount().catch(() => {});
    location.reload();
  });

  $("#themeSelect").addEventListener("change", e => applyTheme(e.target.value));
  $("#fsBtn").addEventListener("click", () => {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  });
  $("#menuBtn").addEventListener("click", () => {
    $("#side").classList.toggle("open");
    $("#scrim").classList.toggle("show");
  });
  $("#scrim").addEventListener("click", closeMobileNav);
  $("#sideToggle").addEventListener("click", () => {
    if (window.matchMedia("(max-width: 980px)").matches) return closeMobileNav();
    document.documentElement.classList.toggle("rail-collapsed");
    store.set("rail", document.documentElement.classList.contains("rail-collapsed") ? "1" : "0");
  });

  $("#profileBtn").addEventListener("click", e => {
    e.stopPropagation();
    $("#profileMenu").hidden = !$("#profileMenu").hidden;
  });
  document.addEventListener("click", e => {
    if (!e.target.closest(".profile-wrap")) $("#profileMenu").hidden = true;
  });
  $("#profileMenu").addEventListener("click", async e => {
    const act = e.target.closest("[data-act]")?.dataset.act;
    $("#profileMenu").hidden = true;
    if (act === "logout") {
      const ok = await confirmDialog({
        title: "Sign out of Admin?",
        message: "Are you sure you want to log out of the ξmarni Admin Console?",
        okText: "Sign out",
        danger: true
      });
      if (!ok) return;
      await fb.logAdmin("logout", state.user?.uid || "", {}).catch(() => {});
      await fb.signOutAccount().catch(() => {});
      location.reload();
    } else if (act === "refresh") {
      remount();
    } else if (act === "reset-pw") {
      try { await fb.sendResetEmail(state.user.email); toast("Password reset email sent"); } catch (err) { toast(err.message || "Reset failed"); }
    }
  });

  $("#globalSearch").addEventListener("input", e => {
    clearTimeout(state.searchTimer);
    const q = e.target.value.trim().toLowerCase();
    state.searchTimer = setTimeout(() => state.mod?.onQuery?.(q), 180);
  });
  $("#notifyBell").addEventListener("click", () => route("notifications"));

  if (store.get("rail") === "1") document.documentElement.classList.add("rail-collapsed");
  applyTheme(store.get("theme", "whitered"));
}

// ---------- boot ----------
wire();
hydrate();
// Progressive fallback: if the Firebase session callback is slow or blocked,
// the login gate must still be visible instead of leaving a black screen.
setTimeout(() => {
  if (!state.user && $("#shell").hidden) {
    $("#loginView").hidden = false;
    $("#loginForm").hidden = false;
    $("#denyCard").hidden = true;
  }
}, 1200);
fb.watchAuth(async user => {
  if (!user) {
    state.user = null;
    $("#shell").hidden = true;
    $("#loginView").hidden = false;
    $("#loginForm").hidden = false;
    $("#denyCard").hidden = true;
    return;
  }
  // Fast path: persistent Firebase session restores instantly; only the admin check awaits.
  try {
    const code = await fb.checkAdmin(user);
    if (code === "ok") await boot(user);
    else showDeny(code, user);
  } catch (err) {
    showDeny("rules", user);
  }
});
