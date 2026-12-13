import { useRegisterSW } from 'virtual:pwa-register/react';
import { RefreshCw, X } from 'lucide-react';

const CHECK_EVERY_MS = 60 * 60 * 1000; // look for a new deploy hourly while the app stays open

/** Registers the service worker and tells the user when a new version of Gigzi is ready. */
export default function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(swUrl, registration) {
      if (!registration) return;
      setInterval(async () => {
        if (registration.installing || !navigator.onLine) return;
        try {
          const resp = await fetch(swUrl, { cache: 'no-store', headers: { 'cache-control': 'no-cache' } });
          if (resp.status === 200) await registration.update();
        } catch {
          /* offline or network hiccup — try again next interval */
        }
      }, CHECK_EVERY_MS);
    },
  });

  if (!needRefresh) return null;

  return (
    <div className="fixed inset-x-0 top-0 z-[95] px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pointer-events-none">
      <div
        role="status"
        className="pointer-events-auto mx-auto max-w-md flex items-center gap-3 rounded-2xl bg-brand-600 text-white shadow-xl p-3 pl-4"
      >
        <RefreshCw className="w-5 h-5 shrink-0 text-white/80" />
        <p className="flex-1 text-sm font-medium">A new version of Gigzi is available.</p>
        <button
          onClick={() => updateServiceWorker(true)}
          className="shrink-0 bg-white text-ink text-sm font-semibold px-3.5 py-1.5 rounded-full hover:bg-white/90 transition"
        >
          Update
        </button>
        <button onClick={() => setNeedRefresh(false)} className="shrink-0 p-1 text-white/60 hover:text-white" aria-label="Later">
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
