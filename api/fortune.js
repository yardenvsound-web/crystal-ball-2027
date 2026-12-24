// Vercel function: POST /api/fortune
// Uses only basic Node response methods so it also runs in dev-server.js.

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export default function handler(req, res) {
  const allowedOrigin = process.env.ALLOWED_ORIGIN;
  res.setHeader('Vary', 'Origin');

  // Reject here as well: CORS headers alone would not stop the function from running.
  if (!allowedOrigin || req.headers.origin !== allowedOrigin) {
    return sendJson(res, 403, { ok: false, error: 'forbidden' });
  }

  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);

  if (req.method === 'OPTIONS') {
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.statusCode = 204;
    return res.end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return sendJson(res, 405, { ok: false, error: 'method_not_allowed' });
  }

  return sendJson(res, 200, { ok: true });
}
