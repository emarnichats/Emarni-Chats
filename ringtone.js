// Call ringing.
// Primary sound: the bundled EMARNI ringtone file assets/emarni-ringtone.mp3 (looping for
// incoming calls, quieter loop for the caller's ringback). Synthesised Web Audio tones remain
// as an automatic fallback when the audio file cannot play (autoplay lock, unsupported codec,
// or missing asset). Browsers block sound until the person has tapped the page, so the first
// tap unlocks both layers.
import { getPref } from "./prefs.js?v=9";

let ctx = null;
let timer = 0;
let current = null;
const subs = new Set();

let mp3El = null;
let mp3Failed = false;

const PATTERN = {
  incoming: { period: 3200, bursts: [0, 0.7], dur: 0.5, freq: [480, 620], gain: 0.3 },
  ringback: { period: 4200, bursts: [0], dur: 1.2, freq: [425, 425], gain: 0.14 }
};

function audio() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  return ctx;
}

function ensureMp3() {
  if (!mp3El) {
    try {
      mp3El = new Audio("assets/emarni-ringtone.mp3");
      mp3El.loop = true;
      mp3El.preload = "auto";
      mp3El.addEventListener("error", () => { mp3Failed = true; });
    } catch (e) {
      mp3Failed = true;
    }
  }
  return mp3El;
}

function callsAllowed() {
  return getPref("soundMaster") !== false && getPref("soundCalls") !== false;
}

export function soundReady() {
  if (ctx && ctx.state === "running") return true;
  const el = mp3El;
  return Boolean(el && el.readyState >= 2);
}

function emit() {
  const ok = soundReady();
  subs.forEach(fn => fn(ok));
}

export function onSoundChange(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}

// Call from a tap or key press. Safe to call many times.
export function unlockSound() {
  const a = audio();
  if (a && a.state !== "running") a.resume().then(emit).catch(() => {});
  // Unlock the MP3 element with a muted play on the first user gesture.
  const el = ensureMp3();
  if (el && !mp3Failed) {
    try {
      el.muted = true;
      el.play().then(() => {
        el.pause();
        el.currentTime = 0;
        el.muted = false;
      }).catch(() => { /* autoplay still locked; synth fallback will ring */ });
    } catch (e) { /* ignore */ }
  }
  emit();
  return soundReady();
}

// Unlocks sound on the first interaction anywhere in the app.
export function initRingtone() {
  ["pointerdown", "keydown", "touchstart"].forEach(type => {
    document.addEventListener(type, () => unlockSound(), { capture: true, passive: true });
  });
  ensureMp3();
}

// ---------- Synthesised fallback tones ----------
function tone(a, f1, f2, start, dur, vol) {
  const t = a.currentTime + start;
  const gain = a.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.03);
  gain.setValueAtTime(vol, t + dur - 0.08);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  gain.connect(a.destination);
  [f1, f2].forEach(freq => {
    const osc = a.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    osc.connect(gain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  });
}

function synthPlay(kind) {
  const a = audio();
  if (!a || a.state !== "running") return;
  const p = PATTERN[kind];
  p.bursts.forEach(offset => tone(a, p.freq[0], p.freq[1], offset, p.dur, p.gain));
  if (kind === "incoming") navigator.vibrate?.([350, 200, 350]);
}

function startSynth(kind) {
  synthPlay(kind);
  timer = setInterval(() => synthPlay(kind), PATTERN[kind].period);
}

export function startRing(kind) {
  stopRing();
  const allowed = callsAllowed();
  current = kind;

  if (!allowed) { emit(); return; }

  const el = ensureMp3();
  let mp3Started = false;
  if (el && !mp3Failed) {
    try {
      el.volume = kind === "ringback" ? 0.35 : 1;
      const p = el.play();
      if (p) {
        p.then(() => { mp3Started = true; emit(); })
          .catch(() => { if (current === kind) startSynth(kind); });
        mp3Started = true;
      }
    } catch (e) { mp3Failed = true; }
  }
  if (!mp3Started) startSynth(kind);
  emit();
}

export function stopRing() {
  clearInterval(timer);
  timer = 0;
  current = null;
  const el = mp3El;
  if (el) {
    try { el.pause(); el.currentTime = 0; } catch (e) { /* ignore */ }
  }
  navigator.vibrate?.(0);
}

export const startRingback = () => startRing("ringback");

export function stopRingback() {
  if (current === "ringback") stopRing();
}

// Short two-note chime for a new message. Silent until the page has been tapped once.
let lastChime = 0;
export function ping() {
  const a = audio();
  if (!a || a.state !== "running") return;
  const now = Date.now();
  if (now - lastChime < 600) return;
  lastChime = now;
  const t = a.currentTime;
  [880, 1174].forEach((freq, i) => {
    const start = t + i * 0.12;
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = "sine";
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.3);
    gain.connect(gain);
    osc.connect(a.destination);
    osc.start(start);
    osc.stop(start + 0.32);
  });
}
