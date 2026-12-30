// Shared whiteboard used inside a call: smooth pen, pencil, highlighter, eraser, text, shapes,
// custom HEX color, collaborative undo/redo, grid/graph paper, calculator, zoom, fullscreen,
// PNG export, print/PDF, and host lock. Everything syncs live through the call room.
import * as fb from "./firebase.js";
import { $, $$, toast, errMsg, COLORS, askText, confirmBox } from "./ui.js";
import { icon } from "./icons.js";
import { initCalc, toggleCalc } from "./calc.js";

const W = 1600;
const H = 900;
const R = path => fb.ref(fb.db, path);
const toArr = value => (Array.isArray(value) ? value : Object.values(value || {}));
const clamp01 = v => Math.min(1, Math.max(0, v));
const round4 = v => Math.round(v * 10000) / 10000;
const GRID_NAMES = ["Grid off", "Grid", "Graph paper"];
const isHex = v => /^#[0-9a-f]{6}$/i.test(String(v || "").trim());

const st = {
  rid: null,
  me: null,
  host: false,
  unsubs: [],
  strokes: new Map(), // item id -> item, in drawing order
  live: {}, // uid -> stroke being drawn right now
  locked: false,
  mine: [], // ids of my items, for collaborative undo
  redoStack: [], // undone stroke payloads for collaborative redo
  cur: null, // item I am drawing right now
  lastLive: 0,
  color: "#ffffff",
  width: 6,
  tool: "pen",
  grid: 0,
  rafId: 0
};

let canvas = null;
let g = null;
let paper = null;
let boardZoom = 1;

export function initBoardUi() {
  canvas = $("#board");
  if (!canvas) return;
  paper = canvas.parentElement;
  canvas.width = W;
  canvas.height = H;
  canvas.style.touchAction = "none";
  g = canvas.getContext("2d");

  $("#boardColors").innerHTML = COLORS.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join("");
  $("#boardColors").addEventListener("click", event => {
    const btn = event.target.closest("[data-c]");
    if (!btn) return;
    st.color = btn.dataset.c;
    const cc = $("#boardCustomColor");
    const hx = $("#boardHexColor");
    if (cc) cc.value = st.color;
    if (hx) hx.value = st.color;
    if (st.tool === "erase") st.tool = "pen";
    paintTools();
  });

  // Add Pencil and Highlighter tool buttons alongside Pen if not already present.
  const toolRow = $("[data-tool='pen']")?.parentElement;
  if (toolRow && !$("[data-tool='pencil']")) {
    const pencilBtn = document.createElement("button");
    pencilBtn.className = "tool";
    pencilBtn.type = "button";
    pencilBtn.dataset.tool = "pencil";
    pencilBtn.title = "Pencil";
    pencilBtn.setAttribute("aria-label", "Pencil");
    pencilBtn.innerHTML = icon("pencil");
    const hiBtn = document.createElement("button");
    hiBtn.className = "tool";
    hiBtn.type = "button";
    hiBtn.dataset.tool = "highlighter";
    hiBtn.title = "Highlighter";
    hiBtn.setAttribute("aria-label", "Highlighter");
    hiBtn.innerHTML = icon("highlighter");
    const penBtn = $("[data-tool='pen']");
    penBtn.insertAdjacentElement("afterend", hiBtn);
    penBtn.insertAdjacentElement("afterend", pencilBtn);
  }

  $$("[data-tool]").forEach(btn => btn.addEventListener("click", () => setTool(btn.dataset.tool)));
  $("#boardWidth").addEventListener("input", event => {
    st.width = Number(event.target.value);
  });
  $("#boardGrid").addEventListener("click", () => {
    st.grid = (st.grid + 1) % GRID_NAMES.length;
    paintTools();
  });
  $("#boardCalc").addEventListener("click", () => toggleCalc());
  initCalc(text => placeText(text));
  $("#boardUndo").addEventListener("click", undo);
  $("#boardClear").addEventListener("click", clearBoard);
  $("#boardLock").addEventListener("click", toggleLock);
  mountAdvancedBoardControls();

  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerup", finish);
  canvas.addEventListener("pointercancel", finish);
  canvas.addEventListener("lostpointercapture", finish);

  document.addEventListener("fullscreenchange", () => {
    const fsBtn = $("#boardFullscreen");
    if (fsBtn) fsBtn.classList.toggle("on", document.fullscreenElement === $("#boardPanel"));
  });

  paintTools();
}

