// Profile: Ultimate Profile Customization Studio (Identity, Appearance, Sections & Links, Templates)
// with live preview, strict sanitization, Cancel, Reset to Default, and Save to Firebase.
import * as fb from "./firebase.js";
import {$, $$, esc, toast, busy, errMsg, COLORS, clamp, initials, posStyle, confirmBox, stripEmoji } from "./ui.js";
import { icon } from "./icons.js";
import { PostList } from "./feed.js";
import { badgeInlineHTML } from "./badges.js";
import {
  DEFAULT_CUSTOM,
  SAFE_FONTS,
  PROFILE_TEMPLATES,
  AVATAR_SHAPES,
  COVER_EFFECTS,
  SURFACE_MODES,
  CARD_STYLES,
  SPACING_MODES,
  ANIMATIONS,
  PATTERNS,
  ONLINE_PREFS,
  DEFAULT_SECTION_TITLES,
  sanitizeCustom,
  buildCardVars,
  cardClassList,
  renderOnlineDot,
  renderCustomSections,
  contrastRatio,
  safeUrl
} from "./profile-theme.js";

let ctx = null;
let built = false;
let draft = null;
let uploadTarget = "cover";
let activeTab = "identity";
let myPosts = null;

export function initProfile(context) {
  ctx = context;
}

export function onProfileShow() {
  if (!built) build();
  const me = ctx.me();
  if (!me) return;
  loadDraftFrom(me);
  fillForm();
  paint();
}

function loadDraftFrom(me) {
  draft = JSON.parse(JSON.stringify(me));
  draft.avatarPos = draft.avatarPos || { x: 0, y: 0, z: 1 };
  draft.coverPos = draft.coverPos || { x: 0, y: 0, z: 1 };
  draft.username = draft.username || "";
  draft.custom = sanitizeCustom(
    {
      ...(draft.custom || {}),
      avatarShape: draft.custom?.avatarShape || draft.avatarShape || "circle",
      accent: draft.custom?.accent || draft.accent || "#F23963"
    },
    draft.accent || "#F23963"
  );
}

const optList = (arr, cur) =>
  arr.map(v => `<option value="${esc(v)}"${v === cur ? " selected" : ""}>${esc(v.charAt(0).toUpperCase() + v.slice(1))}</option>`).join("");

