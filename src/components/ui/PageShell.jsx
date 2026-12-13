import { useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertCircle, RefreshCw } from 'lucide-react';

/** Night-sky page header used across account-style pages, with a curved bottom edge. */
export function PageHeader({ title, subtitle, backTo, right, children }) {
  const navigate = useNavigate();
  const goBack = () => {
    if (backTo) navigate(backTo);
    else if (window.history.length > 1) navigate(-1);
    else navigate('/home');
  };
  return (
    <div className="bg-hero text-white relative pb-14 sm:pb-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 relative">
        <button
          type="button"
          onClick={goBack}
          className="glass inline-flex items-center rounded-full pl-2.5 pr-4 py-1.5 text-sm font-semibold text-white/90 hover:bg-white/20 mb-5"
        >
          <ArrowLeft className="w-4 h-4 mr-1.5" />
          Back
        </button>
        <div className="flex items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl sm:text-4xl font-extrabold mb-1 truncate">{title}</h1>
            {subtitle && <p className="text-white/70 text-sm sm:text-base">{subtitle}</p>}
          </div>
          {right}
        </div>
        {children}
      </div>
      <div className="absolute -bottom-px inset-x-0 h-8 bg-surface rounded-t-[2rem]" />
    </div>
  );
}

/** Standard page body container (pulled up over the header's curve). */
export function PageBody({ children, wide = false }) {
  return (
    <div className={`${wide ? 'max-w-6xl' : 'max-w-4xl'} mx-auto px-4 sm:px-6 lg:px-8 -mt-4 pb-12 relative`}>
      {children}
    </div>
  );
}

export function Spinner({ label = 'Loading…' }) {
  return (
    <div className="text-center py-20" role="status">
      <div className="inline-block animate-spin rounded-full h-10 w-10 border-[3px] border-brand-100 border-t-accent" />
      <p className="text-ink-soft mt-4 text-sm">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="text-center py-16 px-6 bg-white rounded-3xl border border-line shadow-card">
      {Icon && (
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-100 to-accent-50">
          <Icon className="w-8 h-8 text-brand-600" />
        </div>
      )}
      <h3 className="text-lg font-extrabold text-ink mb-1">{title}</h3>
      {text && <p className="text-ink-soft text-sm max-w-sm mx-auto">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="text-center py-14 px-6 bg-white rounded-3xl border border-accent/20 shadow-card">
      <AlertCircle className="w-10 h-10 text-accent mx-auto mb-3" />
      <p className="text-ink font-bold mb-1">Something went wrong</p>
      <p className="text-ink-soft text-sm mb-5">{message || 'Please check your connection and try again.'}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className={primaryBtn}>
          <RefreshCw className="w-4 h-4" />
          Try again
        </button>
      )}
    </div>
  );
}

export const primaryBtn =
  'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-gradient-to-r from-brand-600 to-brand-500 text-white text-sm font-semibold shadow-lift hover:brightness-110 active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition';
export const secondaryBtn =
  'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full border-2 border-line bg-white text-ink text-sm font-semibold hover:border-brand-200 hover:bg-brand-50 disabled:opacity-50 transition';
export const card = 'bg-white rounded-3xl border border-line shadow-card';
