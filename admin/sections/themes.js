// Theme management: all 10 ξmarni themes, availability flags, platform default and live preview.
import * as fb from "../../firebase.js";
import { $, esc, toast, icon, skeleton } from "../ui.js";
import { WatcherSet } from "../data.js";

export const title = "Theme management";
export const sub = "10 premium themes (4 preserved + 6 new). Availability and default managed server-side.";

const watchers = new WatcherSet();
let server = { enabled: {}, default: "whitered" };

const THEMES = [
  { id: "weather", name: "Weather Adaptive", desc: "Preserved ξmarni atmosphere: weather and time-based visuals.", swatch: ["#0f172a", "#38bdf8", "#f59e0b"] },
  { id: "whitered", name: "White & Red", desc: "Light interface, white surfaces, red primary actions.", swatch: ["#ffffff", "#ef4444", "#f1f5f9"] },
  { id: "blackred", name: "Black & Red", desc: "Dark interface, deep black cards and red accents.", swatch: ["#0b0b0f", "#ef4444", "#1c1c22"] },
  { id: "crimson", name: "Slate & Crimson", desc: "Graphite and slate surfaces with crimson highlights.", swatch: ["#1e293b", "#dc2626", "#64748b"] },
  { id: "glow", name: "ξmarni Glow", desc: "Signature coral-orange to magenta brand glow on obsidian.", swatch: ["#0a0a0a", "#f23963", "#f86c4b"] },
  { id: "midnight", name: "Midnight Premium", desc: "Deep navy-black surfaces with luminous coral-pink accents.", swatch: ["#060913", "#f23963", "#38bdf8"] },
  { id: "aurora", name: "Aurora Glass", desc: "Translucent glassmorphic dark surfaces with subtle aurora aura.", swatch: ["#070b12", "#f44f56", "#2dd4bf"] },
  { id: "coral", name: "Coral Sunset", desc: "Warm dark plum charcoal infused with sunset coral warmth.", swatch: ["#140b0e", "#f86c4b", "#ea0878"] },
  { id: "minimal", name: "Minimal White", desc: "Ultra-clean gallery white with subtle ξmarni coral-magenta accents.", swatch: ["#f8f9fb", "#f23963", "#ea0878"] },
  { id: "custom", name: "Custom User Theme", desc: "User-configurable accent color and light/dark base polarity.", swatch: ["#1c1c1e", "#f23963", "#ffffff"] }
];

export function unmount() { watchers.clear(); }

export async function mount(view) {
  skeleton(view, 4);
  watchers.add(fb.watchAdminThemes(t => { server = { enabled: {}, default: "whitered", ...t }; render(); }));
}

function applyLocal(id) {
  const t = id === "custom" ? "glow" : (id || "whitered");
  const isLight = t === "whitered" || t === "minimal";
  const root = document.documentElement;
  root.dataset.atheme = t;
  root.dataset.theme = isLight ? "light" : "dark";
  root.dataset.themeKey = t;
  root.style.colorScheme = isLight ? "light" : "dark";
  try { localStorage.setItem("em-admin-theme", id); } catch { /* ignore */ }
  const sel = $("#themeSelect"); if (sel) sel.value = id;
}

function render() {
  const view = $("#view");
  view.innerHTML = `
    <p class="hint">Each theme applies across cards, tables, dialogs, inputs and navigation. Personal preferences persist locally; this page manages platform availability and default theme.</p>
    <div class="theme-grid">
      ${THEMES.map(t => {
        const enabled = server.enabled[t.id] !== false;
        return `<div class="theme-card ${enabled ? "" : "disabled"}" data-theme="${t.id}">
          <div class="theme-preview" style="background:${t.swatch[0]}">
            <span style="background:${t.swatch[1]}"></span><span style="background:${t.swatch[2]}"></span>
          </div>
          <h3>${esc(t.name)}</h3>
          <p>${esc(t.desc)}</p>
          <div class="theme-actions">
            <button class="btn sm" data-preview="${t.id}">${icon("eye")}Preview</button>
            <label class="switch"><input type="checkbox" data-enable="${t.id}" ${enabled ? "checked" : ""}><span></span>Available</label>
            ${server.default === t.id ? `<span class="st ok">Default</span>` : `<button class="btn sm ghost" data-default="${t.id}">Set default</button>`}
          </div>
        </div>`;
      }).join("")}
    </div>`;

  view.querySelectorAll("[data-preview]").forEach(b => b.addEventListener("click", () => {
    applyLocal(b.dataset.preview);
    toast("Preview applied to this device");
  }));
  view.querySelectorAll("[data-enable]").forEach(c => c.addEventListener("change", async () => {
    await fb.saveAdminThemes({ enabled: { ...server.enabled, [c.dataset.enable]: c.checked } }).catch(e => toast(e.message));
    toast(c.checked ? "Theme available" : "Theme hidden");
  }));
  view.querySelectorAll("[data-default]").forEach(b => b.addEventListener("click", async () => {
    await fb.saveAdminThemes({ default: b.dataset.default }).catch(e => toast(e.message));
    toast("Platform default updated");
  }));
}
