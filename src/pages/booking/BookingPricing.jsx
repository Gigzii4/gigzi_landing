import { useEffect, useMemo, useRef, useState } from 'react';
import { Tag, X, Loader2, TrendingUp, Heart, CheckCircle2, AlertCircle } from 'lucide-react';
import { fetchFeeSettings, fetchPricingPreview, validateCoupon, fetchApplicableCoupons, computeFees } from '../../utils/pricing';
import { formatPrice } from '../../utils/format';

const TIP_PERCENTS = [0, 5, 10, 15];

function couponLabel(c) {
  if (c.discountType === 'percentage') return `${c.discountValue}% off`;
  return `₹${Number(c.discountValue).toLocaleString('en-IN')} off`;
}

/**
 * Coupon + tip + itemised bill for the booking page.
 * Reports { tip, couponCode, total, ready } to the parent via onChange; the parent sends
 * tip and couponCode to /client/order/initiate, which charges the same total.
 */
export default function BookingPricing({ token, artistId, slotId, categoryId, artistFee, initialCoupon, onChange }) {
  const [settings, setSettings] = useState(undefined); // undefined = loading, null = none
  const [pricing, setPricing] = useState(null);
  const [pricingError, setPricingError] = useState('');
  const [loadingPrice, setLoadingPrice] = useState(false);

  const [couponInput, setCouponInput] = useState(initialCoupon || '');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [couponMsg, setCouponMsg] = useState(null); // { ok, text }
  const [applying, setApplying] = useState(false);
  const [suggestions, setSuggestions] = useState([]);

  const [tipMode, setTipMode] = useState(0); // percent, or 'custom'
  const [customTip, setCustomTip] = useState('');

  const fee = Number(artistFee) || 0;
  const canPrice = Boolean(token && slotId && categoryId && fee > 0);

  useEffect(() => {
    fetchFeeSettings().then(setSettings);
  }, []);

  // Server pricing (surge, discounts, coupon) whenever the inputs change.
  useEffect(() => {
    if (!canPrice) {
      setPricing(null);
      return;
    }
    let cancelled = false;
    setLoadingPrice(true);
    setPricingError('');
    fetchPricingPreview(token, { slotId, artistFee: fee, categoryId, couponCode: appliedCoupon })
      .then((p) => {
        if (cancelled) return;
        setPricing(p);
        if (appliedCoupon && !p?.couponDiscount) {
          // The server only applies coupons that pass its checks — tell the user before they pay.
          setCouponMsg({ ok: false, text: `${appliedCoupon} can't be applied to this booking.` });
          setAppliedCoupon('');
        }
      })
      .catch((e) => !cancelled && setPricingError(e.message))
      .finally(() => !cancelled && setLoadingPrice(false));
    return () => {
      cancelled = true;
    };
  }, [canPrice, token, slotId, fee, categoryId, appliedCoupon]);

  useEffect(() => {
    if (!canPrice) return;
    fetchApplicableCoupons(token, { amount: fee, artistId, categoryId }).then(setSuggestions).catch(() => setSuggestions([]));
  }, [canPrice, token, fee, artistId, categoryId]);

  const apply = async (codeRaw) => {
    const code = String(codeRaw || '').trim().toUpperCase();
    if (!code) return;
    try {
      setApplying(true);
      setCouponMsg(null);
      const { valid, message } = await validateCoupon(token, { couponCode: code, amount: fee, artistId, categoryId });
      if (!valid) {
        setCouponMsg({ ok: false, text: message });
        return;
      }
      setCouponInput(code);
      setAppliedCoupon(code);
      setCouponMsg({ ok: true, text: `${code} applied` });
    } finally {
      setApplying(false);
    }
  };

  // Try the coupon chosen on the Coupons page once pricing is possible.
  const triedInitial = useRef(false);
  useEffect(() => {
    if (canPrice && initialCoupon && !triedInitial.current) {
      triedInitial.current = true;
      apply(initialCoupon);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canPrice, initialCoupon]);

  const removeCoupon = () => {
    setAppliedCoupon('');
    setCouponInput('');
    setCouponMsg(null);
  };

  const tip = useMemo(() => {
    if (tipMode === 'custom') return Math.max(0, Math.round(Number(customTip) || 0));
    return Math.round((fee * tipMode) / 100);
  }, [tipMode, customTip, fee]);

  const adjustedFee = pricing?.finalAmount ?? pricing?.adjustedAmount ?? fee;
  const fees = settings === undefined ? null : computeFees(adjustedFee, tip, settings);
  const total = fees?.total ?? null;
  const ready = Boolean(canPrice && fees && pricing && !loadingPrice);

  useEffect(() => {
    onChange?.({ tip, couponCode: appliedCoupon || null, total, ready });
  }, [tip, appliedCoupon, total, ready, onChange]);

  const discounts = [
    pricing?.artistDiscount && { label: pricing.artistDiscount.promotionName || 'Artist offer', amount: pricing.artistDiscount.amount },
    pricing?.cityDiscount && { label: pricing.cityDiscount.promotionName || 'City offer', amount: pricing.cityDiscount.amount },
    pricing?.couponDiscount && { label: `Coupon ${pricing.couponDiscount.code}`, amount: pricing.couponDiscount.amount },
  ].filter((d) => d && d.amount > 0);

  return (
    <div className="space-y-5">
      {/* Coupon */}
      <div>
        <label htmlFor="coupon" className="block text-sm font-semibold text-gray-700 mb-2">Coupon</label>
        {appliedCoupon ? (
          <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <span className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" /> {appliedCoupon}
              {pricing?.couponDiscount?.amount > 0 && <span className="font-normal">· you save {formatPrice(pricing.couponDiscount.amount)}</span>}
            </span>
            <button type="button" onClick={removeCoupon} className="text-emerald-700 hover:text-emerald-900" aria-label="Remove coupon"><X className="w-4 h-4" /></button>
          </div>
        ) : (
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Tag className="absolute left-4 top-3.5 w-4 h-4 text-gray-400" />
              <input
                id="coupon"
                type="text"
                placeholder="Enter coupon code"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), apply(couponInput))}
                className="w-full pl-10 pr-4 py-3 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600 uppercase"
              />
            </div>
            <button
              type="button"
              onClick={() => apply(couponInput)}
              disabled={!couponInput.trim() || applying || !canPrice}
              className="px-5 rounded-xl bg-brand-600 text-white text-sm font-semibold disabled:opacity-40"
            >
              {applying ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Apply'}
            </button>
          </div>
        )}
        {couponMsg && !couponMsg.ok && (
          <p className="mt-2 flex items-center gap-1.5 text-sm text-rose-600"><AlertCircle className="w-4 h-4" />{couponMsg.text}</p>
        )}
        {!appliedCoupon && suggestions.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2">
            {suggestions.slice(0, 4).map((c) => (
              <button
                key={c.code}
                type="button"
                onClick={() => apply(c.code)}
                disabled={applying}
                className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-brand-600/40 bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:border-brand-600"
                title={c.description || c.name}
              >
                <Tag className="w-3 h-3" /> {c.code} · {couponLabel(c)}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tip */}
      <div>
        <p className="flex items-center gap-1.5 text-sm font-semibold text-gray-700 mb-2">
          <Heart className="w-4 h-4 text-rose-500" /> Tip your artist <span className="font-normal text-slate-400">(optional, 100% goes to them)</span>
        </p>
        <div className="flex flex-wrap gap-2">
          {TIP_PERCENTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setTipMode(p)}
              className={`px-4 py-2 rounded-full text-sm font-semibold border transition ${
                tipMode === p ? 'bg-brand-600 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
              }`}
            >
              {p === 0 ? 'No tip' : `${p}% · ${formatPrice(Math.round((fee * p) / 100))}`}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setTipMode('custom')}
            className={`px-4 py-2 rounded-full text-sm font-semibold border transition ${
              tipMode === 'custom' ? 'bg-brand-600 text-white border-brand-700' : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
            }`}
          >
            Custom
          </button>
        </div>
        {tipMode === 'custom' && (
          <input
            type="number"
            min="0"
            step="10"
            inputMode="numeric"
            placeholder="Tip amount in ₹"
            value={customTip}
            onChange={(e) => setCustomTip(e.target.value)}
            className="mt-3 w-full sm:w-48 px-4 py-2.5 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-600"
          />
        )}
      </div>

      {/* Bill */}
      <div className="bg-surface rounded-2xl p-5 border border-line">
        <p className="text-sm font-bold text-slate-900 mb-3">Price details</p>
        {pricing?.surgePricing && (
          <div className="mb-3 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-100 px-3 py-2 text-xs text-amber-800">
            <TrendingUp className="w-4 h-4 shrink-0" />
            High demand on this date: +{pricing.surgePricing.surgePercent ?? Math.round((pricing.surgePricing.multiplier - 1) * 100)}%
            {pricing.surgePricing.reason ? ` (${pricing.surgePricing.reason})` : ''}
          </div>
        )}
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-slate-600">Artist fee</dt><dd className="tabular-nums">{formatPrice(fee)}</dd></div>
          {pricing?.surgePricing?.amount > 0 && (
            <div className="flex justify-between"><dt className="text-slate-600">Demand surcharge</dt><dd className="tabular-nums">+{formatPrice(pricing.surgePricing.amount)}</dd></div>
          )}
          {discounts.map((d) => (
            <div key={d.label} className="flex justify-between text-emerald-700"><dt>{d.label}</dt><dd className="tabular-nums">−{formatPrice(d.amount)}</dd></div>
          ))}
          {tip > 0 && <div className="flex justify-between"><dt className="text-slate-600">Tip to artist</dt><dd className="tabular-nums">{formatPrice(tip)}</dd></div>}
          {fees?.lines.map((l) => (
            <div key={l.label} className="flex justify-between"><dt className="text-slate-600">{l.label}</dt><dd className="tabular-nums">{formatPrice(l.amount)}</dd></div>
          ))}
          <div className="flex justify-between items-center pt-3 mt-1 border-t border-line">
            <dt className="font-bold text-slate-900">Total</dt>
            <dd className="text-2xl font-bold text-slate-900 tabular-nums">
              {loadingPrice || total == null ? <Loader2 className="w-5 h-5 animate-spin text-brand-600" /> : formatPrice(total)}
            </dd>
          </div>
        </dl>
        {pricingError && <p className="mt-2 text-xs text-rose-600">{pricingError}</p>}
        {!canPrice && <p className="mt-2 text-xs text-slate-400">Choose a category to see the total.</p>}
      </div>
    </div>
  );
}