function setSaveStatus(text, isBusy = false) {
  const el = $("#boardSaveStatus");
  if (!el) return;
  el.textContent = text;
  el.classList.toggle("busy", isBusy);
}

// Starts listening to the board of a call room.
export function openBoard({ rid, me, host }) {
  closeBoard();
  st.rid = rid;
  st.me = me;
  st.host = host;
  st.strokes = new Map();
  st.live = {};
  st.locked = false;
  st.mine = [];
  st.redoStack = [];
  st.cur = null;
  setSaveStatus("Synced");

  st.unsubs.push(
    fb.onValue(R(`callRooms/${rid}/board`), snap => {
      const next = new Map();
      snap.forEach(child => {
        next.set(child.key, child.val());
      });
      st.strokes = next;
      scheduleRedraw();
    })
  );
  st.unsubs.push(
    fb.onValue(R(`callRooms/${rid}/live`), snap => {
      st.live = snap.val() || {};
      scheduleRedraw();
    })
  );
  st.unsubs.push(
    fb.onValue(R(`callRooms/${rid}/boardLocked`), snap => {
      st.locked = snap.val() === true;
      paintTools();
    })
  );
  paintTools();
  scheduleRedraw();
}

export function closeBoard() {
  if (st.rafId) {
    cancelAnimationFrame(st.rafId);
    st.rafId = 0;
  }
  st.unsubs.forEach(off => { try { off(); } catch {} });
  st.unsubs = [];
  st.rid = null;
  st.cur = null;
  if (g) g.clearRect(0, 0, W, H);
}

export function toggleBoardPanel(force) {
  const panel = $("#boardPanel");
  if (!panel) return;
  panel.classList.toggle("open", force ?? !panel.classList.contains("open"));
}

function canDraw() {
  return Boolean(st.rid) && (st.host || !st.locked);
}

function setTool(tool) {
  st.tool = tool;
  paintTools();
}

function norm(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: round4(clamp01((event.clientX - rect.left) / Math.max(1, rect.width))),
    y: round4(clamp01((event.clientY - rect.top) / Math.max(1, rect.height)))
  };
}

function onDown(event) {
  if (!canDraw()) return;
  if (event.button && event.button !== 0) return;
  event.preventDefault();
  const p = norm(event);
  if (st.tool === "text") {
    addTextAt(p);
    return;
  }
  try { canvas.setPointerCapture(event.pointerId); } catch {}
  if (st.tool === "pen" || st.tool === "pencil" || st.tool === "highlighter" || st.tool === "erase") {
    const mode = st.tool;
    const width =
      mode === "highlighter" ? Math.max(14, st.width * 2.6) :
      mode === "pencil" ? Math.max(2, Math.round(st.width * 0.55)) :
      st.width;
    const alpha = mode === "highlighter" ? 0.34 : mode === "pencil" ? 0.78 : 1;
    st.cur = { kind: "pen", m: mode, a: alpha, c: st.color, w: width, e: mode === "erase" ? 1 : 0, p: [p.x, p.y] };
  } else {
    st.cur = { kind: "shape", k: st.tool, c: st.color, w: st.width, p: [p.x, p.y, p.x, p.y] };
  }
  scheduleRedraw();
}

function onMove(event) {
  if (!st.cur) return;
  event.preventDefault();
  const p = norm(event);
  if (st.cur.kind === "pen") {
    const pts = st.cur.p;
    const dx = p.x - pts[pts.length - 2];
    const dy = p.y - pts[pts.length - 1];
    // Skip tiny micro-jitter so strokes stay super smooth and lightweight.
    if (Math.hypot(dx, dy) < 0.0012) return;
    pts.push(p.x, p.y);
    const now = Date.now();
    if (now - st.lastLive > 100 && st.rid) {
      st.lastLive = now;
      fb.set(R(`callRooms/${st.rid}/live/${st.me}`), st.cur).catch(() => {});
    }
  } else {
    st.cur.p[2] = p.x;
    st.cur.p[3] = p.y;
  }
  scheduleRedraw();
}

