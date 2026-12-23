"use client";
import { useSyncExternalStore } from "react";

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export type InstallState = {
  ready: boolean;
  standalone: boolean;
  ios: boolean;
  canPrompt: boolean;
};

const SERVER_SNAPSHOT: InstallState = {
  ready: false,
  standalone: false,
  ios: false,
  canPrompt: false,
};

let initialized = false;
let deferredPrompt: BeforeInstallPromptEvent | null = null;
let snapshot: InstallState = SERVER_SNAPSHOT;
const listeners = new Set<() => void>();

function detectIos(): boolean {
  const ua = window.navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
}

function detectStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as unknown as { standalone?: boolean }).standalone)
  );
}

function notify() {
  for (const cb of listeners) cb();
}

function recompute() {
  const next: InstallState = {
    ready: true,
    standalone: detectStandalone(),
    ios: detectIos(),
    canPrompt: deferredPrompt !== null,
  };
  if (
    snapshot.ready === next.ready &&
    snapshot.standalone === next.standalone &&
    snapshot.ios === next.ios &&
    snapshot.canPrompt === next.canPrompt
  ) {
    return;
  }
  snapshot = next;
  notify();
}

function ensureInit() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  // Hitung status awal (tanpa menyimpan flag permanen "sudah instal",
  // sehingga bila aplikasi di-uninstall lalu dibuka lagi di browser, popup muncul kembali).
  recompute();

  window.addEventListener("beforeinstallprompt", (e: Event) => {
    e.preventDefault();
    deferredPrompt = e as BeforeInstallPromptEvent;
    recompute();
  });

  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    recompute();
  });

  const mq = window.matchMedia("(display-mode: standalone)");
  const onChange = () => recompute();
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", onChange);
  }
}

function subscribe(cb: () => void) {
  ensureInit();
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function getSnapshot(): InstallState {
  ensureInit();
  return snapshot;
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, getSnapshot, () => SERVER_SNAPSHOT);
}

/** Tampilkan dialog instalasi bawaan browser (Android Chrome / Edge / Desktop). */
export async function triggerInstallPrompt(): Promise<"accepted" | "dismissed" | "unavailable"> {
  const prompt = deferredPrompt;
  if (!prompt) return "unavailable";
  deferredPrompt = null;
  recompute();
  try {
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    return outcome;
  } catch {
    return "dismissed";
  }
}
