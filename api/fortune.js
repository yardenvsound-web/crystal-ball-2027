// Vercel function: POST /api/fortune
// Turns a selfie and a job id into one generated image, using the Gemini API.
// Uses only basic Node response methods so it also runs in dev-server.js.
import { BASE_PROMPT, JOB_SCENES } from './prompts.js';

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1/models';
const GEMINI_TIMEOUT_MS = 35_000;
const MAX_IMAGE_CHARS = 1_500_000;

function sendJson(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

function readInput(req) {
  let body;
  try {
    body = req.body; // On Vercel, reading the body throws when the JSON is broken.
  } catch {
    return null;
  }

  const { jobId, image } = body ?? {};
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

  const input = readInput(req);
  if (!input) return sendJson(res, 400, { ok: false, error: 'bad_request' });

  const startedAt = Date.now();
  try {
    const result = await generateImage(input);
    console.log(`fortune ok: ${input.jobId}, ${Date.now() - startedAt}ms`);
    return sendJson(res, 200, { ok: true, ...result });
  } catch (error) {
    // Only the reason is logged: never the photo, the key or the provider's response.
    console.error(`fortune failed: ${input.jobId}, ${Date.now() - startedAt}ms, ${error.message}`);
    return sendJson(res, 502, { ok: false, error: 'generation_failed' });
  }
}