async function finish() {
  if (!st.cur) return;
  const cur = st.cur;
  st.cur = null;
  if (st.rid) {
    const valid = cur.kind === "pen" ? cur.p.length >= 2 : Math.hypot(cur.p[2] - cur.p[0], cur.p[3] - cur.p[1]) > 0.004;
    if (valid) {
      const data =
        cur.kind === "pen"
          ? { uid: st.me, c: cur.c, w: cur.w, e: cur.e, a: cur.a ?? 1, m: cur.m || "pen", p: cur.p }
          : { uid: st.me, t: "shp", k: cur.k, c: cur.c, w: cur.w, p: cur.p };
      st.redoStack = [];
      await saveItem(data);
    }
    if (cur.kind === "pen") fb.remove(R(`callRooms/${st.rid}/live/${st.me}`)).catch(() => {});
  }
  scheduleRedraw();
}

async function saveItem(data) {
  try {
    setSaveStatus("Syncing…", true);
    const key = fb.push(R(`callRooms/${st.rid}/board`)).key;
    await fb.set(R(`callRooms/${st.rid}/board/${key}`), data);
    st.mine.push(key);
    setSaveStatus("Synced", false);
    paintTools();
    return key;
  } catch (err) {
    setSaveStatus("Offline", false);
    toast.error(errMsg(err));
    return null;
  }
}

async function addTextAt(p) {
  if (!st.rid) return;
  const text = await askText({ title: "Type on the board", placeholder: "Write the text to place here", okText: "Place" });
  if (!text) return;
  st.redoStack = [];
  await saveItem({ uid: st.me, t: "txt", c: st.color, w: st.width, p: [p.x, p.y], s: text.slice(0, 300) });
}

// Used by the calculator: puts the text in the middle of the board.
function placeText(text) {
  if (!canDraw()) return toast.warning("You cannot draw on this board right now.");
  st.redoStack = [];
  saveItem({ uid: st.me, t: "txt", c: st.color, w: st.width, p: [0.5, 0.45], s: String(text).slice(0, 300) });
  toast.success("Result placed on the board.");
}

async function undo() {
  if (!st.rid || !canDraw()) return;
  const key = st.mine.pop();
  if (!key) return toast.info("Nothing to undo.");
  const saved = st.strokes.get(key);
  if (saved) st.redoStack.push(saved);
  setSaveStatus("Syncing…", true);
  await fb.remove(R(`callRooms/${st.rid}/board/${key}`)).catch(err => toast.error(errMsg(err)));
  setSaveStatus("Synced", false);
  paintTools();
}

async function redo() {
  if (!st.rid || !canDraw()) return;
  const data = st.redoStack.pop();
  if (!data) return toast.info("Nothing to redo.");
  await saveItem(data);
}

async function clearBoard() {
  if (!st.rid) return;
  if (st.host) {
    const ok = await confirmBox({
      title: "Clear entire board?",
      message: "This will clear everyone's drawings on the shared whiteboard.",
      okText: "Clear all",
      cancelText: "Cancel",
      danger: true
    });
    if (!ok) return;
    setSaveStatus("Syncing…", true);
    await fb.remove(R(`callRooms/${st.rid}/board`)).catch(err => toast.error(errMsg(err)));
    st.mine = [];
    st.redoStack = [];
    setSaveStatus("Synced", false);
    paintTools();
    return;
  }
  if (st.locked) return toast.warning("The host has locked the board.");
  if (!st.mine.length) return toast.info("You have no drawings to clear.");
  const ok = await confirmBox({
    title: "Clear your drawings?",
    message: "Only your strokes will be removed. Other participants' work will stay.",
    okText: "Clear mine",
    cancelText: "Cancel",
    danger: true
  });
  if (!ok) return;
  const keys = [...st.mine];
  st.mine = [];
  st.redoStack = [];
  setSaveStatus("Syncing…", true);
  for (const key of keys) {
    await fb.remove(R(`callRooms/${st.rid}/board/${key}`)).catch(() => {});
  }
  setSaveStatus("Synced", false);
  paintTools();
}

function toggleLock() {
  if (!st.host || !st.rid) return;
  fb.set(R(`callRooms/${st.rid}/boardLocked`), !st.locked).catch(err => toast.error(errMsg(err)));
}

