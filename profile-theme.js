// ξmarni Profile Customization Engine (sanitized, XSS-proof, shared between profile.js and people.js)
import { esc, stripEmoji } from "./ui.js";

export const SAFE_FONTS = Object.freeze({
  system: { label: "System Clean", stack: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  space: { label: "Space Grotesk", stack: "'Space Grotesk', system-ui, sans-serif" },
  hind: { label: "Hind Siliguri", stack: "'Hind Siliguri', system-ui, sans-serif" },
  serif: { label: "Editorial Serif", stack: "Georgia, 'Times New Roman', serif" },
  mono: { label: "Modern Mono", stack: "'SFMono-Regular', Consolas, 'Liberation Mono', monospace" },
  rounded: { label: "Soft Rounded", stack: "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif" }
});

export const AVATAR_SHAPES = ["circle", "rounded", "squircle", "square", "hex"];
export const COVER_EFFECTS = ["none", "blur", "grayscale", "warm", "cool", "dim"];
export const SURFACE_MODES = ["dark", "light", "glass"];
export const CARD_STYLES = ["glass", "solid", "bordered", "minimal"];
export const SPACING_MODES = ["compact", "normal", "airy"];
export const ANIMATIONS = ["none", "float", "pulse", "shimmer"];
export const PATTERNS = ["none", "dots", "grid", "stripes", "waves"];
export const ONLINE_PREFS = ["show", "busy", "hidden"];
export const SECTION_IDS = ["banner", "bio", "links", "stats"];

export const DEFAULT_SECTION_TITLES = Object.freeze({
  banner: "Featured",
  bio: "About Me",
  links: "Links",
  stats: "Profile Details"
});

export const DEFAULT_CUSTOM = Object.freeze({
  // Identity extras
  avatarShape: "circle",
  avatarSize: 96, // 72..132
  avatarBorderColor: "#F23963",
  avatarBorderWidth: 3, // 0..8
  avatarGlow: 35, // 0..100
  coverEffect: "none",
  statusEmoji: "",
  onlinePref: "show",

  // Appearance
  surface: "dark",
  bgColor: "#0d0d10",
  useGradient: true,
  gradStart: "#190a10",
  gradEnd: "#0a0a0f",
  gradAngle: 135,
  bgURL: "",
  bgPath: "",
  accent: "#F23963",
  textColor: "#f8fafc",
  cardStyle: "glass",
  cardRadius: 20, // 0..32
  borderWidth: 1, // 0..4
  borderColor: "#ffffff",
  shadowStrength: 40, // 0..100
  glowStrength: 20, // 0..100
  font: "system",
  fontScale: 100, // 85..125
  spacing: "normal",
  animation: "none",
  pattern: "none",

  // Banner & sections
  bannerText: "",
  bannerEmoji: "",
  bannerColor: "#F23963",
  sectionOrder: ["banner", "bio", "links", "stats"],
  hiddenSections: [],
  sectionTitles: { ...DEFAULT_SECTION_TITLES },
  links: [] // [{ label, url }]
});

export const PROFILE_TEMPLATES = Object.freeze([
  {
    id: "classic",
    name: "Classic ξmarni",
    desc: "Signature red, black & glass aesthetic",
    patch: {
      surface: "dark", bgColor: "#0d0d10", useGradient: true, gradStart: "#240a12", gradEnd: "#09090b", gradAngle: 135,
      accent: "#F23963", textColor: "#f8fafc", cardStyle: "glass", cardRadius: 20, borderWidth: 1, borderColor: "#F23963",
      avatarBorderColor: "#F23963", avatarGlow: 40, glowStrength: 25, animation: "none", pattern: "dots", font: "space"
    }
  },
  {
    id: "midnight",
    name: "Midnight Glow",
    desc: "Deep slate with electric crimson halo",
    patch: {
      surface: "dark", bgColor: "#070b14", useGradient: true, gradStart: "#101828", gradEnd: "#05070c", gradAngle: 160,
      accent: "#ef4444", textColor: "#f1f5f9", cardStyle: "bordered", cardRadius: 22, borderWidth: 2, borderColor: "#ef4444",
      avatarBorderColor: "#ef4444", avatarGlow: 75, glowStrength: 55, animation: "pulse", pattern: "grid", font: "system"
    }
  },
  {
    id: "minimal",
    name: "Minimal White",
    desc: "Clean crisp light card with red accents",
    patch: {
      surface: "light", bgColor: "#f8fafc", useGradient: true, gradStart: "#ffffff", gradEnd: "#f1f5f9", gradAngle: 180,
      accent: "#e11d48", textColor: "#0f172a", cardStyle: "solid", cardRadius: 16, borderWidth: 1, borderColor: "#cbd5e1",
      avatarBorderColor: "#e11d48", avatarGlow: 10, glowStrength: 0, animation: "none", pattern: "none", font: "system"
    }
  },
  {
    id: "sunset",
    name: "Coral Sunset",
    desc: "Warm gradient rose & dark ember",
    patch: {
      surface: "glass", bgColor: "#1a0b12", useGradient: true, gradStart: "#4c0519", gradEnd: "#1f0915", gradAngle: 120,
      accent: "#fb7185", textColor: "#fff1f2", cardStyle: "glass", cardRadius: 26, borderWidth: 1, borderColor: "#fb7185",
      avatarBorderColor: "#fda4af", avatarGlow: 55, glowStrength: 40, animation: "shimmer", pattern: "waves", font: "hind"
    }
  },
  {
    id: "cyber",
    name: "Neon Cyber",
    desc: "Sharp geometric border & bold mono type",
    patch: {
      surface: "dark", bgColor: "#050508", useGradient: true, gradStart: "#0f0518", gradEnd: "#030306", gradAngle: 145,
      accent: "#ff2a6d", textColor: "#f8fafc", cardStyle: "bordered", cardRadius: 8, borderWidth: 2, borderColor: "#ff2a6d",
      avatarShape: "square", avatarBorderColor: "#ff2a6d", avatarGlow: 90, glowStrength: 70, animation: "float", pattern: "stripes", font: "mono"
    }
  },
  {
    id: "aurora",
    name: "Aurora Glass",
    desc: "Soft translucent frost with calm depth",
    patch: {
      surface: "glass", bgColor: "#0b1120", useGradient: true, gradStart: "#1e1b4b", gradEnd: "#0f172a", gradAngle: 135,
      accent: "#f43f5e", textColor: "#f8fafc", cardStyle: "glass", cardRadius: 24, borderWidth: 1, borderColor: "#ffffff",
      avatarShape: "squircle", avatarBorderColor: "#f43f5e", avatarGlow: 50, glowStrength: 30, animation: "shimmer", pattern: "dots", font: "rounded"
    }
  }
]);

// ---------- Strict Sanitization (Prevents CSS/HTML Injection) ----------
const HEX_RE = /^#[0-9a-f]{6}$/i;
const num = (v, min, max, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
};
export const safeHex = (v, fallback) => (HEX_RE.test(String(v || "").trim()) ? String(v).trim() : fallback);
const safeEnum = (v, list, fallback) => (list.includes(v) ? v : fallback);

export function safeUrl(v, allowDataImage = false) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (allowDataImage && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)) {
    return s;
  }
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return u.href;
  } catch { /* invalid URL */ }
  return "";
}

