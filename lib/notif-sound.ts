"use client";
import type { JenisPengumumanDTO } from "@/lib/notif-types";

// Pengaturan notifikasi & bunyi ciri khas JogSen.
// Memakai WAV PCM in-memory + HTMLAudioElement sebagai jalur utama agar 100% jalan
// di iPhone/iOS Safari (termasuk tombol Tes bunyi & saat AudioContext suspended),
// dengan fallback Web Audio API yang menunggu ctx.resume().
const SOUND_KEY = "jogsen:notif-sound";
const POPUP_KEY = "jogsen:notif-popup";

const SAMPLE_RATE = 16000;
const wavUrlCache: Partial<Record<JenisPengumumanDTO, string>> = {};
let sharedAudioEl: HTMLAudioElement | null = null;
let sharedCtx: AudioContext | null = null;
let sharedOut: AudioNode | null = null;

/** Deteksi kasar perangkat HP/tablet (Android / iOS). */
export function isMobileDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  return (
    /Android|iPhone|iPad|iPod|Mobile/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

/** Atur iOS 17+ AudioSession ke playback agar tombol Tes bunyi di iPhone tidak terbungkam mode ambient. */
function configureIosAudioSession() {
  if (typeof navigator === "undefined") return;
  const nav = navigator as unknown as { audioSession?: { type: string } };
  if (nav.audioSession) {
    try {
      nav.audioSession.type = "playback";
    } catch {
      // Abaikan kalau browser menolak pengubahan audioSession.
    }
  }
}

type NoteSpec = { freq: number; start: number; duration: number; gain: number; bright?: boolean };

const NOTES_PENGUMUMAN: NoteSpec[] = [
  { freq: 587.33, start: 0.0, duration: 0.22, gain: 0.34, bright: false },
  { freq: 739.99, start: 0.11, duration: 0.24, gain: 0.36, bright: false },
  { freq: 880.0, start: 0.22, duration: 0.28, gain: 0.38, bright: false },
  { freq: 1174.66, start: 0.34, duration: 0.52, gain: 0.42, bright: true },
];

const NOTES_PANGGILAN: NoteSpec[] = [
  { freq: 739.99, start: 0.0, duration: 0.2, gain: 0.42, bright: true },
  { freq: 880.0, start: 0.11, duration: 0.22, gain: 0.44, bright: true },
  { freq: 1174.66, start: 0.22, duration: 0.38, gain: 0.48, bright: true },
  { freq: 739.99, start: 0.64, duration: 0.2, gain: 0.45, bright: true },
  { freq: 880.0, start: 0.75, duration: 0.22, gain: 0.48, bright: true },
  { freq: 1318.51, start: 0.86, duration: 0.5, gain: 0.52, bright: true },
];

/** Bangun buffer WAV 16-bit PCM mono untuk nada khas JogSen (dipakai HTMLAudioElement di iOS/Android/PC). */
function buildJogsenWavUrl(jenis: JenisPengumumanDTO): string {
  const cached = wavUrlCache[jenis];
  if (cached) return cached;

  const notes = jenis === "PANGGILAN" ? NOTES_PANGGILAN : NOTES_PENGUMUMAN;
  const totalSec = jenis === "PANGGILAN" ? 1.45 : 0.95;
  const numSamples = Math.ceil(totalSec * SAMPLE_RATE);
  const mix = new Float32Array(numSamples);

  for (const n of notes) {
    const startIdx = Math.floor(n.start * SAMPLE_RATE);
    const lenSamples = Math.floor(n.duration * SAMPLE_RATE);
    const attackSamples = Math.max(1, Math.floor(0.012 * SAMPLE_RATE));
    const overtoneMult = n.bright ? 2.004 : 2.0;
    const overtoneAmt = n.bright ? 0.28 : 0.16;

    for (let i = 0; i < lenSamples; i++) {
      const idx = startIdx + i;
      if (idx >= numSamples) break;
      const t = i / SAMPLE_RATE;

      // Envelope cepat di awal lalu meluruh lembut seperti lonceng hangat.
      const env =
        i < attackSamples
          ? i / attackSamples
          : Math.exp(-4.2 * ((i - attackSamples) / Math.max(1, lenSamples - attackSamples)));

      const phase = 2 * Math.PI * n.freq * t;
      // Gelombang segitiga halus + sine fundamental + harmonik oktaf.
      const tri = (2 / Math.PI) * Math.asin(Math.sin(phase));
      const sample = (0.65 * tri + 0.55 * Math.sin(phase) + overtoneAmt * Math.sin(phase * overtoneMult)) * env * n.gain;
      mix[idx] += sample;
    }
  }

  // Soft limiter supaya lantang & jernih di speaker HP tanpa clipping.
  const buffer = new ArrayBuffer(44 + numSamples * 2);
  const view = new DataView(buffer);
  const writeStr = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + numSamples * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, SAMPLE_RATE, true);
  view.setUint32(28, SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, numSamples * 2, true);

  for (let i = 0; i < numSamples; i++) {
    const limited = Math.tanh(mix[i] * 1.35);
    const s16 = Math.max(-32768, Math.min(32767, Math.round(limited * 32767)));
    view.setInt16(44 + i * 2, s16, true);
  }

  // Pakai data: URI base64 (bukan blob: URL) agar andal di iOS Standalone PWA dan Android WebAPK.
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const url = `data:audio/wav;base64,${window.btoa(binary)}`;
  wavUrlCache[jenis] = url;
  return url;
}