function build() {
  built = true;
  const fontOpts = Object.entries(SAFE_FONTS)
    .map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`)
    .join("");
  const tplCards = PROFILE_TEMPLATES.map(t => `
    <button type="button" class="pc-tpl" data-tpl="${esc(t.id)}">
      <div class="pc-tpl-bar" style="background:linear-gradient(${t.patch.gradAngle || 135}deg, ${t.patch.gradStart || t.patch.bgColor}, ${t.patch.accent})"></div>
      <b>${esc(t.name)}</b>
      <small>${esc(t.desc)}</small>
    </button>
  `).join("");

  $("#meView").innerHTML = `
    <div class="page profile-page">
      <div class="pf-preview xm-pc" id="pfPreviewCard">
        <img id="pfBgImg" class="pc-bg-img" alt="" hidden>
        <div class="cover" id="pfCover">
          <img id="pfCoverImg" alt="" draggable="false" hidden>
          <span class="cover-hint">Drag to move</span>
        </div>
        <div class="pf-id">
          <div class="pc-av-wrap">
            <div class="pf-av" id="pfAv" title="Drag to move">
              <img id="pfAvImg" alt="" draggable="false" hidden>
              <span id="pfAvInit"></span>
            </div>
            <span id="pfOnlineHost"></span>
          </div>
          <div class="pf-name">
            <h2 id="pfName"></h2>
            <p id="pfStatus"></p>
            <small id="pfEid"></small>
          </div>
        </div>
        <div class="pc-sections" id="pfSections"></div>
      </div>

      <div class="card-glass pf-tools">
        <div class="pc-tabs" role="tablist">
          <button type="button" class="pc-tab on" data-pctab="identity">Identity</button>
          <button type="button" class="pc-tab" data-pctab="appearance">Appearance</button>
          <button type="button" class="pc-tab" data-pctab="sections">Sections &amp; Links</button>
          <button type="button" class="pc-tab" data-pctab="templates">Templates</button>
        </div>

        <!-- TAB 1: IDENTITY -->
        <div class="pc-pane on" data-pcpane="identity">
          <div class="pf-row">
            <button class="btn sm ghost" type="button" id="pfCoverBtn">${icon("image")}Cover photo</button>
            <label class="range">Cover zoom <input type="range" id="pfCoverZoom" min="1" max="3" step="0.01"></label>
            <button class="btn sm ghost" type="button" id="pfCoverReset">Reset</button>
          </div>
          <div class="pf-row">
            <button class="btn sm ghost" type="button" id="pfAvBtn">${icon("user")}Profile photo</button>
            <label class="range">Photo zoom <input type="range" id="pfAvZoom" min="1" max="3" step="0.01"></label>
            <button class="btn sm ghost" type="button" id="pfAvReset">Reset</button>
          </div>
          <div class="pf-grid">
            <label>Display name <input id="pfNameIn" maxlength="32" autocomplete="name"></label>
            <label>Username <input id="pfUserIn" maxlength="24" placeholder="yourname"></label>
            <label>Status text <input id="pfStatusIn" maxlength="60" placeholder="Studying, Busy, Available"></label>
            <label>Status symbol <input id="pfEmojiIn" maxlength="8" placeholder="Short text symbol, no emoji"></label>
            <label>Online display
              <select id="pfOnlineSel">${optList(ONLINE_PREFS, "show")}</select>
            </label>
            <label>Cover effect
              <select id="pfCoverFx">${optList(COVER_EFFECTS, "none")}</select>
            </label>
            <label class="wide">Bio <textarea id="pfBioIn" maxlength="200" rows="2" placeholder="A line about you"></textarea></label>
            <label>Photo shape
              <select id="pfShapeSel">${optList(AVATAR_SHAPES, "circle")}</select>
            </label>
            <label class="range">Photo size <input type="range" id="pfAvSize" min="72" max="132" step="2"></label>
            <label class="range">Border width <input type="range" id="pfAvBorderW" min="0" max="8" step="1"></label>
            <label class="range">Photo glow <input type="range" id="pfAvGlow" min="0" max="100" step="5"></label>
            <div class="wide pc-color-item">
              <span>Avatar border color</span>
              <input type="color" id="pfAvBorderC">
            </div>
          </div>
        </div>

        <!-- TAB 2: APPEARANCE -->
        <div class="pc-pane" data-pcpane="appearance">
          <div class="pf-row">
            <button class="btn sm ghost" type="button" id="pfBgBtn">${icon("image")}Background image</button>
            <button class="btn sm ghost" type="button" id="pfBgClear">Remove image</button>
            <label style="display:flex;align-items:center;gap:6px;font-size:13px"><input type="checkbox" id="pfUseGrad"> Use gradient</label>
          </div>
          <div class="pc-color-row">
            <label class="pc-color-item"><span>Accent</span><input type="color" id="pfAccentIn"></label>
            <label class="pc-color-item"><span>Text color</span><input type="color" id="pfTextC"></label>
            <label class="pc-color-item"><span>Solid BG</span><input type="color" id="pfBgC"></label>
            <label class="pc-color-item"><span>Grad start</span><input type="color" id="pfGradA"></label>
            <label class="pc-color-item"><span>Grad end</span><input type="color" id="pfGradB"></label>
            <label class="pc-color-item"><span>Border</span><input type="color" id="pfBorderC"></label>
          </div>
          <p class="pc-contrast-warn hidden" id="pfContrastWarn">Low text contrast detected — consider adjusting Text color or Background for readability.</p>
          <div class="pf-grid">
            <label class="range">Gradient angle <input type="range" id="pfGradAngle" min="0" max="360" step="5"></label>
            <label>Surface style <select id="pfSurface">${optList(SURFACE_MODES, "dark")}</select></label>
            <label>Card style <select id="pfCardStyle">${optList(CARD_STYLES, "glass")}</select></label>
            <label>Font family <select id="pfFont">${fontOpts}</select></label>
            <label class="range">Font size <input type="range" id="pfFontScale" min="85" max="125" step="5"></label>
            <label class="range">Card radius <input type="range" id="pfRadius" min="0" max="32" step="2"></label>
            <label class="range">Border width <input type="range" id="pfBorderW" min="0" max="4" step="1"></label>
            <label class="range">Shadow <input type="range" id="pfShadow" min="0" max="100" step="5"></label>
            <label class="range">Glow effect <input type="range" id="pfGlow" min="0" max="100" step="5"></label>
            <label>Spacing <select id="pfSpacing">${optList(SPACING_MODES, "normal")}</select></label>
            <label>Animation <select id="pfAnim">${optList(ANIMATIONS, "none")}</select></label>
            <label>Pattern <select id="pfPattern">${optList(PATTERNS, "none")}</select></label>
          </div>
          <div class="swatches" id="pfColors"></div>
        </div>

        <!-- TAB 3: SECTIONS & LINKS -->
        <div class="pc-pane" data-pcpane="sections">
          <div class="pf-grid">
            <label class="wide">Profile banner text <input id="pfBannerTxt" maxlength="100" placeholder="Welcome to my ξmarni profile"></label>
            <label>Banner symbol <input id="pfBannerEm" maxlength="8" placeholder="Short text symbol, no emoji"></label>
            <label class="pc-color-item"><span>Banner color</span><input type="color" id="pfBannerC"></label>
          </div>
          <span class="hint">Arrange, rename, or hide profile sections:</span>
          <div id="pfSecOrder" style="display:grid;gap:8px"></div>
          <span class="hint" style="margin-top:6px">Social &amp; personal links (https:// only, up to 6):</span>
          <div id="pfLinksList" style="display:grid;gap:8px"></div>
          <button class="btn sm ghost" type="button" id="pfAddLink">${icon("plus")}Add link</button>
        </div>

        <!-- TAB 4: TEMPLATES -->
        <div class="pc-pane" data-pcpane="templates">
          <p class="hint">Pick a ready-made template, then tweak any color, font, or section freely.</p>
          <div class="pc-tpl-grid">${tplCards}</div>
        </div>

        <div class="health" style="margin-top:14px">
          <div class="pf-row">
            <button class="btn sm ghost" type="button" id="pfHealth">${icon("sparkle")}Check my setup</button>
            <small class="hint">Shows exactly what is not working, if anything.</small>
          </div>
          <ul class="list plain" id="pfHealthOut"></ul>
        </div>

        <div class="pc-actions-bar">
          <button class="btn sm ghost" type="button" id="pfResetAll">Reset default</button>
          <button class="btn sm ghost" type="button" id="pfCancel">Cancel</button>
          <button class="btn" type="button" id="pfSave">Save profile</button>
        </div>
        <input type="file" id="pfFile" accept="image/jpeg,image/png,image/webp,image/gif" hidden>
      </div>

      <section class="me-posts">
        <button class="post-trigger card-glass" type="button" data-open-post><span class="pt-ic">${icon("plus")}</span><span class="pt-text">What's on your mind?</span><span class="pt-tools">${icon("image")}${icon("film")}${icon("mic")}</span></button>
        <h3>My posts</h3>
        <div id="myPosts"></div>
      </section>
      <button class="about-teaser card-glass" type="button" data-go="about"><span class="ab-ic">${icon("info")}</span><span class="at-txt"><b>About Emarni</b><small>Our mission, our vision, and the team behind it</small></span><span class="at-go">${icon("chevright")}</span></button>
    </div>`;

  $("#pfColors").innerHTML = COLORS.map(c => `<button type="button" data-c="${c}" style="background:${c}" aria-label="Accent ${c}"></button>`).join("");

  // Tabs
  $$("[data-pctab]").forEach(btn => btn.addEventListener("click", () => {
    activeTab = btn.dataset.pctab;
    $$("[data-pctab]").forEach(b => b.classList.toggle("on", b.dataset.pctab === activeTab));
    $$("[data-pcpane]").forEach(p => p.classList.toggle("on", p.dataset.pcpane === activeTab));
  }));

  // Identity bindings
  const on = (sel, ev, fn) => $(sel)?.addEventListener(ev, fn);
  on("#pfNameIn", "input", e => { draft.displayName = e.target.value; paint(); });
  on("#pfUserIn", "input", e => { draft.username = e.target.value.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24); paint(); });
  on("#pfStatusIn", "input", e => { draft.status = e.target.value; paint(); });
  on("#pfEmojiIn", "input", e => { draft.custom.statusEmoji = stripEmoji(e.target.value).slice(0, 8); e.target.value = draft.custom.statusEmoji; paint(); });
  on("#pfOnlineSel", "change", e => { draft.custom.onlinePref = e.target.value; paint(); });
  on("#pfCoverFx", "change", e => { draft.custom.coverEffect = e.target.value; paint(); });
  on("#pfBioIn", "input", e => { draft.bio = e.target.value; paint(); });
  on("#pfShapeSel", "change", e => { draft.custom.avatarShape = e.target.value; draft.avatarShape = e.target.value; paint(); });
  on("#pfAvSize", "input", e => { draft.custom.avatarSize = Number(e.target.value); paint(); });
  on("#pfAvBorderW", "input", e => { draft.custom.avatarBorderWidth = Number(e.target.value); paint(); });
  on("#pfAvGlow", "input", e => { draft.custom.avatarGlow = Number(e.target.value); paint(); });
  on("#pfAvBorderC", "input", e => { draft.custom.avatarBorderColor = e.target.value; paint(); });

  // Appearance bindings
  on("#pfUseGrad", "change", e => { draft.custom.useGradient = e.target.checked; paint(); });
  on("#pfAccentIn", "input", e => { draft.custom.accent = e.target.value; draft.accent = e.target.value; paint(); });
  on("#pfTextC", "input", e => { draft.custom.textColor = e.target.value; paint(); });
  on("#pfBgC", "input", e => { draft.custom.bgColor = e.target.value; paint(); });
  on("#pfGradA", "input", e => { draft.custom.gradStart = e.target.value; paint(); });
  on("#pfGradB", "input", e => { draft.custom.gradEnd = e.target.value; paint(); });
  on("#pfBorderC", "input", e => { draft.custom.borderColor = e.target.value; paint(); });
  on("#pfGradAngle", "input", e => { draft.custom.gradAngle = Number(e.target.value); paint(); });
  on("#pfSurface", "change", e => { draft.custom.surface = e.target.value; paint(); });
  on("#pfCardStyle", "change", e => { draft.custom.cardStyle = e.target.value; paint(); });
  on("#pfFont", "change", e => { draft.custom.font = e.target.value; paint(); });
  on("#pfFontScale", "input", e => { draft.custom.fontScale = Number(e.target.value); paint(); });
  on("#pfRadius", "input", e => { draft.custom.cardRadius = Number(e.target.value); paint(); });
  on("#pfBorderW", "input", e => { draft.custom.borderWidth = Number(e.target.value); paint(); });
  on("#pfShadow", "input", e => { draft.custom.shadowStrength = Number(e.target.value); paint(); });
  on("#pfGlow", "input", e => { draft.custom.glowStrength = Number(e.target.value); paint(); });
  on("#pfSpacing", "change", e => { draft.custom.spacing = e.target.value; paint(); });
  on("#pfAnim", "change", e => { draft.custom.animation = e.target.value; paint(); });
  on("#pfPattern", "change", e => { draft.custom.pattern = e.target.value; paint(); });

  on("#pfColors", "click", e => {
    const btn = e.target.closest("[data-c]");
    if (btn) {
      draft.accent = btn.dataset.c;
      draft.custom.accent = btn.dataset.c;
      draft.custom.avatarBorderColor = btn.dataset.c;
      fillForm();
      paint();
    }
  });

  // Banner & Links
  on("#pfBannerTxt", "input", e => { draft.custom.bannerText = e.target.value; paint(); });
  on("#pfBannerEm", "input", e => { draft.custom.bannerEmoji = stripEmoji(e.target.value).slice(0, 8); e.target.value = draft.custom.bannerEmoji; paint(); });
  on("#pfBannerC", "input", e => { draft.custom.bannerColor = e.target.value; paint(); });
  on("#pfAddLink", "click", () => {
    if (!Array.isArray(draft.custom.links)) draft.custom.links = [];
    if (draft.custom.links.length >= 6) return toast("You can add up to 6 links.");
    draft.custom.links.push({ label: "", url: "" });
    renderLinksEditor();
  });

  // Templates
  $$("[data-tpl]").forEach(btn => btn.addEventListener("click", () => {
    const tpl = PROFILE_TEMPLATES.find(t => t.id === btn.dataset.tpl);
    if (!tpl) return;
    draft.custom = sanitizeCustom({ ...draft.custom, ...tpl.patch }, tpl.patch.accent);
    draft.accent = draft.custom.accent;
    draft.avatarShape = draft.custom.avatarShape;
    fillForm();
    paint();
    toast(`Applied "${tpl.name}" template. Click Save to publish.`);
  }));

  // Photos & Background
  on("#pfCoverZoom", "input", e => setZoom("coverPos", e.target.value));
  on("#pfAvZoom", "input", e => setZoom("avatarPos", e.target.value));
  on("#pfCoverReset", "click", () => { draft.coverPos = { x: 0, y: 0, z: 1 }; fillForm(); paint(); });
  on("#pfAvReset", "click", () => { draft.avatarPos = { x: 0, y: 0, z: 1 }; fillForm(); paint(); });
  on("#pfCoverBtn", "click", () => pickFile("cover"));
  on("#pfAvBtn", "click", () => pickFile("avatar"));
  on("#pfBgBtn", "click", () => pickFile("bg"));
  on("#pfBgClear", "click", () => { draft.custom.bgURL = ""; draft.custom.bgPath = ""; paint(); toast("Background image removed."); });
  on("#pfFile", "change", onFilePicked);

  // Actions
  on("#pfResetAll", "click", async () => {
    if (!(await confirmBox({ title: "Reset customizations?", message: "All profile colors, fonts, and layout customizations will return to default.", okText: "Reset", cancelText: "Cancel", danger: true }))) return;
    draft.custom = sanitizeCustom({ ...DEFAULT_CUSTOM });
    draft.accent = DEFAULT_CUSTOM.accent;
    draft.avatarShape = "circle";
    fillForm();
    paint();
    toast("Reset to default. Click Save profile to apply.");
  });
  on("#pfCancel", "click", () => {
    loadDraftFrom(ctx.me());
    fillForm();
    paint();
    toast("Unsaved changes discarded.");
  });
  on("#pfSave", "click", save);
  on("#pfHealth", "click", runCheck);

  bindDrag($("#pfCover"), "coverPos");
  bindDrag($("#pfAv"), "avatarPos");

  myPosts = new PostList($("#myPosts"), {
    source: "user",
    uid: ctx.me().uid,
    emptyText: "You have not posted yet. Share a photo, video or voice note."
  });
  myPosts.start();
}

function renderSectionEditor() {
  const host = $("#pfSecOrder");
  if (!host) return;
  const c = draft.custom;
  host.innerHTML = c.sectionOrder.map((id, i) => {
    const shown = !c.hiddenSections.includes(id);
    return `<div class="pc-sec-row" data-sec="${id}">
      <input type="checkbox" ${shown ? "checked" : ""} title="Show section">
      <input type="text" maxlength="36" value="${esc(c.sectionTitles[id] || DEFAULT_SECTION_TITLES[id])}" placeholder="${esc(id)} title">
      <button class="btn sm ghost" type="button" data-mv="-1"${i === 0 ? " disabled" : ""}>↑</button>
      <button class="btn sm ghost" type="button" data-mv="1"${i === c.sectionOrder.length - 1 ? " disabled" : ""}>↓</button>
    </div>`;
  }).join("");

  host.querySelectorAll(".pc-sec-row").forEach(row => {
    const id = row.dataset.sec;
    row.querySelector('input[type="checkbox"]').addEventListener("change", e => {
      const set = new Set(draft.custom.hiddenSections);
      if (e.target.checked) set.delete(id); else set.add(id);
      draft.custom.hiddenSections = [...set];
      paint();
    });
    row.querySelector('input[type="text"]').addEventListener("input", e => {
      draft.custom.sectionTitles[id] = e.target.value;
      paint();
    });
    row.querySelectorAll("[data-mv]").forEach(btn => btn.addEventListener("click", () => {
      const dir = Number(btn.dataset.mv);
      const arr = [...draft.custom.sectionOrder];
      const idx = arr.indexOf(id);
      const target = idx + dir;
      if (target < 0 || target >= arr.length) return;
      [arr[idx], arr[target]] = [arr[target], arr[idx]];
      draft.custom.sectionOrder = arr;
      renderSectionEditor();
      paint();
    }));
  });
}

function renderLinksEditor() {
  const host = $("#pfLinksList");
  if (!host) return;
  const links = draft.custom.links || [];
  host.innerHTML = links.map((l, i) => `
    <div class="pc-link-row" data-li="${i}">
      <input type="text" maxlength="32" data-f="label" placeholder="Label (e.g. Portfolio)" value="${esc(l.label || "")}">
      <input type="url" maxlength="200" data-f="url" placeholder="https://..." value="${esc(l.url || "")}">
      <button class="btn sm danger" type="button" data-del="${i}">×</button>
    </div>
  `).join("");
  host.querySelectorAll(".pc-link-row").forEach(row => {
    const idx = Number(row.dataset.li);
    row.querySelectorAll("input").forEach(inp => inp.addEventListener("input", () => {
      draft.custom.links[idx][inp.dataset.f] = inp.value;
      paint();
    }));
    row.querySelector("[data-del]").addEventListener("click", () => {
      draft.custom.links.splice(idx, 1);
      renderLinksEditor();
      paint();
    });
  });
}

function fillForm() {
  const c = draft.custom;
  $("#pfNameIn").value = draft.displayName || "";
  $("#pfUserIn").value = draft.username || "";
  $("#pfStatusIn").value = draft.status || "";
  $("#pfEmojiIn").value = stripEmoji(c.statusEmoji || "");
  $("#pfOnlineSel").value = c.onlinePref;
  $("#pfCoverFx").value = c.coverEffect;
  $("#pfBioIn").value = draft.bio || "";
  $("#pfShapeSel").value = c.avatarShape;
  $("#pfAvSize").value = c.avatarSize;
  $("#pfAvBorderW").value = c.avatarBorderWidth;
  $("#pfAvGlow").value = c.avatarGlow;
  $("#pfAvBorderC").value = c.avatarBorderColor;
  $("#pfCoverZoom").value = draft.coverPos.z;
  $("#pfAvZoom").value = draft.avatarPos.z;

  $("#pfUseGrad").checked = Boolean(c.useGradient);
  $("#pfAccentIn").value = c.accent;
  $("#pfTextC").value = c.textColor;
  $("#pfBgC").value = c.bgColor;
  $("#pfGradA").value = c.gradStart;
  $("#pfGradB").value = c.gradEnd;
  $("#pfBorderC").value = c.borderColor;
  $("#pfGradAngle").value = c.gradAngle;
  $("#pfSurface").value = c.surface;
  $("#pfCardStyle").value = c.cardStyle;
  $("#pfFont").value = c.font;
  $("#pfFontScale").value = c.fontScale;
  $("#pfRadius").value = c.cardRadius;
  $("#pfBorderW").value = c.borderWidth;
  $("#pfShadow").value = c.shadowStrength;
  $("#pfGlow").value = c.glowStrength;
  $("#pfSpacing").value = c.spacing;
  $("#pfAnim").value = c.animation;
  $("#pfPattern").value = c.pattern;

  $("#pfBannerTxt").value = c.bannerText || "";
  $("#pfBannerEm").value = stripEmoji(c.bannerEmoji || "");
  $("#pfBannerC").value = c.bannerColor;

  renderSectionEditor();
  renderLinksEditor();
}

function setZoom(key, raw) {
  draft[key].z = Number(raw);
  clampPos(key);
  paint();
}

function clampPos(key) {
  const limit = ((draft[key].z - 1) / 2) * 100;
  draft[key].x = clamp(draft[key].x, -limit, limit);
  draft[key].y = clamp(draft[key].y, -limit, limit);
}

function bindDrag(box, key) {
  let start = null;
  box.addEventListener("pointerdown", event => {
    if (event.target.closest("button, input")) return;
    box.setPointerCapture(event.pointerId);
    start = { x: event.clientX, y: event.clientY, px: draft[key].x, py: draft[key].y };
    box.classList.add("dragging");
  });
  box.addEventListener("pointermove", event => {
    if (!start) return;
    const rect = box.getBoundingClientRect();
    draft[key].x = start.px + ((event.clientX - start.x) / rect.width) * 100;
    draft[key].y = start.py + ((event.clientY - start.y) / rect.height) * 100;
    clampPos(key);
    paint();
  });
  const stop = () => {
    start = null;
    box.classList.remove("dragging");
  };
  box.addEventListener("pointerup", stop);
  box.addEventListener("pointercancel", stop);
}

function paint() {
  const d = draft;
  const c = sanitizeCustom(d.custom, d.accent);
  const card = $("#pfPreviewCard");
  if (!card) return;
  card.className = `pf-preview ${cardClassList(c)}`;
  card.setAttribute("style", buildCardVars(c));

  const bgImg = $("#pfBgImg");
  if (c.bgURL) {
    if (bgImg.getAttribute("src") !== c.bgURL) bgImg.src = c.bgURL;
    bgImg.hidden = false;
  } else {
    bgImg.hidden = true;
  }

  const cover = $("#pfCover");
  const coverImg = $("#pfCoverImg");
  if (d.coverURL) {
    if (coverImg.getAttribute("src") !== d.coverURL) coverImg.src = d.coverURL;
    coverImg.style.cssText = posStyle(d.coverPos);
    coverImg.hidden = false;
    cover.style.background = "";
  } else {
    coverImg.hidden = true;
    cover.style.background = `radial-gradient(circle at 18% 20%, ${c.accent}77, transparent 60%), linear-gradient(135deg, #0a0a0a, #3f0d0d)`;
  }

  const avImg = $("#pfAvImg");
  avImg.hidden = !d.photoURL;
  if (d.photoURL) {
    if (avImg.getAttribute("src") !== d.photoURL) avImg.src = d.photoURL;
    avImg.style.cssText = posStyle(d.avatarPos);
  }
  $("#pfAvInit").textContent = d.photoURL ? "" : initials(d.displayName);
  $("#pfOnlineHost").innerHTML = renderOnlineDot(c.onlinePref);

  $("#pfName").innerHTML = `${esc(d.displayName || "")}${badgeInlineHTML(d.uid || ctx?.me?.()?.uid || fb.getCurrentUser?.()?.uid)}`;
  const statusLine = [stripEmoji(c.statusEmoji), d.status].filter(Boolean).join(" ");
  $("#pfStatus").textContent = statusLine;
  $("#pfEid").textContent = [d.username ? `@${d.username}` : "", `Emarni ID: ${d.emarniId || ""}`].filter(Boolean).join(" · ");

  $("#pfSections").innerHTML = renderCustomSections(c, { ...d, bio: d.bio });

  const bgRef = c.useGradient ? c.gradStart : c.bgColor;
  const ratio = contrastRatio(c.textColor, bgRef);
  $("#pfContrastWarn")?.classList.toggle("hidden", ratio >= 3.2);

  $$("#pfColors [data-c]").forEach(b => b.classList.toggle("on", b.dataset.c.toLowerCase() === c.accent.toLowerCase()));
  $("#pfCoverZoom").value = d.coverPos.z;
  $("#pfAvZoom").value = d.avatarPos.z;
}

function pickFile(target) {
  uploadTarget = target;
  $("#pfFile").click();
}

async function onFilePicked(event) {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
  if (!allowed.includes(file.type)) return toast("Only JPG, PNG, WebP or GIF images are allowed.");
  if (file.size > 8 * 1024 * 1024) return toast("Image must be under 8 MB.");

  const button = uploadTarget === "cover" ? $("#pfCoverBtn") : uploadTarget === "bg" ? $("#pfBgBtn") : $("#pfAvBtn");
  busy(button, true, "Saving");
  try {
    const isCover = uploadTarget === "cover" || uploadTarget === "bg";
    const saved = await fb.saveMediaRecord({
      file,
      kind: "image",
      maxSide: isCover ? fb.MEDIA_LIMITS.coverMaxSide : fb.MEDIA_LIMITS.avatarMaxSide,
      capBytes: isCover ? fb.MEDIA_LIMITS.coverCapBytes : fb.MEDIA_LIMITS.avatarCapBytes
    });
    if (uploadTarget === "cover") {
      draft.coverURL = saved.url;
      draft.coverPath = saved.path;
      draft.coverPos = { x: 0, y: 0, z: 1 };
    } else if (uploadTarget === "bg") {
      draft.custom.bgURL = saved.url;
      draft.custom.bgPath = saved.path;
    } else {
      draft.photoURL = saved.url;
      draft.photoPath = saved.path;
      draft.avatarPos = { x: 0, y: 0, z: 1 };
    }
    fillForm();
    paint();
    toast("Image ready. Click Save profile to publish.");
  } catch (err) {
    toast(errMsg(err));
  } finally {
    busy(button, false);
  }
}

async function save() {
  const name = (draft.displayName || "").trim();
  if (name.length < 2 || name.length > 32) return toast("Display name must be 2 to 32 characters.");
  const invalidLink = (draft.custom.links || []).find(l => l.url && !safeUrl(l.url, false));
  if (invalidLink) return toast("Links must start with https:// or http://");
  const cleanCustom = sanitizeCustom(draft.custom, draft.accent);
  const btn = $("#pfSave");
  busy(btn, true, "Saving");
  try {
    const next = await fb.saveProfile({
      displayName: name,
      username: String(draft.username || "").trim().replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 24),
      status: (draft.status || "").trim().slice(0, 60),
      bio: (draft.bio || "").trim().slice(0, 200),
      accent: cleanCustom.accent,
      avatarShape: cleanCustom.avatarShape === "squircle" ? "squircle" : "circle",
      photoURL: draft.photoURL || "",
      photoPath: draft.photoPath || "",
      avatarPos: draft.avatarPos,
      coverURL: draft.coverURL || "",
      coverPath: draft.coverPath || "",
      coverPos: draft.coverPos,
      custom: cleanCustom
    });
    ctx.setMe(next);
    loadDraftFrom(next);
    paint();
    toast("Profile saved and synced!");
  } catch (err) {
    toast(errMsg(err));
  } finally {
    busy(btn, false);
  }
}

async function runCheck() {
  const btn = $("#pfHealth");
  const out = $("#pfHealthOut");
  btn.disabled = true;
  out.innerHTML = `<li class="none">Checking the database, feed and media records...</li>`;
  try {
    const rows = await fb.runHealthCheck();
    out.innerHTML = rows
      .map(r => `<li class="item health-row ${r.ok ? "ok" : "bad"}"><span class="pill ${r.ok ? "green" : "red"}">${r.ok ? "OK" : "Fix"}</span><div class="grow"><b>${esc(r.name)}</b><small>${esc(r.message)}</small></div></li>`)
      .join("");
  } catch (err) {
    out.innerHTML = "";
    toast(errMsg(err));
  } finally {
    btn.disabled = false;
  }
}
