// Audio and video calls. Peers connect directly (WebRTC); the database only carries signalling.
// Mesh design: for each pair, the smaller user id creates the offer. Works well up to about 4 people.
// Optimized for instant call UI, parallel media + signalling setup, ordered signal queue,
// ICE candidate pooling, auto ICE restart, and OS notification Accept/Decline actions.
import * as fb from "./firebase.js";
import { $, toast, avatarHTML, errMsg } from "./ui.js";
import { icon } from "./icons.js";
import { initBoardUi, openBoard, closeBoard, toggleBoardPanel } from "./board.js";
import { notifyIncoming, notifyMissed } from "./notify.js";
import { playSound } from "./sounds.js";
import { initRingtone, startRing, stopRing, startRingback, stopRingback, unlockSound, soundReady, onSoundChange } from "./ringtone.js";

// Fast public STUN servers + pre-gathered ICE candidate pool for quicker connection.
// For calls across strict symmetric NAT/corporate firewalls, add a TURN server here.
const RTC_CONFIG = {
  iceCandidatePoolSize: 10,
  bundlePolicy: "max-bundle",
  iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
    { urls: "stun:stun.cloudflare.com:3478" }
  ]
};
// Optional TURN relay servers for strict symmetric NAT / corporate firewalls.
// SECURITY: never commit static credentials in this public file. Deploy a short-lived token
// issuer (a Firebase Function returning TURN username + credential) and set
// window.EMARNI_CALL_CONFIG.turnServers = [{ urls:"turn:host:3478", username, credential }]
// before the call starts; the array below then merges automatically.
try {
  const extraTurns = (window.EMARNI_CALL_CONFIG && window.EMARNI_CALL_CONFIG.turnServers) || [];
  if (Array.isArray(extraTurns) && extraTurns.length) RTC_CONFIG.iceServers.push(...extraTurns);
} catch { /* config absent in static preview */ }

const INVITE_TTL = 60 * 1000;
const RING_TIMEOUT = 60 * 1000;
const NO_ANSWER = 60 * 1000;

const R = path => fb.ref(fb.db, path);

let ctx = null;
let session = null;
const ringing = { rid: null, timer: 0, invite: null };
let clockId = 0;
let screenStream = null;
let facingMode = "user";

export function initCalls(context) {
  ctx = context;
  initBoardUi();

  // Re-bind controls cleanly (avoid duplicate listeners if re-initialized).
  const bind = (sel, fn) => {
    const el = $(sel);
    if (!el) return;
    el.onclick = fn;
  };
  bind("#btnMic", toggleMic);
  bind("#btnCam", toggleCam);
  bind("#btnBoard", () => toggleBoardPanel());
  bind("#btnHang", hangUp);
  mountAdvancedCallControls();
  initRingtone();

  bind("#ringSound", () => {
    unlockSound();
    if (ringing.rid) startRing("incoming");
  });
  onSoundChange(ok => {
    const rs = $("#ringSound");
    if (rs) rs.hidden = ok || !ringing.rid;
  });

  const meUid = ctx.me()?.uid;
  if (!meUid) return;

  const invitesRef = R(`userCalls/${meUid}`);
  fb.onChildAdded(invitesRef, snap => handleInvite(snap.key, snap.val()));
  fb.onChildRemoved(invitesRef, snap => {
    if (ringing.rid === snap.key) hideRing();
  });

  // Handle Accept / Decline tapped directly from PC or phone OS notification.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", event => {
      const msg = event.data;
      if (msg?.type === "xm-call-action" && msg.rid) {
        if (msg.action === "accept") acceptCall(msg.rid);
        else if (msg.action === "decline") declineCall(msg.rid);
      }
    });
  }

  // Native Android notification actions (no service worker inside the app WebView) post the
  // same message shape to the window, so Accept/Decline buttons control the live call UI.
  window.addEventListener("message", event => {
    const msg = event.data;
    if (msg?.type === "xm-call-action" && msg.rid) {
      if (msg.action === "accept") acceptCall(msg.rid);
      else if (msg.action === "decline") declineCall(msg.rid);
    }
  });

  // Handle URL launch from notification when app was reopened.
  try {
    const params = new URLSearchParams(location.search);
    const action = params.get("callAction");
    const rid = params.get("rid");
    if (action && rid) {
      history.replaceState(null, "", location.pathname + location.hash);
      if (action === "accept") setTimeout(() => acceptCall(rid), 150);
      else if (action === "decline") setTimeout(() => declineCall(rid), 150);
    }
  } catch { /* ignore */ }
}

