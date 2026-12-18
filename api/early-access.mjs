// Server-only bridge to the existing Apps Script. No registration secret is sent to browsers.
const TEXT_LIMITS = { fullName: 120, email: 254, company: 200, website: 500 };

function send(res, status, payload) {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(payload);
}

function validate(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      body.formType !== 'early-access' || body.companyFax) return null;
  const data = {};
  for (const [field, max] of Object.entries(TEXT_LIMITS)) {
    const value = body[field];
    if (typeof value !== 'string' || value.length > max) return null;
    // Block control characters, HTML-like markup and spreadsheet formula prefixes.
    if (/[\u0000-\u001f\u007f<>]/.test(value)) return null;
    data[field] = value.trim();
    if (/^[=+\-@]/.test(data[field])) return null;
  }
  if (!data.fullName || !data.company || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) return null;
  if (data.website) {
    try {
      const url = new URL(data.website);
      if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    } catch { return null; }
  }
  return { ...data, formType: 'early-access', source: 'caltai-agm-homepage' };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, {ok:false, error:'Method not allowed'});
  }
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    return send(res, 415, {ok:false, error:'JSON required'});
  }
  const supplied = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? null);
  if (Buffer.byteLength(supplied, 'utf8') > 8192) return send(res, 413, {ok:false, error:'Request too large'});
  let body;
  try { body = JSON.parse(supplied); } catch { return send(res, 400, {ok:false, error:'Invalid request'}); }
  const payload = validate(body);
  if (!payload) return send(res, 400, {ok:false, error:'Invalid registration details'});

  const endpoint = process.env.AGM_REGISTRATION_URL;
  const secret = process.env.REGISTRATION_SECRET;
  // The endpoint is trusted configuration, not supplied by a visitor.
  if (!endpoint || !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(endpoint) || !secret) {
    return send(res, 503, {ok:false, error:'Registration temporarily unavailable'});
  }

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {'Content-Type':'application/json', Accept:'application/json'},
      body: JSON.stringify({...payload, secret}),
      redirect: 'follow',
      signal: AbortSignal.timeout(20000)
    });
    const result = await response.json();
    // Apps Script returns HTTP 200 even for application-level failures.
    if (!response.ok || result?.success !== true) {
      return send(res, 502, {ok:false, error:'Registration not confirmed'});
    }
    return send(res, 200, {ok:true});
  } catch {
    return send(res, 502, {ok:false, error:'Registration not confirmed'});
  }
}
