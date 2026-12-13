// Captures the browser's install prompt as early as possible (imported from main.jsx,
// before React mounts) — Chrome fires `beforeinstallprompt` once, right after load.
import { useEffect, useState } from 'react';

let deferredPrompt = null;
let installed = false;
const listeners = new Set();
const notify = () => listeners.forEach((fn) => fn());

export function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  );
}

export function isIOS() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  // iPadOS 13+ reports itself as Mac; detect it by touch support.
  return /iphone|ipad|ipod/i.test(ua) || (/macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); // we show our own button instead of the mini-infobar
    deferredPrompt = e;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });
}

/** Opens the native install dialog. Returns 'accepted' | 'dismissed' | 'unavailable'. */
export async function promptInstall() {
  if (!deferredPrompt) return 'unavailable';
  const e = deferredPrompt;
  deferredPrompt = null; // a prompt event can only be used once
  notify();
  e.prompt();
  const { outcome } = await e.userChoice;
  if (outcome === 'accepted') installed = true;
  notify();
  return outcome;
}

/**
 * mode:
 *  - 'installed' → already running as an app, show nothing
 *  - 'native'    → browser supports one-tap install (Android Chrome, desktop Chrome/Edge)
 *  - 'ios'       → Safari on iPhone/iPad: show "Share → Add to Home Screen" steps
 *  - 'manual'    → other browsers: explain how to install from the browser menu
 */
export function useInstallPrompt() {
  const compute = () => {
    if (installed || isStandalone()) return 'installed';
    if (deferredPrompt) return 'native';
    if (isIOS()) return 'ios';
    return 'manual';
  };
  const [mode, setMode] = useState(compute);
  useEffect(() => {
    const update = () => setMode(compute());
    listeners.add(update);
    update();
    return () => listeners.delete(update);
  }, []);
  return { mode, promptInstall };
}