// ---------- Media ----------
async function getMedia(type) {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("Calls need HTTPS and a modern browser.");
  }
  const constraints = {
    audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    video: type === "video"
      ? { width: { ideal: 1280, max: 1280 }, height: { ideal: 720, max: 720 }, facingMode }
      : false
  };
  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err) {
    // If video camera fails or is busy, fall back cleanly to audio so the call still connects.
    if (type === "video" && (err?.name === "NotFoundError" || err?.name === "NotReadableError" || err?.name === "OverconstrainedError")) {
      toast("Camera unavailable — joining with audio only.");
      return navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    throw err;
  }
}

function mediaMessage(err) {
  if (err?.name === "NotAllowedError") return "Allow microphone and camera access in your browser to call.";
  if (err?.name === "NotFoundError") return "No microphone or camera found on this device.";
  return errMsg(err);
}

// ---------- Starting and joining (parallelized for instant setup) ----------
export async function startCall({ type, targets, title }) {
  if (session || ringing.rid) return toast("Finish your current call first");
  if (!targets?.length) return toast("Nobody to call here");
  unlockSound();

  const me = ctx.me();
  const rid = fb.push(R("callRooms")).key;
  const now = Date.now();

  // Create session & open call UI IMMEDIATELY (0ms perceived delay).
  session = {
    rid,
    type,
    title: title || "Call",
    host: true,
    targets: [...targets],
    local: null,
    startedAt: now,
    connectedAt: 0,
    noAnswerFired: false,
    micOn: true,
    camOn: type === "video",
    peers: new Map(),
    names: new Map(),
    queues: new Map(),
    unsubs: [],
    noAnswer: 0,
    ended: false
  };
  showCallView();
  addTile(me.uid, me, true, { cam: session.camOn, mic: true });
  startRingback();
  session.noAnswer = setTimeout(noAnswer, NO_ANSWER);

  // Run media capture and room creation IN PARALLEL instead of sequentially.
  const mediaPromise = getMedia(type);
  const roomPromise = fb.set(R(`callRooms/${rid}`), {
    createdBy: me.uid,
    type,
    title: title || "Call",
    boardLocked: false,
    createdAt: now,
    participants: {
      [me.uid]: { name: me.displayName || "User", joinedAt: now, cam: type === "video", mic: true }
    }
  });

  // As soon as the room exists, ring all targets immediately (even while camera warms up!).
  const invitePromise = roomPromise.then(() => {
    if (!session || session.rid !== rid || session.ended) return;
    const updates = {};
    targets.forEach(uid => {
      updates[`userCalls/${uid}/${rid}`] = {
        from: me.uid,
        fromName: me.displayName || "Emarni user",
        type,
        title: title || "Call",
        createdAt: Date.now()
      };
    });
    return fb.update(fb.ref(fb.db), updates);
  });

  let local = null;
  try {
    local = await mediaPromise;
    if (!session || session.rid !== rid || session.ended) {
      local.getTracks().forEach(t => t.stop());
      return;
    }
    session.local = local;
    session.camOn = local.getVideoTracks().length > 0 && type === "video";
    attachLocal();
    updateFlags(me.uid, { mic: session.micOn, cam: session.camOn });
  } catch (err) {
    toast(mediaMessage(err));
    await hangUp();
    return;
  }

  try {
    await Promise.all([roomPromise, invitePromise]);
    if (!session || session.rid !== rid || session.ended) return;
    const myPart = R(`callRooms/${rid}/participants/${me.uid}`);
    fb.onDisconnect(myPart).remove().catch(() => {});
    watchSignals(rid, me.uid);
    watchParticipants(rid, me.uid);
    try { openBoard({ rid, me: me.uid, host: true }); } catch {}
    // Ensure any already-present peer gets our local tracks.
    attachLocalTracksToPeers();
  } catch (err) {
    toast(errMsg(err));
    await hangUp();
  }
}

