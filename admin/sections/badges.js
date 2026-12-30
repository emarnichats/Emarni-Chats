// ξmarni Master Admin — Badge & Membership Management (Red VIP, Blue Verified-Style, Green Membership).
// All grants, revocations, pricing updates and payment reviews are strictly audit-logged.
import * as fb from "../../firebase.js";
import { $, esc, toast, icon, confirmDialog, skeleton } from "../ui.js";
import { WatcherSet } from "../data.js";

export const title = "Badges & membership";
export const sub = "Manage Red VIP, Blue Verified-Style, and Green Membership badges. Payments require manual verification.";

const watchers = new WatcherSet();
let config = { ...fb.DEFAULT_BADGE_CONFIG };
let badges = {};
let requests = {};
let directory = {};
let query = "";

export function unmount() { watchers.clear(); }
export function onQuery(q) { query = String(q || "").toLowerCase(); render(); }

const fmtBDT = n => `৳${(Number(n) || 0).toLocaleString("en-BD")}`;
const fmtDate = ts => {
  if (!ts || Number(ts) === 0) return "Lifetime";
  return new Date(Number(ts)).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });
};

function findUserLabel(uid) {
  for (const p of Object.values(directory || {})) {
    if (p && p.uid === uid) return `${p.displayName || "User"} (${p.emarniId || uid.slice(0, 6)})`;
  }
  return uid;
}

export async function mount(view) {
  skeleton(view, 4);
  watchers.add(fb.watchBadgeConfig(c => { config = c; render(); }));
  watchers.add(fb.watchAllBadges(b => { badges = b || {}; render(); }));
  watchers.add(fb.watchAllBadgeRequests(r => { requests = r || {}; render(); }));
  watchers.add(fb.watchUserDirectory(d => { directory = d || {}; render(); }));
}

function flatRequests() {
  const out = [];
  for (const [uid, byId] of Object.entries(requests || {})) {
    for (const [reqId, r] of Object.entries(byId || {})) {
      if (!r || typeof r !== "object") continue;
      out.push({ uid, reqId, ...r });
    }
  }
  return out.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}