export function sanitizeLinks(raw) {
  if (!Array.isArray(raw)) return [];
  const out = [];
  for (const item of raw) {
    if (out.length >= 6) break;
    const url = safeUrl(item?.url, false);
    const label = String(item?.label || "").trim().slice(0, 32);
    if (!url) continue;
    out.push({ label: label || new URL(url).hostname.replace(/^www\./, ""), url });
  }
  return out;
}

export function sanitizeCustom(raw = {}, fallbackAccent = "#F23963") {
  const d = DEFAULT_CUSTOM;
  const order = Array.isArray(raw.sectionOrder)
    ? [...new Set(raw.sectionOrder.filter(id => SECTION_IDS.includes(id)))]
    : [...d.sectionOrder];
  SECTION_IDS.forEach(id => { if (!order.includes(id)) order.push(id); });

  const hidden = Array.isArray(raw.hiddenSections)
    ? [...new Set(raw.hiddenSections.filter(id => SECTION_IDS.includes(id)))]
    : [];

  const titles = {};
  SECTION_IDS.forEach(id => {
    const t = String(raw.sectionTitles?.[id] || "").trim().slice(0, 36);
    titles[id] = t || DEFAULT_SECTION_TITLES[id];
  });

  return {
    avatarShape: safeEnum(raw.avatarShape, AVATAR_SHAPES, d.avatarShape),
    avatarSize: num(raw.avatarSize, 72, 132, d.avatarSize),
    avatarBorderColor: safeHex(raw.avatarBorderColor, safeHex(fallbackAccent, d.avatarBorderColor)),
    avatarBorderWidth: num(raw.avatarBorderWidth, 0, 8, d.avatarBorderWidth),
    avatarGlow: num(raw.avatarGlow, 0, 100, d.avatarGlow),
    coverEffect: safeEnum(raw.coverEffect, COVER_EFFECTS, d.coverEffect),
    statusEmoji: stripEmoji(raw.statusEmoji).slice(0, 8),
    onlinePref: safeEnum(raw.onlinePref, ONLINE_PREFS, d.onlinePref),

    surface: safeEnum(raw.surface, SURFACE_MODES, d.surface),
    bgColor: safeHex(raw.bgColor, d.bgColor),
    useGradient: raw.useGradient !== undefined ? Boolean(raw.useGradient) : d.useGradient,
    gradStart: safeHex(raw.gradStart, d.gradStart),
    gradEnd: safeHex(raw.gradEnd, d.gradEnd),
    gradAngle: num(raw.gradAngle, 0, 360, d.gradAngle),
    bgURL: safeUrl(raw.bgURL, true),
    bgPath: String(raw.bgPath || "").slice(0, 180),
    accent: safeHex(raw.accent, safeHex(fallbackAccent, d.accent)),
    textColor: safeHex(raw.textColor, d.textColor),
    cardStyle: safeEnum(raw.cardStyle, CARD_STYLES, d.cardStyle),
    cardRadius: num(raw.cardRadius, 0, 32, d.cardRadius),
    borderWidth: num(raw.borderWidth, 0, 4, d.borderWidth),
    borderColor: safeHex(raw.borderColor, d.borderColor),
    shadowStrength: num(raw.shadowStrength, 0, 100, d.shadowStrength),
    glowStrength: num(raw.glowStrength, 0, 100, d.glowStrength),
    font: SAFE_FONTS[raw.font] ? raw.font : d.font,
    fontScale: num(raw.fontScale, 85, 125, d.fontScale),
    spacing: safeEnum(raw.spacing, SPACING_MODES, d.spacing),
    animation: safeEnum(raw.animation, ANIMATIONS, d.animation),
    pattern: safeEnum(raw.pattern, PATTERNS, d.pattern),

    bannerText: String(raw.bannerText || "").trim().slice(0, 100),
    bannerEmoji: stripEmoji(raw.bannerEmoji).slice(0, 8),
    bannerColor: safeHex(raw.bannerColor, safeHex(fallbackAccent, d.bannerColor)),
    sectionOrder: order,
    hiddenSections: hidden,
    sectionTitles: titles,
    links: sanitizeLinks(raw.links)
  };
}