async function acceptCall(rid) {
  if (session) return;
  unlockSound();
  const me = ctx.me();
  if (!me?.uid) return;
  const cachedInvite = ringing.rid === rid ? ringing.invite : null;
  hideRing();

  // Fetch room metadata and acquire mic/camera IN PARALLEL.
  const roomPromise = fb.get(R(`callRooms/${rid}`)).catch(err => {
    console.error("[ξmarni acceptCall]", err);
    return null;
  });
  const mediaPromise = getMedia(cachedInvite?.type || "audio");

  const roomSnap = await roomPromise;
  const room = roomSnap?.val();
  if (!room) {
    mediaPromise.then(s => s?.getTracks().forEach(t => t.stop())).catch(() => {});
    return toast("This call has already ended");
  }

  let local = null;
  try {
    local = await mediaPromise;
    // If invite didn't know it was video but room is video, upgrade track cleanly.
    if (room.type === "video" && local.getVideoTracks().length === 0) {
      const vid = await getMedia("video").catch(() => null);
      if (vid) {
        local.getTracks().forEach(t => t.stop());
        local = vid;
      }
    }
  } catch (err) {
    return toast(mediaMessage(err));
  }

  const now = Date.now();
  session = {
    rid,
    type: room.type || "audio",
    title: room.title || "Call",
    host: room.createdBy === me.uid,
    targets: [],
    local,
    startedAt: now,
    micOn: true,
    camOn: (room.type === "video") && local.getVideoTracks().length > 0,
    peers: new Map(),
    names: new Map(),
    queues: new Map(),
    unsubs: [],
    noAnswer: 0,
    ended: false
  };
  showCallView();
  addTile(me.uid, me, true, { cam: session.camOn, mic: true });
  attachLocal();

  try {
    const myPart = R(`callRooms/${rid}/participants/${me.uid}`);
    fb.onDisconnect(myPart).remove().catch(() => {});
    await fb.set(myPart, { name: me.displayName || "User", joinedAt: now, cam: session.camOn, mic: true });
    fb.remove(R(`userCalls/${me.uid}/${rid}`)).catch(() => {});
    watchSignals(rid, me.uid);
    watchParticipants(rid, me.uid);
    try { openBoard({ rid, me: me.uid, host: session.host }); } catch {}
  } catch (err) {
    toast(errMsg(err));
    await hangUp();
  }
}

// ---------- Ringing (instant display, no blocking room check) ----------
function handleInvite(rid, invite) {
  if (!invite || session || ringing.rid) return;
  const me = ctx.me()?.uid;
  if (!me) return;
  if (Date.now() - (Number(invite.createdAt) || 0) > INVITE_TTL) {
    fb.remove(R(`userCalls/${me}/${rid}`)).catch(() => {});
    return;
  }

  // Show incoming call UI & OS notification IMMEDIATELY.
  showRing(rid, invite);

  // Verify room exists in the background; auto-hide only if gone.
  fb.get(R(`callRooms/${rid}`))
    .then(snap => {
      if (!snap.exists() && ringing.rid === rid) {
        fb.remove(R(`userCalls/${me}/${rid}`)).catch(() => {});
        hideRing();
      }
    })
    .catch(() => {});
}

function showRing(rid, invite) {
  notifyIncoming(invite, rid);
  ringing.rid = rid;
  ringing.invite = invite;
  const caller = ctx.author(invite.from) || { displayName: invite.fromName };
  const avEl = $("#ringAv");
  if (avEl) avEl.innerHTML = avatarHTML(caller, "xl");
  const nameEl = $("#ringName");
  if (nameEl) nameEl.textContent = invite.fromName || caller.displayName || "Someone";
  const kind = invite.type === "video" ? "Video call" : "Audio call";
  const typeEl = $("#ringType");
  if (typeEl) typeEl.textContent = invite.title ? `${kind} · ${invite.title}` : kind;
  $("#ringView")?.classList.add("open");
  const acc = $("#ringAccept");
  const dec = $("#ringDecline");
  if (acc) acc.onclick = () => acceptCall(rid);
  if (dec) dec.onclick = () => declineCall(rid);
  startRing("incoming");
  const rs = $("#ringSound");
  if (rs) rs.hidden = soundReady();
  clearTimeout(ringing.timer);
  ringing.timer = setTimeout(() => missedCall(rid, invite), RING_TIMEOUT);
}