function paintTools() {
  $$("[data-tool]").forEach(btn => btn.classList.toggle("on", btn.dataset.tool === st.tool));
  $$("#boardColors [data-c]").forEach(btn => btn.classList.toggle("on", btn.dataset.c.toLowerCase() === st.color.toLowerCase()));
  const wb = $("#boardWidth");
  if (wb) wb.value = st.width;
  const bg = $("#boardGrid");
  if (bg) {
    bg.innerHTML = `${icon("grid")}<span>${GRID_NAMES[st.grid]}</span>`;
    bg.classList.toggle("on", st.grid > 0);
  }
  if (paper) {
    paper.classList.toggle("grid-on", st.grid === 1);
    paper.classList.toggle("graph-on", st.grid === 2);
  }
  const lockBtn = $("#boardLock");
  if (lockBtn) {
    lockBtn.hidden = !st.host;
    lockBtn.innerHTML = `${icon(st.locked ? "unlock" : "lock")}<span>${st.locked ? "Unlock board" : "Lock board"}</span>`;
    lockBtn.classList.toggle("on", st.locked);
  }
  const clearBtn = $("#boardClear");
  if (clearBtn) clearBtn.innerHTML = `${icon("trash")}<span>${st.host ? "Clear all" : "Clear mine"}</span>`;
  const undoBtn = $("#boardUndo");
  if (undoBtn) undoBtn.disabled = !canDraw() || !st.mine.length;
  const redoBtn = $("#boardRedo");
  if (redoBtn) redoBtn.disabled = !canDraw() || !st.redoStack.length;
  if (canvas) canvas.classList.toggle("readonly", !canDraw());

  let note = "";
  if (st.locked && !st.host) note = "The host has locked the board. You can watch along.";
  if (st.locked && st.host) note = "Board is locked. Only you can draw.";
  const noteEl = $("#boardNote");
  if (noteEl) noteEl.textContent = note;
}

// ---------- Smooth Canvas Rendering (requestAnimationFrame batched) ----------
function scheduleRedraw() {
  if (st.rafId) return;
  st.rafId = requestAnimationFrame(() => {
    st.rafId = 0;
    redraw();
  });
}

function drawItem(item, alpha) {
  if (!item) return;
  if (item.t === "txt") return drawText(item, alpha);
  if (item.t === "shp" || item.kind === "shape") return drawShape(item, alpha);
  return drawPen(item, alpha);
}

function drawPen(stroke, alpha) {
  const pts = toArr(stroke.p);
  if (pts.length < 2) return;
  const width = Number(stroke.w) || 6;
  const baseAlpha = Number.isFinite(Number(stroke.a)) ? Number(stroke.a) : 1;
  g.save();
  g.globalAlpha = Math.min(1, alpha * baseAlpha);
  g.lineCap = "round";
  g.lineJoin = "round";
  g.globalCompositeOperation = stroke.e ? "destination-out" : "source-over";
  g.strokeStyle = stroke.c || "#ffffff";
  g.fillStyle = stroke.c || "#ffffff";
  g.lineWidth = width;
  g.beginPath();
  if (pts.length < 4) {
    g.arc(pts[0] * W, pts[1] * H, width / 2, 0, Math.PI * 2);
    g.fill();
  } else if (pts.length === 4) {
    g.moveTo(pts[0] * W, pts[1] * H);
    g.lineTo(pts[2] * W, pts[3] * H);
    g.stroke();
  } else {
    // Quadratic Bézier midpoint smoothing for fluid mouse, touch, and stylus drawing.
    g.moveTo(pts[0] * W, pts[1] * H);
    for (let i = 2; i < pts.length - 2; i += 2) {
      const xc = ((pts[i] + pts[i + 2]) / 2) * W;
      const yc = ((pts[i + 1] + pts[i + 3]) / 2) * H;
      g.quadraticCurveTo(pts[i] * W, pts[i + 1] * H, xc, yc);
    }
    const last = pts.length - 2;
    g.lineTo(pts[last] * W, pts[last + 1] * H);
    g.stroke();
  }
  g.restore();
}

function drawText(item, alpha) {
  const p = toArr(item.p);
  if (p.length < 2) return;
  const size = 16 + (Number(item.w) || 6) * 2.4;
  g.save();
  g.globalAlpha = alpha;
  g.fillStyle = item.c || "#ffffff";
  g.font = `600 ${size}px "Hind Siliguri", system-ui, sans-serif`;
  g.textBaseline = "top";
  String(item.s || "")
    .split("\n")
    .forEach((line, i) => g.fillText(line, p[0] * W, p[1] * H + i * size * 1.3));
  g.restore();
}

