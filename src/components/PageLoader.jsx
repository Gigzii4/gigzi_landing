export default function PageLoader({ label = 'Loading…', className = '' }) {
  return (
    <div className={`flex flex-col items-center justify-center py-16 px-4 ${className}`}>
      <div
        className="h-10 w-10 rounded-full border-2 border-brand-700/20 border-t-brand-700 animate-spin"
        role="status"
        aria-label={label}
      />
      <p className="mt-4 text-sm font-medium text-slate-500">{label}</p>
    </div>
  );
}

export function InlineLoader({ label }) {
  return (
    <div className="inline-flex items-center gap-2 text-sm text-slate-500">
      <div className="h-4 w-4 rounded-full border-2 border-slate-200 border-t-brand-600 animate-spin" />
      {label ? <span>{label}</span> : null}
    </div>
  );
}