function hideRing() {
  clearTimeout(ringing.timer);
  stopRing();
  ringing.rid = null;
  ringing.invite = null;
  $("#ringView")?.classList.remove("open");
}

async function declineCall(rid, logStatus = "declined") {
  const invite = ringing.rid === rid ? ringing.invite : null;
  if (ringing.rid === rid) hideRing();
  const me = ctx.me();
  if (me?.uid) await fb.remove(R(`userCalls/${me.uid}/${rid}`)).catch(() => {});
  if (invite?.from && invite.from !== me?.uid && logStatus) {
    fb.logCallInChat({
      otherUid: invite.from,
      callType: invite.type || "audio",
      status: logStatus,
      durationSec: 0,
      profile: me
    }).catch(() => {});
  }
}

// ---------- Signalling with per-peer ordered queue ----------
function send(to, data) {
  if (!session || session.ended) return;
  fb.push(R(`callRooms/${session.rid}/signals/${to}`), {
    from: ctx.me().uid,
    ...data,
    at: Date.now()
  }).catch(err => console.error("[ξmarni call signal]", err));
}

function watchSignals(rid, me) {
  session.unsubs.push(
    fb.onChildAdded(R(`callRooms/${rid}/signals/${me}`), snap => {
      const signal = snap.val();
      fb.remove(snap.ref).catch(() => {});
      if (!signal || !session || session.ended) return;
      const from = signal.from;
      const prev = session.queues.get(from) || Promise.resolve();
      const next = prev
        .then(() => handleSignal(signal))
        .catch(err => console.error("[ξmarni signal queue]", err));
      session.queues.set(from, next);
    })
  );
}

async function handleSignal(signal) {
  if (!session || session.ended) return;
  const from = signal.from;
  if (signal.kind === "ice") {
    if (!signal.candidate) return;
    const peer = peerFor(from);
    if (peer.remoteSet) await peer.pc.addIceCandidate(signal.candidate).catch(() => {});
    else peer.pending.push(signal.candidate);
    return;
  }
  if (signal.kind === "offer") {
    const peer = peerFor(from);
    await peer.pc.setRemoteDescription({ type: "offer", sdp: signal.sdp });
    peer.remoteSet = true;
    await flushIce(peer);
    const answer = await peer.pc.createAnswer();
    await peer.pc.setLocalDescription(answer);
    send(from, { kind: "answer", sdp: answer.sdp });
    return;
  }
  if (signal.kind === "answer") {
    const peer = session.peers.get(from);
    if (!peer || peer.pc.signalingState !== "have-local-offer") return;
    await peer.pc.setRemoteDescription({ type: "answer", sdp: signal.sdp });
    peer.remoteSet = true;
    await flushIce(peer);
  }
}

async function flushIce(peer) {
  const list = peer.pending.splice(0);
  for (const candidate of list) {
    await peer.pc.addIceCandidate(candidate).catch(() => {});
  }
}

function attachLocalTracksToPeers() {
  if (!session?.local) return;
  for (const peer of session.peers.values()) {
    const existing = new Set(peer.pc.getSenders().map(s => s.track?.id).filter(Boolean));
    session.local.getTracks().forEach(track => {
      if (!existing.has(track.id)) {
        try { peer.pc.addTrack(track, session.local); } catch {}
      }
    });
  }
}

