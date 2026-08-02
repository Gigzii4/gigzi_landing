import { Link } from 'react-router-dom';
import { ArrowRight, Smartphone } from 'lucide-react';

const PLAY_STORE =
  'https://play.google.com/store/apps/details?id=com.yash2121.gigzi';

export default function Landing() {
  return (
    <div className="relative min-h-screen flex flex-col text-white overflow-hidden bg-[#021d5c]">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 50% -10%, rgba(77,85,204,0.5), transparent 60%), radial-gradient(ellipse 50% 35% at 100% 100%, rgba(6,50,140,0.45), transparent 50%)',
        }}
      />

      <nav className="relative z-10 px-5 pt-6">
        <div className="max-w-lg mx-auto flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight">Gigzi</span>
          <a
            href={PLAY_STORE}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold bg-white/15 border border-white/25 px-3.5 py-1.5 rounded-full hover:bg-white/25 transition"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Get app
          </a>
        </div>
      </nav>

      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 py-10">
        <div className="w-full max-w-lg">
          <div className="text-center mb-9">
            <p className="text-[clamp(2.75rem,10vw,3.75rem)] font-extrabold tracking-tight leading-none mb-3">
              Gigzi
            </p>
            <p className="text-white/70 text-[15px] leading-relaxed max-w-sm mx-auto">
              One place to hire artists — or get booked as one.
            </p>
          </div>

          <div className="rounded-3xl bg-white text-[#021d5c] p-5 sm:p-6 mb-4 shadow-[0_16px_48px_rgba(0,0,0,0.22)]">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#4D55CC] mb-1.5">
              For clients
            </p>
            <h2 className="text-xl font-bold mb-1.5">I want to book an artist</h2>
            <p className="text-sm text-slate-600 leading-relaxed mb-5">
              Browse categories → pick an artist → choose a date → pay securely.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                to="/home"
                className="group flex-1 inline-flex items-center justify-center gap-2 bg-[#021d5c] text-white py-3 rounded-full font-semibold text-sm hover:bg-[#032a7a] transition"
              >
                Browse artists
                <ArrowRight className="w-4 h-4 transition group-hover:translate-x-0.5" />
              </Link>
              <Link
                to="/login"
                className="flex-1 inline-flex items-center justify-center py-3 rounded-full font-semibold text-sm border border-[#021d5c]/20 text-[#021d5c] hover:bg-[#F4F6FB] transition"
              >
                Client log in
              </Link>
            </div>
          </div>

          <div className="rounded-3xl border border-white/25 bg-white/5 backdrop-blur-sm p-5 sm:p-6 mb-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
              For artists
            </p>
            <h2 className="text-xl font-bold mb-1.5">I want to get bookings</h2>
            <p className="text-sm text-white/65 leading-relaxed mb-5">
              Sign up → set your slots → get orders → withdraw earnings.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <Link
                to="/artist/signup"
                className="group flex-1 inline-flex items-center justify-center gap-2 bg-white text-[#021d5c] py-3 rounded-full font-semibold text-sm hover:bg-white/95 transition"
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

          <a
            href={PLAY_STORE}
            target="_blank"
            rel="noopener noreferrer"
            className="group flex items-center gap-4 rounded-3xl bg-[#0B0F1A] border border-white/15 px-5 py-4 hover:border-white/30 hover:bg-black/60 transition"
          >
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/10">
              <Smartphone className="w-6 h-6" />
            </span>
            <span className="flex-1 text-left min-w-0">
              <span className="block text-[11px] font-medium text-white/50 uppercase tracking-wide">
                Android
              </span>
              <span className="block text-base font-bold text-white leading-tight">
                Get the Gigzi app
              </span>
              <span className="block text-xs text-white/55 mt-0.5">
                Faster booking · alerts · on the go
              </span>
            </span>
            <img
              src="https://upload.wikimedia.org/wikipedia/commons/7/78/Google_Play_Store_badge_EN.svg"
              alt="Get it on Google Play"
              className="h-10 sm:h-11 shrink-0"
            />
          </a>
        </div>
      </main>

      <footer className="relative z-10 px-5 pb-7 text-center">
        <p className="text-[11px] text-white/35">
          © {new Date().getFullYear()} Gigzi · official@gigzi.in
        </p>
      </footer>
    </div>
  );
}
