/**
 * Auth helpers for web (mirrors mobile app utils/authApi.js).
 * Landing postMethod returns response body directly (or { error }).
 */
export function getApiBody(response) {
  if (!response) return {};
  if (response.error && response.status !== true) {
    return {
      ok: false,
      error:
        typeof response.error === 'string'
          ? response.error
          : response.error?.message || 'Something went wrong',
      raw: response,
    };
  }

  const body = response.data && typeof response.data === 'object' && response.status === undefined
    ? response.data
    : response;

  if (body?.error && body?.status !== true) {
    return {
      ok: false,
      error: typeof body.error === 'string' ? body.error : body.error?.message || 'Request failed',
      raw: body,
    };
  }

  const ok = body?.status === true || body?.success === true;
  return {
    ok,
    body,
    message: body?.message,
    isDemo: Boolean(body?.isDemo),
    otp: body?.otp,
    development: Boolean(body?.development),
    token: body?.token,
    user: body?.user || body?.artist || body?.admin,
    error: ok ? null : body?.error || body?.message || 'Request failed',
    raw: body,
  };
}

export function normalizeMobile(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function isValidIndianMobile(mobile) {
  return /^[6-9]\d{9}$/.test(mobile);
}

export function formatMobile(mobile) {
  if (!mobile) return null;
  const ten = normalizeMobile(mobile);
  if (ten.length !== 10) return String(mobile);
  return `+91 ${ten.slice(0, 5)} ${ten.slice(5)}`;
}

export function getSendOtpAlert(parsed) {
  if (!parsed.ok) {
    return { title: 'Error', message: parsed.error || 'Failed to send OTP' };
  }
  if (parsed.isDemo) {
    return {
      title: 'Success',
      message: parsed.message || 'Demo account: OTP is 123456 (for testing only)',
    };
  }
  if (parsed.otp) {
    return { title: 'Success', message: `OTP: ${parsed.otp} (development mode)` };
  }
  return {
    title: 'Success',
    message: parsed.message || 'OTP sent successfully to your WhatsApp',
  };
}

export function getInitials(name) {
  if (!name) return 'G';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.charAt(0).toUpperCase();
}