function peerFor(uid) {
  let peer = session.peers.get(uid);
  if (peer) return peer;
  const pc = new RTCPeerConnection(RTC_CONFIG);
  peer = { uid, pc, pending: [], remoteSet: false, stream: new MediaStream(), retryTimer: 0 };
  session.peers.set(uid, peer);

  if (session.local) {
    session.local.getTracks().forEach(track => pc.addTrack(track, session.local));
  }

  pc.onicecandidate = event => {
    if (event.candidate) send(uid, { kind: "ice", candidate: event.candidate.toJSON() });
  };
  pc.ontrack = event => {
    if (!peer.stream.getTracks().some(t => t.id === event.track.id)) {
      peer.stream.addTrack(event.track);
    }
    attachRemote(uid, peer.stream);
  };
  pc.onconnectionstatechange = () => {
    const state = pc.connectionState;
    if (state === "connected") {
      clearTimeout(peer.retryTimer);
      setCallStatus("Connected");
    } else if (state === "disconnected") {
      setCallStatus("Reconnecting...");
      clearTimeout(peer.retryTimer);
      peer.retryTimer = setTimeout(() => {
        if (session && !session.ended && pc.connectionState === "disconnected") {
          try { pc.restartIce(); } catch {}
        }
      }, 2500);
    } else if (state === "failed") {
      setCallStatus("Connection lost — retrying...");
      try { pc.restartIce(); } catch {}
      toast(`Connection with ${session?.names.get(uid) || "someone"} had trouble. Retrying...`);
    }
  };
  return peer;
}

async function offerTo(uid) {
  const peer = peerFor(uid);
  try {
    const offer = await peer.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: session?.type === "video"
    });
    await peer.pc.setLocalDescription(offer);
    send(uid, { kind: "offer", sdp: offer.sdp });
  } catch (err) {
    toast(errMsg(err));
  }
}

function closePeer(uid) {
  const peer = session?.peers.get(uid);
  if (!peer) return;
  clearTimeout(peer.retryTimer);
  try { peer.pc.close(); } catch {}
  session.peers.delete(uid);
}

// ---------- Participants ----------
function watchParticipants(rid, me) {
  const base = R(`callRooms/${rid}/participants`);
  session.unsubs.push(
    fb.onChildAdded(base, snap => {
      if (!session || session.ended) return;
      const uid = snap.key;
      if (uid === me) return;
      markConnected();
      const info = snap.val() || {};
      session.names.set(uid, info.name || "Guest");
      addTile(uid, ctx.author(uid) || { displayName: info.name }, false, info);
      if (me < uid && !session.peers.has(uid)) offerTo(uid);
    })
  );
  session.unsubs.push(
    fb.onChildChanged(base, snap => {
      if (snap.key !== me) updateFlags(snap.key, snap.val() || {});
    })
  );
  session.unsubs.push(
    fb.onChildRemoved(base, snap => {
      closePeer(snap.key);
      tileOf(snap.key)?.remove();
    })
  );
}

// ---------- Tiles ----------
function tileOf(uid) {
  return $("#tiles")?.querySelector(`.tile[data-uid="${uid}"]`) || null;
}

function addTile(uid, profile, isMe, info = {}) {
  const container = $("#tiles");
  if (!container) return;
  let tile = tileOf(uid);
  if (!tile) {
    tile = document.createElement("div");
    tile.className = `tile${isMe ? " me" : ""}`;
    tile.dataset.uid = uid;
    tile.innerHTML = `
      <video playsinline autoplay${isMe ? " muted" : ""}></video>
      <div class="ph"></div>
      <span class="tag"></span>
      <span class="mic-state"></span>`;
    container.appendChild(tile);
  }
  tile.querySelector(".ph").innerHTML = avatarHTML(profile || {}, "xl");
  tile.querySelector(".tag").textContent = isMe ? "You" : profile?.displayName || info.name || "Guest";
  updateFlags(uid, info);
  const peer = session?.peers.get(uid);
  if (peer && !isMe) attachRemote(uid, peer.stream);
}

function updateFlags(uid, info) {
  const tile = tileOf(uid);
  if (!tile) return;
  tile.classList.toggle("cam-off", info.cam === false);
  const micEl = tile.querySelector(".mic-state");
  if (micEl) micEl.innerHTML = info.mic === false ? icon("micoff") : "";
}