function getSharedAudio(): HTMLAudioElement | null {
  if (typeof window === "undefined" || typeof Audio === "undefined") return null;
  if (!sharedAudioEl) {
    const el = new Audio();
    el.preload = "auto";
    el.setAttribute("playsinline", "true");
    sharedAudioEl = el;
  }
  return sharedAudioEl;
}

function getAudioOutput(): { ctx: AudioContext; out: AudioNode } | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx || !sharedOut) {
    try {
      const ctx = new Ctor();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-10, ctx.currentTime);
      comp.knee.setValueAtTime(12, ctx.currentTime);
      comp.ratio.setValueAtTime(6, ctx.currentTime);
      comp.attack.setValueAtTime(0.004, ctx.currentTime);
      comp.release.setValueAtTime(0.18, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.95, ctx.currentTime);
      comp.connect(master);
      master.connect(ctx.destination);

      sharedCtx = ctx;
      sharedOut = comp;
    } catch {
      return null;
    }
  }
  return { ctx: sharedCtx, out: sharedOut };
}

export function readSoundEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const v = window.localStorage.getItem(SOUND_KEY);
    return v === null ? true : v === "1";
  } catch {
    return true;
  }
}

export function writeSoundEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? "1" : "0");
  } catch {
    // Abaikan kalau storage diblokir browser.
  }
}

export function readPopupEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const v = window.localStorage.getItem(POPUP_KEY);
    return v === null ? true : v === "1";
  } catch {
    return true;
  }
}

export function writePopupEnabled(enabled: boolean) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(POPUP_KEY, enabled ? "1" : "0");
  } catch {
    // Abaikan kalau storage diblokir browser.
  }
}

export function unlockNotifAudio() {
  configureIosAudioSession();
  const audio = getAudioOutput();
  if (audio && audio.ctx.state === "suspended") {
    audio.ctx.resume().catch(() => {});
  }
}

function playViaWebAudio(jenis: JenisPengumumanDTO) {
  const audio = getAudioOutput();
  if (!audio) return;
  const { ctx, out } = audio;

  const schedule = () => {
    const notes = jenis === "PANGGILAN" ? NOTES_PANGGILAN : NOTES_PENGUMUMAN;
    for (const n of notes) {
      const t0 = ctx.currentTime + n.start;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(n.gain, t0 + 0.012);
      env.gain.exponentialRampToValueAtTime(n.gain * 0.42, t0 + n.duration * 0.35);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + n.duration);
      env.connect(out);

      const main = ctx.createOscillator();
      main.type = "triangle";
      main.frequency.setValueAtTime(n.freq, t0);
      const mainGain = ctx.createGain();
      mainGain.gain.setValueAtTime(0.75, t0);
      main.connect(mainGain);
      mainGain.connect(env);

      const body = ctx.createOscillator();
      body.type = "sine";
      body.frequency.setValueAtTime(n.freq, t0);
      const bodyGain = ctx.createGain();
      bodyGain.gain.setValueAtTime(0.55, t0);
      body.connect(bodyGain);
      bodyGain.connect(env);

      const overtone = ctx.createOscillator();
      overtone.type = "sine";
      overtone.frequency.setValueAtTime(n.freq * (n.bright ? 2.004 : 2), t0);
      const overtoneGain = ctx.createGain();
      overtoneGain.gain.setValueAtTime(n.bright ? 0.28 : 0.16, t0);
      overtone.connect(overtoneGain);
      overtoneGain.connect(env);

      main.start(t0);
      body.start(t0);
      overtone.start(t0);
      const stopAt = t0 + n.duration + 0.03;
      main.stop(stopAt);
      body.stop(stopAt);
      overtone.stop(stopAt);
    }
  };

  if (ctx.state === "suspended") {
    ctx.resume().then(schedule).catch(() => {});
  } else {
    schedule();
  }
}

/** Getar singkat di HP Android (browser yang mendukung Vibration API). */
export function vibrateNotif(jenis: JenisPengumumanDTO) {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(jenis === "PANGGILAN" ? [220, 90, 220, 90, 320] : [130, 60, 130]);
  } catch {
    // Abaikan kalau ditolak browser.
  }
}

/**
 * Mainkan bunyi ciri khas JogSen lewat HTMLAudioElement WAV (paling andal di iOS Safari & Android),
 * dengan fallback Web Audio API yang menunggu `ctx.resume()`.
 */
export function playNotifSound(jenis: JenisPengumumanDTO) {
  try {
    configureIosAudioSession();
    const el = getSharedAudio();
    if (el) {
      const url = buildJogsenWavUrl(jenis);
      el.pause();
      if (el.src !== url) {
        el.src = url;
      } else if (el.readyState > 0) {
        // Jangan set currentTime saat readyState === 0 (Safari/iOS melempar InvalidStateError).
        el.currentTime = 0;
      }
      el.volume = 1;
      const p = el.play();
      if (p && typeof p.catch === "function") {
        p.catch(() => {
          playViaWebAudio(jenis);
        });
      }
      return;
    }
    playViaWebAudio(jenis);
  } catch {
    try {
      playViaWebAudio(jenis);
    } catch {
      // Abaikan kalau audio diblokir browser.
    }
  }
}
