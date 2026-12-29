// Vercel function: POST /api/fortune
// Turns a selfie and a job id into one generated image, using the Gemini API.
// The generated image is kept in Supabase Storage for the QR download. The selfie is never stored.
// Uses only basic Node response methods so it also runs in dev-server.js.
import { createHash, timingSafeEqual } from 'node:crypto';
import { BASE_PROMPT, JOB_SCENES } from './prompts.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1/models';
const GEMINI_TIMEOUT_MS = 35_000;
const MAX_IMAGE_CHARS = 1_500_000;

const BUCKET = 'fortunes';
const LINK_SECONDS = 86_400; // 24 hours
// For both storage calls together. With the Gemini timeout it stays under the 40 seconds the page waits.
const STORAGE_TIMEOUT_MS = 4_000;
const EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png' };

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function readBody(req) {
  try {
    return req.body ?? {}; // On Vercel, reading the body throws when the JSON is broken.
  } catch {
    return {};
  }
}

// The game is locked only while ACCESS_CODE has a value.
function isUnlocked(code) {
  const expected = process.env.ACCESS_CODE;
  if (!expected) return true;
  const hash = (text) => createHash('sha256').update(text).digest();
  return typeof code === 'string' && timingSafeEqual(hash(code), hash(expected));
}

function readInput({ jobId, image }) {
  if (typeof jobId !== 'string' || !Object.hasOwn(JOB_SCENES, jobId)) return null;
  if (typeof image !== 'string' || !image || image.length > MAX_IMAGE_CHARS) return null;
  if (image.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return null;
  return { jobId, image };
}

async function generateImage({ jobId, image }) {
  const { GEMINI_API_KEY: key, GEMINI_MODEL: model } = process.env;
  if (!key || !model) throw new Error('missing GEMINI_API_KEY or GEMINI_MODEL');

  const response = await fetch(`${GEMINI_URL}/${model}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{
        parts: [
          { text: BASE_PROMPT.replace('{JOB_SCENE}', () => JOB_SCENES[jobId]) },
          { inline_data: { mime_type: 'image/jpeg', data: image } },
        ],
      }],
      generationConfig: {
        responseModalities: ['TEXT', 'IMAGE'],
        imageConfig: { aspectRatio: '3:4', imageSize: '1K' },
        // Keeps the wait under the 10 second countdown. See ai-tests.md.
        thinkingConfig: { thinkingLevel: 'MINIMAL' },
      },
    }),
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Gemini status ${response.status}`);

  const data = await response.json();
  const candidate = data.candidates?.[0];
  // Parts marked as "thought" may hold draft images. The final image is the last one.
  const result = (candidate?.content?.parts ?? [])
    .filter((part) => !part.thought)
    .map((part) => part.inlineData ?? part.inline_data)
    .filter((inline) => inline?.data)
    .at(-1);
  if (!result) {
    const reason = data.promptFeedback?.blockReason ?? candidate?.finishReason ?? 'unknown';
    throw new Error(`no image, reason: ${reason}`);
  }
  return { image: result.data, mimeType: result.mimeType ?? result.mime_type ?? 'image/jpeg' };
}

// Uploads the generated image to the private bucket and returns a link that works for 24 hours.
async function storeImage({ image, mimeType }) {
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!SUPABASE_URL || !key) throw new Error('missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  const extension = EXTENSIONS[mimeType];
  if (!extension) throw new Error(`unexpected image type ${mimeType}`);

  const storageUrl = `${SUPABASE_URL.replace(/\/+$/, '')}/storage/v1`;
  const path = `${BUCKET}/${crypto.randomUUID()}.${extension}`;
  const signal = AbortSignal.timeout(STORAGE_TIMEOUT_MS);

  const upload = await fetch(`${storageUrl}/object/${path}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': mimeType },
    body: Buffer.from(image, 'base64'),
    signal,
  });
  if (!upload.ok) throw new Error(`upload status ${upload.status}`);

  const sign = await fetch(`${storageUrl}/object/sign/${path}`, {
    method: 'POST',
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: LINK_SECONDS }),
    signal,
  });
  if (!sign.ok) throw new Error(`sign status ${sign.status}`);
  const { signedURL } = await sign.json();
  if (!signedURL) throw new Error('no signed link');
  return `${storageUrl}${signedURL}`;
}

// Without storage the round still works: the page shows the image with no QR code.
async function tryStoreImage(result) {
  const startedAt = Date.now();
  try {
    const downloadUrl = await storeImage(result);
    console.log(`storage ok: ${Date.now() - startedAt}ms`);
    return { downloadUrl };
  } catch (error) {
    console.error(`storage failed: ${Date.now() - startedAt}ms, ${error.message}`);
    return {};
  }
}

export default async function handler(req, res) {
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

  const body = readBody(req);
  if (!isUnlocked(body.code)) return sendJson(res, 401, { ok: false, error: 'locked' });
  if (body.checkCode === true) return sendJson(res, 200, { ok: true });

  const input = readInput(body);
  if (!input) return sendJson(res, 400, { ok: false, error: 'bad_request' });

  const startedAt = Date.now();
  try {
    const result = await generateImage(input);
    console.log(`fortune ok: ${input.jobId}, ${Date.now() - startedAt}ms`);
    return sendJson(res, 200, { ok: true, ...result, ...await tryStoreImage(result) });
  } catch (error) {
    // Only the reason is logged: never the photo, the key or the provider's response.
    console.error(`fortune failed: ${input.jobId}, ${Date.now() - startedAt}ms, ${error.message}`);
    return sendJson(res, 502, { ok: false, error: 'generation_failed' });
  }
}