function attachRemote(uid, stream) {
  const video = tileOf(uid)?.querySelector("video");
  if (!video) return;
  if (video.srcObject !== stream) video.srcObject = stream;
  video.muted = false;
  const playPromise = video.play?.();
  if (playPromise?.catch) {
    playPromise.catch(() => {
      const retry = () => {
        video.play?.().catch(() => {});
        document.removeEventListener("pointerdown", retry, true);
      };
      document.addEventListener("pointerdown", retry, true);
    });
  }
}

function attachLocal() {
  const meUid = ctx.me()?.uid;
  const video = meUid ? tileOf(meUid)?.querySelector("video") : null;
  if (video && session?.local) {
    video.srcObject = session.local;
    video.muted = true;
    video.play?.().catch(() => {});
  }
}

// ---------- Controls ----------
function toggleMic() {
  if (!session) return;
  session.micOn = !session.micOn;
  session.local?.getAudioTracks().forEach(track => {
    track.enabled = session.micOn;
  });
  const btn = $("#btnMic");
  if (btn) {
    btn.classList.toggle("off", !session.micOn);
    btn.title = session.micOn ? "Mute microphone" : "Unmute microphone";
    btn.setAttribute("aria-pressed", String(!session.micOn));
  }
  const meUid = ctx.me()?.uid;
  if (meUid) {
    fb.update(R(`callRooms/${session.rid}/participants/${meUid}`), { mic: session.micOn }).catch(() => {});
    updateFlags(meUid, { mic: session.micOn, cam: session.camOn });
  }
  toast(session.micOn ? "Microphone on" : "Microphone muted", 1200);
}

function toggleCam() {
  if (!session) return;
  if (session.type !== "video") return toast("Camera is only for video calls.");
  const tracks = session.local?.getVideoTracks() || [];
  if (!tracks.length) return toast("No camera track available.");
  session.camOn = !session.camOn;
  tracks.forEach(track => { track.enabled = session.camOn; });
  const btn = $("#btnCam");
  if (btn) {
    btn.classList.toggle("off", !session.camOn);
    btn.title = session.camOn ? "Turn off camera" : "Turn on camera";
    btn.setAttribute("aria-pressed", String(!session.camOn));
  }
  const meUid = ctx.me()?.uid;
  if (meUid) {
    fb.update(R(`callRooms/${session.rid}/participants/${meUid}`), { cam: session.camOn }).catch(() => {});
    updateFlags(meUid, { mic: session.micOn, cam: session.camOn });
  }
  toast(session.camOn ? "Camera on" : "Camera off", 1200);
}

async function hangUp() {
  const s = session;
  if (!s) return;
  s.ended = true;
  session = null;
  facingMode = "user";
  const me = ctx.me()?.uid;

  stopRingback();
  clearTimeout(s.noAnswer);
  playSound("callEnd");

  if (screenStream) {
    screenStream.getTracks().forEach(t => t.stop());
    screenStream = null;
    $("#btnScreen")?.classList.remove("on");
  }

  s.unsubs.forEach(off => { try { off(); } catch {} });
  s.peers.forEach(peer => {
    clearTimeout(peer.retryTimer);
    try { peer.pc.close(); } catch {}
  });
  s.local?.getTracks().forEach(track => { try { track.stop(); } catch {} });
  try { closeBoard(); } catch {}
  hideCallView();

  // Exit fullscreen / PiP if active.
  if (document.pictureInPictureElement) document.exitPictureInPicture?.().catch(() => {});
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});

  // Best-effort Firebase cleanup after UI closes instantly.
  if (!me) return;
  try {
    if (s.host && s.targets.length) {
      const rem = {};
      s.targets.forEach(uid => { rem[`userCalls/${uid}/${s.rid}`] = null; });
      await fb.update(fb.ref(fb.db), rem).catch(() => {});
    }
    const snap = await fb.get(R(`callRooms/${s.rid}/participants`));
    const parts = snap.val() || {};
    const others = Object.keys(parts).filter(uid => uid !== me);
    const durationSec = s.connectedAt ? Math.max(1, Math.round((Date.now() - s.connectedAt) / 1000)) : 0;
    const chatStatus = s.noAnswerFired ? "missed" : (s.connectedAt ? "ended" : "cancelled");
    if (s.host && s.targets.length === 1) {
      await fb.logCallInChat({
        otherUid: s.targets[0],
        callType: s.type,
        status: chatStatus,
        durationSec,
        profile: ctx.me()
      }).catch(() => {});
    }
    await fb.recordCallHistory(s.rid, {
      type: s.type,
      title: s.title || "Call",
      startedAt: s.startedAt || Date.now(),
      endedAt: Date.now(),
      endedBy: me,
      participants: Object.keys(parts),
      host: s.host ? me : Object.keys(parts)[0] || null,
      status: others.length ? "left_early" : chatStatus
    }).catch(() => {});
    if (!others.length) {
      await fb.remove(R(`callRooms/${s.rid}`)).catch(() => {});
    } else {
      await fb.remove(R(`callRooms/${s.rid}/participants/${me}`)).catch(() => {});
      await fb.remove(R(`callRooms/${s.rid}/live/${me}`)).catch(() => {});
      await fb.remove(R(`callRooms/${s.rid}/signals/${me}`)).catch(() => {});
    }
  } catch { /* best effort */ }
}