function render() {
  const view = $("#view");
  if (!view) return;
  const activeRows = Object.entries(badges || {})
    .map(([uid, rec]) => ({ uid, ...rec, who: findUserLabel(uid) }))
    .filter(r => !query || `${r.who} ${r.uid} ${r.type} ${r.label}`.toLowerCase().includes(query));

  const reqRows = flatRequests()
    .map(r => ({ ...r, who: findUserLabel(r.uid) }))
    .filter(r => !query || `${r.who} ${r.uid} ${r.txnId} ${r.type} ${r.status}`.toLowerCase().includes(query));

  const pendingCount = reqRows.filter(r => r.status === "pending").length;
  const expiredCount = activeRows.filter(r => r.expiresAt && Number(r.expiresAt) > 0 && Date.now() > Number(r.expiresAt)).length;

  view.innerHTML = `
    <div class="stat-grid">
      <div class="stat"><div class="stat-top"><span>Active badges</span>${icon("shield")}</div><b>${activeRows.length - expiredCount}</b><small>currently valid</small></div>
      <div class="stat"><div class="stat-top"><span>Pending requests</span>${icon("bell")}</div><b>${pendingCount}</b><small>awaiting manual review</small></div>
      <div class="stat"><div class="stat-top"><span>Expired</span>${icon("info")}</div><b>${expiredCount}</b><small>can renew or revoke</small></div>
      <div class="stat"><div class="stat-top"><span>Currency</span>${icon("sparkle")}</div><b>BDT (৳)</b><small>manual payment verification</small></div>
    </div>

    <div class="card">
      <h3>${icon("plus")}Grant or renew a badge</h3>
      <form id="badgeGrantForm" class="two-col" style="gap:12px;align-items:end">
        <label>User UID or EMARNI ID <input id="bgUser" required placeholder="Paste UID or EMARNI ID"></label>
        <label>Badge tier
          <select id="bgType">
            <option value="vip">Red VIP Badge</option>
            <option value="verified">Blue Verified-Style Badge</option>
            <option value="member">Green Membership Badge</option>
          </select>
        </label>
        <label>Duration (days, 0 = lifetime) <input id="bgDays" type="number" min="0" value="30"></label>
        <label>Note / reason <input id="bgNote" maxlength="160" placeholder="Optional note for audit log"></label>
        <label style="display:flex;align-items:center;gap:8px;flex-direction:row"><input id="bgFree" type="checkbox" style="width:auto"> Grant free badge</label>
        <div><button class="btn sm" type="submit">${icon("check")}Grant badge</button></div>
      </form>
    </div>

    <div class="card">
      <h3>${icon("gear")}Tier configuration &amp; BDT pricing</h3>
      <div class="badge-tier-grid">
        ${["vip", "verified", "member"].map(k => {
          const t = config[k] || fb.DEFAULT_BADGE_CONFIG[k];
          return `<div class="badge-tier-card" data-tier="${k}">
            <span class="xm-badge-pill ${k}">${k === "vip" ? "V" : k === "verified" ? "ID" : "M"} ${esc(t.label)}</span>
            <label>Label <input data-f="label" value="${esc(t.label)}" maxlength="40"></label>
            <label>Price (BDT) <input data-f="priceBDT" type="number" min="0" value="${Number(t.priceBDT) || 0}"></label>
            <label>Default days <input data-f="days" type="number" min="0" value="${Number(t.days) || 30}"></label>
            <label style="display:flex;align-items:center;gap:8px;flex-direction:row">
              <input data-f="enabled" type="checkbox" style="width:auto" ${t.enabled !== false ? "checked" : ""}> Tier enabled
            </label>
          </div>`;
        }).join("")}
      </div>
      <button class="btn sm" id="saveBadgeCfg" type="button">${icon("check")}Save badge configuration</button>
    </div>

    <div class="card">
      <h3>${icon("flag")}Purchase requests (manual verification required)</h3>
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>User</th><th>Tier</th><th>Amount</th><th>Txn ID</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${reqRows.length ? reqRows.map(r => `
              <tr>
                <td>${esc(r.who)}</td>
                <td><span class="xm-badge-pill ${esc(r.type)}">${esc(r.type.toUpperCase())}</span></td>
                <td>${fmtBDT(r.amount)} · ${Number(r.days) || 30}d</td>
                <td><code>${esc(r.txnId || "—")}</code></td>
                <td><span class="st ${r.status === "approved" ? "ok" : r.status === "rejected" ? "bad" : "warn"}">${esc(r.status)}</span></td>
                <td>
                  ${r.status === "pending" ? `
                    <button class="btn sm" data-approve="${esc(r.uid)}|${esc(r.reqId)}|${esc(r.type)}|${Number(r.days) || 30}">Verify &amp; approve</button>
                    <button class="btn sm danger" data-reject="${esc(r.uid)}|${esc(r.reqId)}">Reject</button>
                  ` : `<small>${r.paymentVerified ? "Verified" : "Closed"}</small>`}
                </td>
              </tr>`).join("") : `<tr><td colspan="6" class="empty">No badge requests yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h3>${icon("users")}Active badge holders (${activeRows.length})</h3>
      <div class="table-wrap">
        <table class="tbl">
          <thead><tr><th>User</th><th>Badge</th><th>Expires</th><th>Type</th><th>Actions</th></tr></thead>
          <tbody>
            ${activeRows.length ? activeRows.map(r => `
              <tr>
                <td>${esc(r.who)}</td>
                <td><span class="xm-badge-pill ${esc(r.type)}">${esc(r.label || r.type)}</span></td>
                <td>${esc(fmtDate(r.expiresAt))}</td>
                <td>${r.isFree ? "Free grant" : "Verified"}</td>
                <td><button class="btn sm danger" data-revoke="${esc(r.uid)}">Revoke</button></td>
              </tr>`).join("") : `<tr><td colspan="5" class="empty">No badges granted yet.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;

  $("#badgeGrantForm")?.addEventListener("submit", async e => {
    e.preventDefault();
    let target = $("#bgUser").value.trim();
    if (!target) return toast("Enter a user UID or EMARNI ID");
    // Resolve EMARNI ID to UID if found in directory
    if (directory[target]?.uid) target = directory[target].uid;
    else {
      for (const p of Object.values(directory)) {
        if (p?.emarniId && p.emarniId.toLowerCase() === target.toLowerCase()) { target = p.uid; break; }
      }
    }
    try {
      await fb.adminGrantBadge(target, {
        type: $("#bgType").value,
        days: Number($("#bgDays").value) || 0,
        isFree: $("#bgFree").checked,
        note: $("#bgNote").value.trim()
      });
      toast("Badge granted & audit logged");
      e.target.reset();
    } catch (err) {
      toast(err.message || "Grant failed");
    }
  });

  $("#saveBadgeCfg")?.addEventListener("click", async () => {
    const next = {};
    view.querySelectorAll(".badge-tier-card[data-tier]").forEach(card => {
      const k = card.dataset.tier;
      next[k] = {
        ...fb.DEFAULT_BADGE_CONFIG[k],
        label: card.querySelector('[data-f="label"]').value.trim() || fb.DEFAULT_BADGE_CONFIG[k].label,
        priceBDT: Math.max(0, Number(card.querySelector('[data-f="priceBDT"]').value) || 0),
        days: Math.max(0, Number(card.querySelector('[data-f="days"]').value) || 30),
        enabled: card.querySelector('[data-f="enabled"]').checked
      };
    });
    try {
      await fb.saveBadgeConfig(next);
      toast("Badge pricing & configuration saved");
    } catch (err) {
      toast(err.message || "Save failed");
    }
  });

  view.querySelectorAll("[data-approve]").forEach(b => b.addEventListener("click", async () => {
    const [uid, reqId, type, days] = b.dataset.approve.split("|");
    const ok = await confirmDialog({
      title: "Verify payment & grant badge?",
      message: "Confirm ONLY after manually checking the actual bKash/Nagad/bank transaction.",
      okText: "Verify & Grant"
    });
    if (!ok) return;
    try {
      await fb.adminReviewBadgeRequest(uid, reqId, { action: "approve", type, days: Number(days) || 30 });
      toast("Payment verified and badge granted");
    } catch (err) {
      toast(err.message || "Approval failed");
    }
  }));

  view.querySelectorAll("[data-reject]").forEach(b => b.addEventListener("click", async () => {
    const [uid, reqId] = b.dataset.reject.split("|");
    const ok = await confirmDialog({ title: "Reject badge request?", message: "No badge will be granted.", okText: "Reject" });
    if (!ok) return;
    try {
      await fb.adminReviewBadgeRequest(uid, reqId, { action: "reject" });
      toast("Request rejected");
    } catch (err) {
      toast(err.message || "Reject failed");
    }
  }));

  view.querySelectorAll("[data-revoke]").forEach(b => b.addEventListener("click", async () => {
    const uid = b.dataset.revoke;
    const ok = await confirmDialog({ title: "Revoke badge?", message: "This removes the user's active badge immediately and logs the action.", okText: "Revoke" });
    if (!ok) return;
    try {
      await fb.adminRevokeBadge(uid, "Revoked by admin");
      toast("Badge revoked");
    } catch (err) {
      toast(err.message || "Revoke failed");
    }
  }));
}
