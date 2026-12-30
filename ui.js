// Shared UI helpers used by every module.
import { playSound } from "./sounds.js";
import { icon } from "./icons.js";
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

export const esc = value =>
  String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);

// No-emoji policy: strip pictographic emoji, regional-indicator flag pairs and dingbats
// from free-text fields. Keeps legacy stored strings safe when rendered; new inputs are
// sanitized on entry as well.
export const EMOJI_PATTERN = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu;
export const stripEmoji = value =>
  String(value ?? "").replace(EMOJI_PATTERN, "").replace(/\s{2,}/g, " ").trim();

export const errMsg = err => friendlyError(err);

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const COLORS = ["#ef4444", "#dc2626", "#f87171", "#fecaca", "#ffffff", "#a3a3a3"];

// Informational only; actual caps are enforced in firebase.MEDIA_LIMITS (RTDB-safe payloads).
export const LIMIT_MB = { image: "compressed", video: "not supported", audio: "≤30 s", avatar: "compressed", cover: "compressed", pet: "compressed", ad: "compressed" };

function ensureToastStack() {
  let stack = $("#toastStack");
  if (!stack) {
    stack = document.createElement("div");
    stack.id = "toastStack";
    stack.className = "xm-toast-stack";
    stack.setAttribute("aria-live", "polite");
    stack.setAttribute("aria-atomic", "false");
    document.body.appendChild(stack);
  }
  return stack;
}

function inferToastType(msg) {
  const s = String(msg || "");
  if (/fail|could not|cannot|denied|not allowed|wrong|error|unable|invalid|expired|not verified/i.test(s)) return "error";
  if (/too large|must be|unstable|offline|warning|please check|choose a|not supported|blocked/i.test(s)) return "warning";
  if (/connecting|uploading|loading|sending|checking|finding|saving/i.test(s)) return "loading";
  if (/success|saved|sent|copied|verified|welcome|exported|placed|created|updated|connected|stopped|reset/i.test(s)) return "success";
  return "info";
}

const TOAST_ICONS = {
  success: icon("check"),
  error: icon("x"),
  warning: icon("warn"),
  info: icon("info"),
  loading: icon("redo")
};

export function toast(message, optsOrMs = 3000) {
  const opts = typeof optsOrMs === "number" ? { duration: optsOrMs } : (optsOrMs || {});
  const text = String(message ?? "").trim();
  if (!text) return () => {};
  const type = opts.type || inferToastType(text);
  const duration = opts.duration ?? (type === "error" ? 4200 : type === "loading" ? 0 : 2900);
  if (type === "error") playSound("error");

  const stack = ensureToastStack();
  while (stack.children.length >= 4) stack.firstElementChild?.remove();

  const el = document.createElement("div");
  el.className = `xm-toast xm-toast-${type}`;
  el.setAttribute("role", type === "error" ? "alert" : "status");
  el.innerHTML = `<span class="xm-toast-ic" aria-hidden="true">${TOAST_ICONS[type] || "i"}</span><span class="xm-toast-txt">${esc(text)}</span><button type="button" class="xm-toast-x" aria-label="Close notification">×</button>`;

  let timer = 0;
  const dismiss = () => {
    clearTimeout(timer);
    if (!el.isConnected) return;
    el.classList.remove("show");
    setTimeout(() => el.remove(), 220);
  };
  el.querySelector(".xm-toast-x").addEventListener("click", dismiss);
  stack.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  if (duration > 0) timer = setTimeout(dismiss, duration);
  return dismiss;
}

toast.success = (msg, duration = 2800) => toast(msg, { type: "success", duration });
toast.error = (msg, duration = 4200) => toast(msg, { type: "error", duration });
toast.warning = (msg, duration = 3600) => toast(msg, { type: "warning", duration });
toast.info = (msg, duration = 2800) => toast(msg, { type: "info", duration });
toast.loading = msg => toast(msg, { type: "loading", duration: 0 });
// Online/offline state banners; returns the dismiss function for the loading variant.
toast.network = online => online
  ? toast.success("Back online.")
  : toast.warning("Internet connection unstable. Messages will send when you reconnect.", 5200);
toast.uploading = label => toast(label || "Uploading…", { type: "loading", duration: 0 });

// Shows a loading label on a button and disables it. Call again with on=false to restore.
export function busy(button, on, label = "Working…") {
  if (!button) return;
  if (on) {
    button.dataset.label = button.innerHTML;
    button.textContent = label;
    button.disabled = true;
    button.classList.add("loading");
  } else {
    button.innerHTML = button.dataset.label || button.innerHTML;
    button.disabled = false;
    button.classList.remove("loading");
  }
}

export function initials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map(word => word[0]).join("").toUpperCase() || "E";
}