// ---------- Call screen ----------
function showCallView() {
  $("#callView")?.classList.add("open");
  const titleEl = $("#callTitle");
  if (titleEl) titleEl.textContent = session.title;
  const isVideo = session.type === "video";
  const btnCam = $("#btnCam");
  if (btnCam) {
    btnCam.hidden = !isVideo;
    btnCam.classList.toggle("off", !session.camOn);
  }
  const btnFlip = $("#btnFlipCam");
  if (btnFlip) btnFlip.hidden = !isVideo;
  const btnMic = $("#btnMic");
  if (btnMic) btnMic.classList.remove("off");
  setCallStatus(session.targets.length ? "Calling..." : "Joining...");
  $("#boardPanel")?.classList.remove("open");
  startClock();
}

function hideCallView() {
  $("#callView")?.classList.remove("open");
  const tiles = $("#tiles");
  if (tiles) tiles.innerHTML = "";
  clearInterval(clockId);
  clockId = 0;
}

function startClock() {
  const started = Date.now();
  clearInterval(clockId);
  const tick = () => {
    const total = Math.floor((Date.now() - started) / 1000);
    const pad = value => String(value).padStart(2, "0");
    const timerEl = $("#callTimer");
    if (timerEl) timerEl.textContent = `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
  };
  tick();
  clockId = setInterval(tick, 1000);
}

// ---------- Call status, connection, timeouts and missed calls ----------
function setCallStatus(text) {
  const el = $("#callStatus");
  if (el) el.textContent = text;
}

function markConnected() {
  stopRingback();
  clearTimeout(session?.noAnswer);
  if (session && !session.connectedAt) session.connectedAt = Date.now();
  setCallStatus("Connected");
  playSound("callConnected");
}

function noAnswer() {
  if (!session) return;
  session.noAnswerFired = true;
  toast("No answer. The call has ended.", 3500);
  hangUp();
}

function missedCall(rid, invite) {
  notifyMissed(invite);
  toast(`Missed ${invite.type === "video" ? "video" : "audio"} call from ${invite.fromName || "someone"}`, 4200);
  declineCall(rid, "missed");
}

// ---------- Extra Call Controls (Screen Share, Flip Cam, PiP, Fullscreen) ----------
function mountAdvancedCallControls() {
  const bar = $("#btnHang")?.parentElement;
  if (!bar) return;
  const ensure = (id, label, txt, handler) => {
    let b = $("#" + id);
    if (!b) {
      b = document.createElement("button");
      b.type = "button";
      b.id = id;
      b.className = "icon-btn xm-call-ext";
      b.title = label;
      b.setAttribute("aria-label", label);
      b.textContent = txt;
      bar.insertBefore(b, $("#btnHang"));
    }
    b.onclick = handler;
    return b;
  };
  ensure("btnScreen", "Share screen", "Share", toggleScreenShare);
  ensure("btnFlipCam", "Switch camera", "Flip", switchCamera);
  ensure("btnPiP", "Picture-in-Picture", "PiP", togglePiP);
  ensure("btnCallFs", "Fullscreen", "Full", toggleCallFullscreen);
}

async function replaceVideoTrack(newTrack, streamForAdd = null) {
  if (!session?.peers) return;
  for (const [uid, peer] of session.peers.entries()) {
    const pc = peer?.pc;
    if (!pc || pc.connectionState === "closed") continue;
    const sender = pc.getSenders().find(sd => sd.track?.kind === "video");
    if (sender) {
      await sender.replaceTrack(newTrack).catch(() => {});
    } else if (newTrack && streamForAdd) {
      try {
        pc.addTrack(newTrack, streamForAdd);
        if (typeof offerTo === "function") await offerTo(uid).catch(() => {});
      } catch {}
    }
  }
}

export async function toggleScreenShare() {
  if (!session) return toast.warning("Start a call first to share your screen.");
  const btn = $("#btnScreen");
  if (screenStream) {
    const oldStream = screenStream;
    screenStream = null;
    oldStream.getTracks().forEach(t => t.stop());
    const camTrack = session.local?.getVideoTracks?.()[0] || null;
    await replaceVideoTrack(camTrack || null);
    attachLocal();
    btn?.classList.remove("on");
    return toast.info("Screen sharing stopped.");
  }
  if (!navigator.mediaDevices?.getDisplayMedia) {
    return toast.warning("Screen sharing is not supported in this browser.");
  }
  try {
    screenStream = await navigator.mediaDevices.getDisplayMedia({ video: { cursor: "always" }, audio: false });
    const track = screenStream.getVideoTracks()[0];
    await replaceVideoTrack(track, screenStream);
    const meTile = tileOf(ctx.me()?.uid);
    const lv = meTile?.querySelector("video");
    if (lv) {
      lv.srcObject = screenStream;
      lv.muted = true;
      lv.play().catch(() => {});
    }
    track.addEventListener("ended", () => { if (screenStream) toggleScreenShare(); }, { once: true });
    btn?.classList.add("on");
    toast.success("Sharing your screen.");
  } catch (err) {
    screenStream = null;
    toast.warning(err?.name === "NotAllowedError" ? "Screen sharing permission denied." : "Could not start screen sharing.");
  }
}

export async function switchCamera() {
  if (!session || session.type !== "video") return toast("Camera switch works during video calls.");
  const prevFacing = facingMode;
  facingMode = facingMode === "user" ? "environment" : "user";
  try {
    const next = await navigator.mediaDevices.getUserMedia({ video: { facingMode }, audio: false });
    const newTrack = next.getVideoTracks()[0];
    const oldTrack = session.local?.getVideoTracks?.()[0];
    if (oldTrack) {
      session.local.removeTrack(oldTrack);
      oldTrack.stop();
    }
    session.local?.addTrack(newTrack);
    attachLocal();
    await replaceVideoTrack(newTrack);
    toast(facingMode === "user" ? "Switched to front camera." : "Switched to rear camera.");
  } catch {
    facingMode = prevFacing;
    toast("Only one camera detected or permission blocked.");
  }
}

export async function togglePiP() {
  const remoteVids = Array.from(document.querySelectorAll("#tiles .tile:not(.me) video"));
  const allVids = [...remoteVids, ...Array.from(document.querySelectorAll("#callView video, #tiles video"))];
  const target = allVids.find(v => v.readyState >= 2 && v.srcObject) || allVids[0];
  if (!target || !document.pictureInPictureEnabled) {
    return toast.warning("Picture-in-Picture is not available right now.");
  }
  try {
    if (document.pictureInPictureElement) {
      await document.exitPictureInPicture();
    } else {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      await target.requestPictureInPicture();
    }
  } catch {
    toast.warning("Could not toggle Picture-in-Picture.");
  }
}

export function toggleCallFullscreen() {
  const el = $("#callView") || document.documentElement;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  else el.requestFullscreen?.().catch(() => toast("Fullscreen unavailable in this browser."));
}
