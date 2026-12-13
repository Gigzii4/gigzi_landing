import { Link } from 'react-router-dom';
import { ArrowRight, Smartphone, Download } from 'lucide-react';
import { useInstallAction } from '../pwa/InstallApp';
import { Logo } from './ui/kit';

export default function Landing() {
  const { visible: canInstall, install, sheet } = useInstallAction();

  return (
    <div className="relative min-h-screen flex flex-col text-white overflow-hidden bg-hero">

      <nav className="relative z-10 px-5 pt-6">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <Logo />
          {canInstall && (
            <button
              type="button"
              onClick={install}
              className="inline-flex items-center gap-1.5 text-sm font-semibold bg-white/15 border border-white/25 px-3.5 py-1.5 rounded-full hover:bg-white/25 transition"
            >
              <Smartphone className="w-3.5 h-3.5" />
              Get app
            </button>
          )}
        </div>
      </nav>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-10">
        <div className="w-full max-w-lg">
          <div className="text-center mb-9">
            <h1 className="text-[clamp(2.4rem,9vw,3.5rem)] font-extrabold tracking-tight leading-[1.05] mb-3">
              Hire artists.<br />
              <span className="text-gradient">Get booked.</span>
            </h1>
            <p className="text-white/70 text-[15px] leading-relaxed max-w-sm mx-auto">
              One place to book mehandi, tattoo, magic and workshop artists — or to get booked as one.
            </p>
          </div>

          <div className="rounded-4xl bg-white text-ink p-5 sm:p-6 mb-4 shadow-2xl shadow-black/30">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-accent mb-1.5">
              For clients
            </p>
            <h2 className="text-xl font-extrabold mb-1.5">I want to book an artist</h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              Browse categories → pick an artist → choose a date → pay securely.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                to="/home"
                className="group flex-1 inline-flex items-center justify-center gap-2 bg-accent text-white py-3 rounded-full font-bold text-sm shadow-glow hover:bg-accent-600 transition"
              >
                Browse artists
                <ArrowRight className="w-4 h-4 transition group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/login"
                className="flex-1 inline-flex items-center justify-center py-3 rounded-full font-semibold text-sm border-2 border-line text-ink hover:border-brand-200 hover:bg-brand-50 transition"
              >
                Client log in
              </Link>
            </div>
          </div>

          <div className="glass rounded-4xl p-5 sm:p-6 mb-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
              For artists
            </p>
            <h2 className="text-xl font-extrabold mb-1.5">I want to get bookings</h2>
            <p className="text-sm text-white/65 leading-relaxed mb-5">
              Sign up → set your slots → get orders → withdraw earnings.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                to="/artist/signup"
                className="group flex-1 inline-flex items-center justify-center gap-2 bg-white text-ink py-3 rounded-full font-semibold text-sm hover:bg-white/95 transition"
              >
                Join as artist
                <ArrowRight className="w-4 h-4 transition group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/artist/login"
                className="flex-1 inline-flex items-center justify-center py-3 rounded-full font-semibold text-sm border border-white/35 text-white hover:bg-white/10 transition"
              >
                Artist log in
              </Link>
            </div>
          </div>

          {canInstall && (
            <button
              type="button"
              onClick={install}
              className="group w-full flex items-center gap-4 rounded-4xl bg-black/40 border border-white/15 px-5 py-4 hover:border-white/30 hover:bg-black/60 transition"
            >
              <img src="/pwa-192x192.png" alt="" className="h-12 w-12 shrink-0 rounded-2xl bg-white p-1" />
              <span className="flex-1 text-left min-w-0">
                <span className="block text-[11px] font-medium text-white/50 uppercase tracking-wide">
                  Android · iPhone · Desktop
                </span>
                <span className="block text-base font-bold text-white leading-tight">
                  Install the Gigzi app
                </span>
                <span className="block text-xs text-white/55 mt-0.5">
                  Free · no Play Store needed · opens from your home screen
                </span>
              </span>
              <span className="shrink-0 inline-flex items-center gap-1.5 bg-white text-ink text-sm font-semibold px-4 py-2 rounded-full group-hover:bg-white/90 transition">
                <Download className="w-4 h-4" />
                Install
              </span>
            </button>
          )}
        </div>
      </main>
      {sheet}

      <footer className="relative z-10 px-5 pb-7 text-center">
        <p className="text-[11px] text-white/35">
          © {new Date().getFullYear()} Gigzi · official@gigzi.in
        </p>
      </footer>
    </div>
  );
}
