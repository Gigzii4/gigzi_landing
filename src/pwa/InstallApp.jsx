import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Download, Share, PlusSquare, MoreVertical, X } from 'lucide-react';
import { useInstallPrompt } from './installPrompt';

const DISMISS_KEY = 'gigzi-install-banner-dismissed-at';
const DISMISS_DAYS = 7;

function readDismissed() {
  try {
    const at = Number(localStorage.getItem(DISMISS_KEY));
    return at && Date.now() - at < DISMISS_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

function writeDismissed() {
  try {
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  } catch {
    /* storage unavailable (private mode) — banner just reappears next visit */
  }
}

/** Step-by-step help for browsers without a one-tap install (iPhone Safari, Firefox, etc.). */
export function InstallHelpSheet({ mode, onClose }) {
  const ios = mode === 'ios';
  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/50 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-help-title"
    >
      <div
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl bg-white text-ink p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <img src="/pwa-192x192.png" alt="" className="w-12 h-12 rounded-2xl" />
            <div>
              <h2 id="install-help-title" className="text-lg font-bold leading-tight">Install Gigzi</h2>
              <p className="text-xs text-slate-500">Free · works like an app · no Play Store needed</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-slate-700" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        <ol className="space-y-3 text-sm">
          {ios ? (
            <>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface font-bold">1</span>
                <span>Tap the <Share className="inline w-4 h-4 mx-0.5 -mt-0.5 text-brand-600" /> <b>Share</b> button in Safari's toolbar</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface font-bold">2</span>
                <span>Scroll down and tap <PlusSquare className="inline w-4 h-4 mx-0.5 -mt-0.5 text-brand-600" /> <b>Add to Home Screen</b></span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface font-bold">3</span>
                <span>Tap <b>Add</b>. Gigzi appears on your home screen.</span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface font-bold">1</span>
                <span>Open this site in <b>Chrome</b> (or Edge / Samsung Internet)</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface font-bold">2</span>
                <span>Tap the <MoreVertical className="inline w-4 h-4 mx-0.5 -mt-0.5 text-brand-600" /> menu</span>
              </li>
              <li className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface font-bold">3</span>
                <span>Choose <b>Install app</b> or <b>Add to Home screen</b></span>
              </li>
            </>
          )}
        </ol>

        <button
          onClick={onClose}
          className="mt-6 w-full py-3 rounded-full bg-brand-600 text-white font-semibold text-sm hover:bg-brand-700 transition"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

/**
 * Hook for any "Install app" button: one-tap install where supported, otherwise opens the help sheet.
 * Returns { visible, install, sheet } — render `sheet` somewhere in the tree.
 */
export function useInstallAction() {
  const { mode, promptInstall } = useInstallPrompt();
  const [helpOpen, setHelpOpen] = useState(false);
  const install = async () => {
    if (mode === 'native') {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') setHelpOpen(true);
    } else {
      setHelpOpen(true);
    }
  };
  return {
    mode,
    visible: mode !== 'installed',
    install,
    sheet: helpOpen ? <InstallHelpSheet mode={mode} onClose={() => setHelpOpen(false)} /> : null,
  };
}

// Pages where a promo banner would get in the way (payment, tracking links opened from WhatsApp).
// The landing page ("/") has its own install card, so the banner is hidden there too.
const HIDE_ON = [/^\/$/, /^\/pay/, /^\/success/, /^\/failed/, /^\/track\//, /^\/birthday/];

/** Small bottom banner shown on phones until the app is installed or the banner is dismissed. */
export function InstallBanner() {
  const { pathname } = useLocation();
  const { mode, visible, install, sheet } = useInstallAction();
  const [dismissed, setDismissed] = useState(readDismissed);

  // Only nudge where it matters: one-tap install, or iPhone (where people don't know it's possible).
  const relevant = mode === 'native' || mode === 'ios';
  if (!visible || !relevant || dismissed || HIDE_ON.some((re) => re.test(pathname))) return sheet;

  const close = () => {
    writeDismissed();
    setDismissed(true);
  };

  return (
    <>
      <div
        className="fixed inset-x-0 z-[90] px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:hidden"
        style={{ bottom: 'var(--bottom-nav-h, 0px)' }}
      >
        <div className="mx-auto max-w-lg flex items-center gap-3 rounded-2xl bg-white border border-slate-200 shadow-[0_8px_32px_rgba(2,29,92,0.18)] p-3">
          <img src="/pwa-192x192.png" alt="" className="w-10 h-10 rounded-xl shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-bold text-ink leading-tight">Get the Gigzi app</p>
            <p className="text-xs text-slate-500 truncate">Install free — faster booking, one tap from home</p>
          </div>
          <button
            onClick={install}
            className="shrink-0 inline-flex items-center gap-1.5 bg-brand-600 text-white text-sm font-semibold px-3.5 py-2 rounded-full hover:bg-brand-700 transition"
          >
            <Download className="w-4 h-4" />
            Install
          </button>
          <button onClick={close} className="shrink-0 p-1 text-slate-400 hover:text-slate-700" aria-label="Dismiss">
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
      {sheet}
    </>
  );
}