function drawShape(item, alpha) {
  const pts = toArr(item.p);
  if (pts.length < 4) return;
  const x1 = pts[0] * W;
  const y1 = pts[1] * H;
  const x2 = pts[2] * W;
  const y2 = pts[3] * H;
  const width = Number(item.w) || 6;
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = item.c || "#ffffff";
  g.lineWidth = width;
  g.lineCap = "round";
  g.lineJoin = "round";
  g.beginPath();
  if (item.k === "line") {
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
  } else if (item.k === "arrow") {
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    const head = 14 + width * 2;
    g.moveTo(x2, y2);
    g.lineTo(x2 - head * Math.cos(angle - 0.45), y2 - head * Math.sin(angle - 0.45));
    g.moveTo(x2, y2);
    g.lineTo(x2 - head * Math.cos(angle + 0.45), y2 - head * Math.sin(angle + 0.45));
  } else if (item.k === "rect") {
    g.rect(Math.min(x1, x2), Math.min(y1, y2), Math.abs(x2 - x1), Math.abs(y2 - y1));
  } else if (item.k === "circle") {
    const rx = Math.max(Math.abs(x2 - x1) / 2, 0.5);
    const ry = Math.max(Math.abs(y2 - y1) / 2, 0.5);
    g.ellipse((x1 + x2) / 2, (y1 + y2) / 2, rx, ry, 0, 0, Math.PI * 2);
  }
  g.stroke();
  g.restore();
}

function redraw() {
  if (!g) return;
  g.clearRect(0, 0, W, H);
  st.strokes.forEach(item => drawItem(item, 1));
  Object.entries(st.live).forEach(([uid, stroke]) => {
    if (uid !== st.me && stroke) drawItem(stroke, 0.85);
  });
  if (st.cur) drawItem(st.cur, 0.92);
}

// ---------- Pro Whiteboard Controls (Redo, Custom HEX Color, Zoom, Fullscreen, PNG, PDF, Sync Status) ----------
function applyBoardZoom() {
  if (!canvas) return;
  canvas.style.transformOrigin = "center center";
  canvas.style.transform = `scale(${boardZoom})`;
  const lbl = $("#boardZoomPct");
  if (lbl) lbl.textContent = `${Math.round(boardZoom * 100)}%`;
}