// Compute simple WCAG luminance contrast ratio between two hex colors to warn about readability.
function relLum(hex) {
  const c = safeHex(hex, "#000000").slice(1);
  const rgb = [0, 2, 4].map(i => {
    const v = parseInt(c.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
export function contrastRatio(hexA, hexB) {
  const a = relLum(hexA);
  const b = relLum(hexB);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Convert hex + alpha (0..1) to rgba()
function hexAlpha(hex, a) {
  const c = safeHex(hex, "#000000").slice(1);
  const r = parseInt(c.slice(0, 2), 16);
  const g = parseInt(c.slice(2, 4), 16);
  const b = parseInt(c.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

export function buildCardVars(custom) {
  const c = sanitizeCustom(custom);
  const font = SAFE_FONTS[c.font] || SAFE_FONTS.system;
  const bg = c.useGradient
    ? `linear-gradient(${c.gradAngle}deg, ${c.gradStart}, ${c.gradEnd})`
    : c.bgColor;
  const shadowPx = Math.round((c.shadowStrength / 100) * 40);
  const glowPx = Math.round((c.glowStrength / 100) * 32);
  const avGlowPx = Math.round((c.avatarGlow / 100) * 28);
  const borderCol = c.borderWidth > 0 ? hexAlpha(c.borderColor, c.surface === "light" ? 0.35 : 0.45) : "transparent";

  return [
    `--pc-accent:${c.accent}`,
    `--pc-text:${c.textColor}`,
    `--pc-bg:${bg}`,
    `--pc-bg-color:${c.bgColor}`,
    `--pc-radius:${c.cardRadius}px`,
    `--pc-border-w:${c.borderWidth}px`,
    `--pc-border-c:${borderCol}`,
    `--pc-shadow:0 ${Math.round(shadowPx * 0.4)}px ${shadowPx}px rgba(0,0,0,${(c.shadowStrength / 100) * 0.55})`,
    `--pc-glow:${glowPx ? `0 0 ${glowPx}px ${hexAlpha(c.accent, 0.38)}` : "none"}`,
    `--pc-font:${font.stack}`,
    `--pc-font-scale:${(c.fontScale / 100).toFixed(2)}`,
    `--pc-av-size:${c.avatarSize}px`,
    `--pc-av-border-w:${c.avatarBorderWidth}px`,
    `--pc-av-border-c:${c.avatarBorderColor}`,
    `--pc-av-glow:${avGlowPx ? `0 0 ${avGlowPx}px ${hexAlpha(c.avatarBorderColor, 0.65)}` : "none"}`
  ].join(";");
}

export function cardClassList(custom) {
  const c = sanitizeCustom(custom);
  return [
    "xm-pc",
    `pc-surface-${c.surface}`,
    `pc-card-${c.cardStyle}`,
    `pc-space-${c.spacing}`,
    `pc-anim-${c.animation}`,
    `pc-pat-${c.pattern}`,
    `pc-cover-${c.coverEffect}`,
    `pc-av-${c.avatarShape}`
  ].join(" ");
}

export function renderOnlineDot(onlinePref) {
  if (onlinePref === "hidden") return "";
  if (onlinePref === "busy") return `<span class="pc-online busy" title="Busy"></span>`;
  return `<span class="pc-online" title="Online"></span>`;
}

export function renderCustomSections(custom, profile) {
  const c = sanitizeCustom(custom);
  const hidden = new Set(c.hiddenSections);
  const html = [];

  for (const id of c.sectionOrder) {
    if (hidden.has(id)) continue;
    const title = esc(c.sectionTitles[id] || DEFAULT_SECTION_TITLES[id]);

    if (id === "banner") {
      if (!c.bannerText) continue;
      const bannerSym = stripEmoji(c.bannerEmoji);
      html.push(
        `<div class="pc-sec pc-banner" style="--pc-banner:${c.bannerColor}">` +
        (bannerSym ? `<span class="pc-banner-em">${esc(bannerSym)}</span>` : "") +
        `<span>${esc(c.bannerText)}</span></div>`
      );
    } else if (id === "bio") {
      if (!profile.bio) continue;
      html.push(
        `<div class="pc-sec"><h4 class="pc-sec-title">${title}</h4><p class="pc-bio">${esc(profile.bio)}</p></div>`
      );
    } else if (id === "links") {
      if (!c.links.length) continue;
      const items = c.links
        .map(l => `<a class="pc-link-chip" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.label)}</a>`)
        .join("");
      html.push(
        `<div class="pc-sec"><h4 class="pc-sec-title">${title}</h4><div class="pc-links">${items}</div></div>`
      );
    } else if (id === "stats") {
      const joined = profile.createdAt
        ? new Date(Number(profile.createdAt)).toLocaleDateString([], { month: "short", year: "numeric" })
        : "";
      const parts = [];
      if (profile.emarniId) parts.push(`<span><b>ID</b> ${esc(profile.emarniId)}</span>`);
      if (profile.username) parts.push(`<span><b>@</b>${esc(profile.username)}</span>`);
      if (joined) parts.push(`<span><b>Joined</b> ${esc(joined)}</span>`);
      if (!parts.length) continue;
      html.push(
        `<div class="pc-sec"><h4 class="pc-sec-title">${title}</h4><div class="pc-stats">${parts.join("")}</div></div>`
      );
    }
  }
  return html.join("");
}
