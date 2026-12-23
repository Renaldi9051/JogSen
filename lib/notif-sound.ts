"use client";
import type { JenisPengumumanDTO } from "@/lib/notif-types";

// Bunyi ciri khas JogSen lewat Web Audio API (tanpa file MP3 eksternal).
// Memakai DynamicsCompressorNode agar terdengar lantang & jernih di speaker HP tanpa pecah/clipping.
const SOUND_KEY = "jogsen:notif-sound";
const POPUP_KEY = "jogsen:notif-popup";

let sharedCtx: AudioContext | null = null;
let sharedOut: AudioNode | null = null;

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
  const audio = getAudioOutput();
  if (!audio || audio.ctx.state !== "suspended") return;
  audio.ctx.resume().catch(() => {
    // Browser masih menahan audio sampai ada interaksi user.
  });
}

/**
 * Satu nada "warm bell" khas JogSen: perpaduan sine fundamental (badan hangat),
 * triangle tipis (tajam di speaker HP kecil), dan harmonik oktaf lembut.
 */
function jogsenNote(
  ctx: AudioContext,
  out: AudioNode,
  freq: number,
  startOffset: number,
  duration: number,
  gainPeak: number,
  bright = false,
) {
  const t0 = ctx.currentTime + startOffset;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.0001, t0);
  env.gain.linearRampToValueAtTime(gainPeak, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(gainPeak * 0.42, t0 + duration * 0.35);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  env.connect(out);

  // Nada utama bulat & lantang.
  const main = ctx.createOscillator();
  main.type = "triangle";
  main.frequency.setValueAtTime(freq, t0);
  const mainGain = ctx.createGain();
  mainGain.gain.setValueAtTime(0.75, t0);
  main.connect(mainGain);
  mainGain.connect(env);

  // Sub-layer sine supaya terasa hangat, tidak cempreng.
  const body = ctx.createOscillator();
  body.type = "sine";
  body.frequency.setValueAtTime(freq, t0);
  const bodyGain = ctx.createGain();
  bodyGain.gain.setValueAtTime(0.55, t0);
  body.connect(bodyGain);
  bodyGain.connect(env);

  // Harmonik lonceng (oktaf atas, atau +12 semitone + sedikit detune untuk Panggilan).
  const overtone = ctx.createOscillator();
  overtone.type = "sine";
  overtone.frequency.setValueAtTime(freq * (bright ? 2.004 : 2), t0);
  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(bright ? 0.28 : 0.16, t0);
  overtone.connect(overtoneGain);
  overtoneGain.connect(env);

  main.start(t0);
  body.start(t0);
  overtone.start(t0);
  const stopAt = t0 + duration + 0.03;
  main.stop(stopAt);
  body.stop(stopAt);
  overtone.stop(stopAt);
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
 * Mainkan bunyi ciri khas JogSen; aman dipanggil walau autoplay diblokir browser.
 * - PENGUMUMAN: motif hangat 4 nada (D5–F#5–A5–D6) ala "Jog-Sen" yang ramah namun lantang.
 * - PANGGILAN: dua kali panggilan tegas 3 nada tinggi (F#5–A5–D6, jeda, F#5–A5–E6) agar langsung terdengar di kantor.
 */
export function playNotifSound(jenis: JenisPengumumanDTO) {
  try {
    const audio = getAudioOutput();
    if (!audio) return;
    const { ctx, out } = audio;
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    if (jenis === "PANGGILAN") {
      // Pulsa 1: F#5 -> A5 -> D6
      jogsenNote(ctx, out, 739.99, 0.0, 0.2, 0.42, true);
      jogsenNote(ctx, out, 880.0, 0.11, 0.22, 0.44, true);
      jogsenNote(ctx, out, 1174.66, 0.22, 0.38, 0.48, true);

      // Pulsa 2 (sedikit lebih tinggi di nada akhir sebagai ciri khas panggilan JogSen): F#5 -> A5 -> E6
      jogsenNote(ctx, out, 739.99, 0.64, 0.2, 0.45, true);
      jogsenNote(ctx, out, 880.0, 0.75, 0.22, 0.48, true);
      jogsenNote(ctx, out, 1318.51, 0.86, 0.5, 0.52, true);
    } else {
      // Motif hangat khas JogSen: D5 -> F#5 -> A5 -> D6
      jogsenNote(ctx, out, 587.33, 0.0, 0.22, 0.34, false);
      jogsenNote(ctx, out, 739.99, 0.11, 0.24, 0.36, false);
      jogsenNote(ctx, out, 880.0, 0.22, 0.28, 0.38, false);
      jogsenNote(ctx, out, 1174.66, 0.34, 0.52, 0.42, true);
    }
  } catch {
    // Abaikan kalau AudioContext diblokir / tidak didukung.
  }
}
