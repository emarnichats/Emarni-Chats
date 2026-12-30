// ξmarni (Emarni) Badge System helper: simple-style flat vector SVG badge icons
// across profiles, chats, messages, feed & search.
// Security rule: badges are granted/revoked ONLY by authorized administrators via Firebase rules.
import { esc } from "./ui.js";

// Simple-style crisp vector badge icons (16x16 inline SVG, flat solid fill + clean white glyph)
const BADGE_SVGS = Object.freeze({
  verified: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" class="xm-badge-svg">
    <path fill="#1D9BF0" d="M22.5 12.5c0-1.58-.875-2.95-2.148-3.6.154-.435.238-.905.238-1.4 0-2.21-1.71-3.998-3.818-3.998-.47 0-.92.084-1.336.25C14.818 2.415 13.51 1.5 12 1.5s-2.816.917-3.437 2.25c-.415-.165-.866-.25-1.336-.25-2.11 0-3.818 1.79-3.818 4 0 .494.083.964.237 1.4-1.272.65-2.147 2.018-2.147 3.6 0 1.495.782 2.798 1.942 3.486-.02.17-.032.34-.032.514 0 2.21 1.708 4 3.818 4 .47 0 .92-.086 1.335-.25.62 1.334 1.926 2.25 3.437 2.25 1.512 0 2.818-.916 3.437-2.25.415.163.865.248 1.336.248 2.11 0 3.818-1.79 3.818-4 0-.174-.012-.344-.033-.513 1.158-.687 1.943-1.99 1.943-3.484z"/>
    <path fill="#FFFFFF" d="M10.5 16.2L6.8 12.5l1.4-1.4 2.3 2.3 5.3-5.3 1.4 1.4-6.7 6.7z"/>
  </svg>`,
  vip: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" class="xm-badge-svg">
    <path fill="#E53935" d="M12 2L4 5.2v6.1c0 5.1 3.4 9.8 8 11.2 4.6-1.4 8-6.1 8-11.2V5.2L12 2z"/>
    <path fill="#FFFFFF" d="M12 6.8l1.45 2.94 3.25.47-2.35 2.29.55 3.24L12 14.21l-2.9 1.53.55-3.24-2.35-2.29 3.25-.47L12 6.8z"/>
  </svg>`,
  member: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" class="xm-badge-svg">
    <circle cx="12" cy="12" r="10.2" fill="#16A34A"/>
    <path fill="none" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="M7.5 12.3l3 3 6-6.2"/>
  </svg>`
});

export const BADGE_META = Object.freeze({
  vip: {
    id: "vip",
    label: "Red VIP",
    short: "VIP",
    cls: "vip",
    title: "ξmarni VIP Member",
    defaultPriceBDT: 500,
    defaultDays: 30
  },
  verified: {
    id: "verified",
    label: "Blue Verified",
    short: "ID",
    cls: "verified",
    title: "ξmarni Verified-Style Badge",
    defaultPriceBDT: 300,
    defaultDays: 30
  },
  member: {
    id: "member",
    label: "Green Membership",
    short: "M",
    cls: "member",
    title: "ξmarni Membership Badge",
    defaultPriceBDT: 150,
    defaultDays: 30
  }
});

const badgeCache = new Map();

export function setBadgeCache(allBadges = {}) {
  badgeCache.clear();
  for (const [uid, rec] of Object.entries(allBadges || {})) {
    if (rec && rec.type) badgeCache.set(uid, rec);
  }
}

export function getActiveBadge(uid) {
  if (!uid) return null;
  const rec = badgeCache.get(uid);
  if (!rec || rec.active === false) return null;
  if (rec.expiresAt && Number(rec.expiresAt) > 0 && Date.now() > Number(rec.expiresAt)) return null;
  return BADGE_META[rec.type] ? rec : null;
}

export function badgeIconSVG(type) {
  return BADGE_SVGS[type] || "";
}

export function badgeInlineHTML(uid, fallbackRec = null) {
  const rec = fallbackRec || getActiveBadge(uid);
  if (!rec || rec.active === false) return "";
  if (rec.expiresAt && Number(rec.expiresAt) > 0 && Date.now() > Number(rec.expiresAt)) return "";
  const meta = BADGE_META[rec.type];
  if (!meta) return "";
  const title = esc(rec.label || meta.title);
  return `<span class="xm-badge-icon ${meta.cls}" title="${title}" aria-label="${title}">${BADGE_SVGS[rec.type]}</span>`;
}

export function badgePillHTML(rec) {
  if (!rec || !BADGE_META[rec.type]) return "";
  const meta = BADGE_META[rec.type];
  const label = esc(rec.label || meta.label);
  return `<span class="xm-badge-pill ${meta.cls}">${BADGE_SVGS[rec.type]}<span>${label}</span></span>`;
}

export function formatBDT(amount) {
  const n = Number(amount) || 0;
  return `৳${n.toLocaleString("en-BD")}`;
}