function mountAdvancedBoardControls() {
  const host = $("#boardLock")?.parentElement;
  if (!host || $("#boardExportPng")) return;

  // Add Redo right after Undo
  const undoBtn = $("#boardUndo");
  if (undoBtn && !$("#boardRedo")) {
    const redoBtn = document.createElement("button");
    redoBtn.type = "button";
    redoBtn.className = "chip";
    redoBtn.id = "boardRedo";
    redoBtn.innerHTML = `${icon("redo")}<span>Redo</span>`;
    redoBtn.addEventListener("click", redo);
    undoBtn.insertAdjacentElement("afterend", redoBtn);
  }

  const wrap = document.createElement("span");
  wrap.className = "xm-board-ext";
  wrap.style.cssText = "display:inline-flex;align-items:center;gap:6px;margin-left:4px;flex-wrap:wrap";
  wrap.innerHTML = `
    <input type="color" id="boardCustomColor" value="#ffffff" title="Custom color" aria-label="Custom color" style="width:28px;height:28px;padding:0;border:0;background:none;cursor:pointer">
    <input type="text" id="boardHexColor" value="#ffffff" maxlength="7" aria-label="HEX color" title="Custom HEX color" style="width:74px;padding:4px 6px;border-radius:8px;border:1px solid var(--line);background:var(--panel);color:var(--text);font-size:12px;font-family:monospace">
    <button type="button" class="chip" id="boardPencil" title="Pencil" aria-label="Pencil">${icon("pencil")}<span>Pencil</span></button>
    <button type="button" class="chip" id="boardHighlighter" title="Highlighter marker" aria-label="Highlighter">${icon("highlighter")}<span>Marker</span></button>
    <button type="button" class="chip" id="boardZoomOut" title="Zoom out" aria-label="Zoom out">−</button>
    <small id="boardZoomPct" style="min-width:40px;text-align:center;font-weight:600">100%</small>
    <button type="button" class="chip" id="boardZoomIn" title="Zoom in" aria-label="Zoom in">+</button>
    <button type="button" class="chip" id="boardZoomReset" title="Fit to screen" aria-label="Fit to screen">Fit</button>
    <button type="button" class="chip" id="boardFullscreen" title="Fullscreen board" aria-label="Fullscreen board">${icon("expand")}<span>Full</span></button>
    <button type="button" class="chip" id="boardExportPng" title="Export PNG" aria-label="Export PNG">${icon("download")}<span>PNG</span></button>
    <button type="button" class="chip" id="boardPrint" title="Print or save PDF" aria-label="Print or save PDF">PDF</button>
    <small id="boardSaveStatus" class="xm-board-status" aria-live="polite">Synced</small>
  `;
  host.appendChild(wrap);

  $("#boardCustomColor")?.addEventListener("input", e => {
    st.color = e.target.value;
    const hx = $("#boardHexColor");
    if (hx) hx.value = st.color;
    if (st.tool === "erase") st.tool = "pen";
    paintTools();
  });
  $("#boardHexColor")?.addEventListener("change", e => {
    let val = e.target.value.trim();
    if (!val.startsWith("#")) val = "#" + val;
    if (isHex(val)) {
      st.color = val.toLowerCase();
      const cc = $("#boardCustomColor");
      if (cc) cc.value = st.color;
      if (st.tool === "erase") st.tool = "pen";
      paintTools();
    } else {
      e.target.value = st.color;
      toast.warning("Enter a valid HEX color like #ef4444.");
    }
  });
  $("#boardPencil")?.addEventListener("click", () => { st.tool = "pencil"; paintTools(); });
  $("#boardHighlighter")?.addEventListener("click", () => { st.tool = "highlighter"; paintTools(); });
  $("#boardZoomIn")?.addEventListener("click", () => { boardZoom = Math.min(2.5, +(boardZoom + 0.15).toFixed(2)); applyBoardZoom(); });
  $("#boardZoomOut")?.addEventListener("click", () => { boardZoom = Math.max(0.5, +(boardZoom - 0.15).toFixed(2)); applyBoardZoom(); });
  $("#boardZoomReset")?.addEventListener("click", () => { boardZoom = 1; applyBoardZoom(); });
  $("#boardFullscreen")?.addEventListener("click", toggleBoardFullscreen);
  $("#boardExportPng")?.addEventListener("click", exportBoardPNG);
  $("#boardPrint")?.addEventListener("click", printBoard);
}

export function toggleBoardFullscreen() {
  const el = $("#boardPanel");
  if (!el) return;
  if (document.fullscreenElement === el) document.exitFullscreen?.().catch(() => {});
  else el.requestFullscreen?.().catch(() => toast.warning("Fullscreen is unavailable in this browser."));
}

export function exportBoardPNG() {
  if (!canvas) return toast.warning("Open a whiteboard first.");
  try {
    const out = document.createElement("canvas");
    out.width = W; out.height = H;
    const og = out.getContext("2d");
    og.fillStyle = "#111114";
    og.fillRect(0, 0, W, H);
    og.drawImage(canvas, 0, 0);
    const link = document.createElement("a");
    link.download = `xmarni-board-${Date.now()}.png`;
    link.href = out.toDataURL("image/png");
    link.click();
    toast.success("Whiteboard exported as PNG.");
  } catch {
    toast.error("Could not export whiteboard.");
  }
}

export function printBoard() {
  if (!canvas) return toast.warning("Open a whiteboard first.");
  try {
    const dataUrl = canvas.toDataURL("image/png");
    const win = window.open("", "_blank", "width=1024,height=640");
    if (!win) return toast.warning("Allow pop-ups to print or save as PDF.");
    const doc = win.document;
    doc.title = "ξmarni Whiteboard";
    doc.body.style.cssText = "margin:0;background:#111;display:grid;place-items:center;min-height:100vh";
    const img = doc.createElement("img");
    img.src = dataUrl;
    img.style.cssText = "max-width:100%;height:auto";
    img.onload = () => win.print();
    doc.body.appendChild(img);
    doc.close();
  } catch {
    toast.error("Could not open print preview.");
  }
}