export const accentOf = profile => (/^#[0-9a-f]{6}$/i.test(profile?.accent || "") ? profile.accent : "#ef4444");

// Position and zoom of a photo: x/y are percentages of the frame, z is the zoom (1 to 3).
export function posStyle(pos = {}) {
  const x = Number(pos.x) || 0;
  const y = Number(pos.y) || 0;
  const z = clamp(Number(pos.z) || 1, 1, 3);
  return `transform:translate(${x}%,${y}%) scale(${z})`;
}

// Avatar bubble: photo (positioned) or initials, with the owner's accent ring.
export function avatarHTML(profile = {}, extra = "") {
  const inner = profile.photoURL
    ? `<img alt="" draggable="false" loading="lazy" src="${esc(profile.photoURL)}" style="${posStyle(profile.avatarPos)}">`
    : `<span>${esc(initials(profile.displayName))}</span>`;
  const shape = profile.avatarShape === "squircle" ? " sq" : "";
  return `<span class="av${shape} ${extra}" style="--ring:${accentOf(profile)}">${inner}</span>`;
}

export function timeAgo(ts) {
  const seconds = (Date.now() - (Number(ts) || Date.now())) / 1000;
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return new Date(Number(ts)).toLocaleDateString([], { day: "numeric", month: "short" });
}

export const timeOf = ts => new Date(Number(ts) || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

export function fileKind(file) {
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("video/")) return "video";
  if (file.type.startsWith("audio/")) return "audio";
  return "";
}

export function pop(el) {
  if (!el) return;
  el.classList.remove("pop");
  void el.offsetWidth;
  el.classList.add("pop");
}

export function openDialog(selector) {
  const dialog = $(selector);
  if (dialog && !dialog.open) {
    dialog.showModal();
    playSound("open");
  }
  return dialog;
}

// Wires every [data-close] button to close its dialog.
export function wireDialogs() {
  $$("[data-close]").forEach(btn => {
    btn.addEventListener("click", () => {
      btn.closest("dialog")?.close();
      playSound("close");
    });
  });
}

// Opens the shared text dialog and resolves with the entered text, or null if cancelled.
export function askText({ title, placeholder = "", required = true, okText = "Send" }) {
  const dialog = $("#dlgText");
  const input = $("#dlgTextInput");
  $("#dlgTextTitle").textContent = title;
  input.value = "";
  input.placeholder = placeholder;
  $("#dlgTextOk").textContent = okText;
  dialog.showModal();
  setTimeout(() => input.focus(), 60);
  return new Promise(resolve => {
    const finish = value => {
      dialog.close();
      resolve(value);
    };
    $("#dlgTextForm").onsubmit = event => {
      event.preventDefault();
      const value = input.value.trim();
      if (required && !value) {
        input.focus();
        return;
      }
      finish(value);
    };
    $("#dlgTextCancel").onclick = () => finish(null);
    dialog.oncancel = () => finish(null);
  });
}

// Turns a Firebase or browser error into the specific reason, so the real cause is visible.
function explain(err) {
  const code = String(err?.code || "");
  const msg = String(err?.message || "");
  const text = `${code} ${msg}`;
  if (/storage|getDownloadURL|uploadBytes|deleteObject/i.test(text)) {
    return "Cloud Storage uploads are disabled on this plan. Photos and short voice notes are saved in the Realtime Database.";
  }
  if (/permission[ _-]?denied/i.test(text)) {
    return "You don't have permission for this action. Please verify your email or sign in again.";
  }
  if (/too (large|many)|(database|payload).*(size|large)|maximum (payload|write)/i.test(text)) {
    return "This attachment is too large for the database. Choose a smaller photo or a shorter voice note.";
  }
  if (/retry-limit|network|failed to fetch|timeout/i.test(text)) {
    return "Internet connection is not stable. Please try again.";
  }
  if (/cancelled/i.test(text)) return "The upload was cancelled.";
  return msg || "Something went wrong. Please try again.";
}

// Resizes a picture before upload: smaller files and far fewer failed uploads.
// GIFs and non-picture files are returned unchanged.
export async function shrinkImage(file, maxSide = 1280, quality = 0.86) {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("This picture format is not supported here. Use a JPG or PNG.");
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const pen = canvas.getContext("2d");
  pen.fillStyle = "#ffffff";
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error("Could not prepare the picture."))), "image/jpeg", quality);
  });
  const base = String(file.name || "picture").replace(/\.[^.]+$/, "");
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}

// The explanation, with the Firebase error code added so it can be looked up.
export function friendlyError(err) {
  return explain(err);
}

// Theme-aware confirmation modal using native <dialog>.
export function confirmBox({ title = "Please confirm", message = "", okText = "Confirm", cancelText = "Cancel", danger = true } = {}) {
  return new Promise(resolve => {
    const dlg = document.createElement("dialog");
    dlg.className = "xm-confirm-dlg";
    dlg.style.cssText = "padding:0;border:1px solid var(--line,rgba(148,163,184,0.3));border-radius:16px;background:var(--panel,#fff);color:var(--text,#0f172a);max-width:380px;width:92vw;box-shadow:0 24px 60px rgba(0,0,0,0.35);";
    dlg.innerHTML = `
      <form method="dialog" style="padding:22px;display:grid;gap:14px;">
        <h3 style="margin:0;font-size:18px;font-weight:700;color:var(--text,#0f172a);">${esc(title)}</h3>
        ${message ? `<p style="margin:0;font-size:14px;line-height:1.5;color:var(--muted,#475569);">${esc(message)}</p>` : ""}
        <div style="display:flex;gap:10px;justify-content:flex-end;margin-top:6px;">
          <button type="submit" value="cancel" class="btn ghost" style="min-width:92px;">${esc(cancelText)}</button>
          <button type="submit" value="ok" class="btn${danger ? " danger" : ""}" style="min-width:96px;">${esc(okText)}</button>
        </div>
      </form>`;
    document.body.appendChild(dlg);
    dlg.addEventListener("close", () => {
      const ok = dlg.returnValue === "ok";
      dlg.remove();
      resolve(ok);
    });
    dlg.showModal();
  });
}
