import { signFile } from './sign.js';
import { playRevealSound, startTensionSound, unlockSound } from './sound.js';

// Public address of the Vercel project, without a trailing slash. Not a secret.
const PRODUCTION_API = 'https://crystal-ball-2027.vercel.app';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const API_URL = `${isLocal ? '' : PRODUCTION_API}/api/fortune`;

const COUNTDOWN_MS = 10_000;
const MAX_WAIT_MS = 30_000; // After the count reaches zero
const REQUEST_TIMEOUT_MS = COUNTDOWN_MS + MAX_WAIT_MS; // The request starts with the countdown
const TAP_GUARD_MS = 400;
const RING_SLOTS = 4; // Names on each ring
const RING_DEGREES_PER_MS = 0.09; // A full turn takes 4 seconds
const RING_RADIUS_PX = 74;
const MAX_PHOTO_WIDTH = 1024;
const PHOTO_RATIO = 3 / 4;
const CONFETTI_COLORS = ['#FFCA56', '#F2AA31', '#FFEBA1'];
// Seconds after the reveal, and the place on the screen (0 to 1).
const FIREWORKS = [
  { at: 0.7, x: 0.2, y: 0.25 },
  { at: 1.2, x: 0.8, y: 0.2 },
  { at: 1.8, x: 0.5, y: 0.12 },
  { at: 2.5, x: 0.15, y: 0.4 },
  { at: 2.8, x: 0.85, y: 0.38 },
];
const USED_JOBS_KEY = 'usedJobs';
const CODE_KEY = 'accessCode';
const CODE_TIMEOUT_MS = 10_000;
const FILE_NAME = 'crystal-ball-2027';

const SCREENS = ['lock', 'start', 'camera', 'review', 'countdown', 'fail', 'reveal'];

const $ = (id) => document.getElementById(id);

let jobs = [];
let gender = null; // 'male' or 'female'. Used only for the texts on the screen.
let selfie = null; // JPEG data URL, kept in memory only
let resultFile = null; // The generated image with the logo, ready to share
let stream = null;
let accessCode = '';
let screenChangedAt = -Infinity;

function showScreen(name) {
  screenChangedAt = performance.now();
  for (const id of SCREENS) $(id).hidden = id !== name;
  window.scrollTo(0, 0);
  $(name).querySelector('[tabindex="-1"]').focus({ preventScroll: true });
}

// The second tap of a double tap would land on a button of the next screen, so it is ignored.
document.addEventListener('click', (event) => {
  if (event.timeStamp - screenChangedAt < TAP_GUARD_MS) {
    event.preventDefault();
    event.stopPropagation();
  }
}, true);

// --- Lock ---

class LockedError extends Error {}

// The server holds the code and checks it, so the code is never part of this public file.
async function isCodeAccepted(code) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, checkCode: true }),
    signal: AbortSignal.timeout(CODE_TIMEOUT_MS),
  });
  if (response.status === 401) return false;
  if (!response.ok) throw new Error(`Code check status ${response.status}`);
  return true;
}

function askForCode(message = '') {
  $('lock-wait').hidden = true;
  $('lock-retry').hidden = true;
  $('lock-form').hidden = false;
  $('lock-error').textContent = message && `⚠ ${message}`;
  $('code').value = '';
  showScreen('lock');
}

function enter(code) {
  accessCode = code;
  try {
    localStorage.setItem(CODE_KEY, code);
  } catch {
    // Storage is blocked. The code is asked again on the next visit.
  }
  showScreen('start');
}

// On opening: a remembered code, or a game with no lock, goes straight to the start screen.
async function openLock() {
  $('lock-wait').hidden = false;
  $('lock-retry').hidden = true;
  $('lock-error').textContent = '';
  let saved = '';
  try {
    saved = localStorage.getItem(CODE_KEY) ?? '';
  } catch {
    // Storage is blocked.
  }
  try {
    if (await isCodeAccepted(saved)) enter(saved);
    else askForCode();
  } catch {
    $('lock-wait').hidden = true;
    $('lock-retry').hidden = false;
    $('lock-error').textContent = '⚠ אין חיבור לכדור. בדקו את האינטרנט ונסו שוב.';
  }
}

async function submitCode(event) {
  event.preventDefault();
  if ($('unlock').disabled) return;
  const code = $('code').value.trim();
  $('unlock').disabled = true;
  $('lock-error').textContent = '';
  try {
    if (await isCodeAccepted(code)) enter(code);
    else askForCode('הקוד לא נכון. נסו שוב.');
  } catch {
    $('lock-error').textContent = '⚠ אין חיבור לכדור. בדקו את האינטרנט ונסו שוב.';
  } finally {
    $('unlock').disabled = false;
  }
}

// --- Jobs ---

function readUsedJobs() {
  try {
    const used = JSON.parse(localStorage.getItem(USED_JOBS_KEY));
    return Array.isArray(used) ? used : [];
  } catch {
    return [];
  }
}

function saveUsedJobs(used) {
  try {
    localStorage.setItem(USED_JOBS_KEY, JSON.stringify(used));
  } catch {
    // Storage is blocked. The game still works, but jobs may repeat.
  }
}

function drawJob() {
  const used = readUsedJobs();
  let available = jobs.filter(({ id }) => !used.includes(id));
  if (!available.length) {
    saveUsedJobs([]);
    available = jobs;
  }
  return available[Math.floor(Math.random() * available.length)];
}

function shuffle(list) {
  const result = [...list];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// --- Camera ---

function updateShootButton() {
  $('shoot').disabled = !gender || !stream || !$('video').videoWidth;
}

// On short phones the preview starts below the tips, so bring it into view.
function scrollToPreview() {
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
}

// Browsers show the permission window only while the choice is still open.
// After "block", only the person can allow the camera again, in the browser settings.
async function describeCameraError(error) {
  if (!navigator.mediaDevices) {
    return 'הדפדפן הזה לא מאפשר מצלמה. כדאי לפתוח את הקישור ב־Chrome או ב־Safari.';
  }
  if (error.name === 'NotAllowedError') {
    let state = 'denied';
    try {
      state = (await navigator.permissions.query({ name: 'camera' })).state;
    } catch {
      // Some browsers cannot tell. The fuller explanation fits both cases.
    }
    return state === 'prompt'
      ? 'כדי לצלם צריך לאשר גישה למצלמה. לחצו על "לנסות שוב" ובחרו "אישור".'
      : 'המצלמה חסומה. לחצו על הסמל שליד כתובת האתר, אשרו "מצלמה", ואז לחצו על "לנסות שוב".';
  }
  if (error.name === 'NotReadableError' || error.name === 'AbortError') {
    return 'המצלמה תפוסה או כבויה. סגרו אפליקציות אחרות שמשתמשות בה, ואז לחצו על "לנסות שוב".';
  }
  if (error.name === 'NotFoundError') return 'לא נמצאה מצלמה במכשיר הזה.';
  return `המצלמה לא נפתחה (${error.name}). לחצו על "לנסות שוב".`;
}

async function openCamera() {
  showScreen('camera');
  $('camera-error').textContent = '';
  $('video').hidden = false;
  $('shoot-area').hidden = false;
  $('camera-retry').hidden = true;
  updateShootButton();
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1440 } },
      audio: false,
    });
    $('video').srcObject = stream;
    await $('video').play();
    if (gender) scrollToPreview();
  } catch (error) {
    closeCamera();
    const message = await describeCameraError(error);
    $('video').hidden = true;
    $('shoot-area').hidden = true;
    $('camera-retry').hidden = false;
    $('camera-error').textContent = `⚠ ${message}`;
    $('camera-error').scrollIntoView({ block: 'center' });
  }
  updateShootButton();
}

function closeCamera() {
  stream?.getTracks().forEach((track) => track.stop());
  stream = null;
  $('video').srcObject = null;
}

// Crops the frame to 3:4, exactly like the preview, and returns a JPEG data URL.
function capturePhoto() {
  const video = $('video');
  const { videoWidth, videoHeight } = video;
  const cropWidth = Math.min(videoWidth, videoHeight * PHOTO_RATIO);
  const cropHeight = cropWidth / PHOTO_RATIO;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(Math.min(MAX_PHOTO_WIDTH, cropWidth));
  canvas.height = Math.round(canvas.width / PHOTO_RATIO);
  canvas.getContext('2d').drawImage(
    video,
    (videoWidth - cropWidth) / 2, (videoHeight - cropHeight) / 2, cropWidth, cropHeight,
    0, 0, canvas.width, canvas.height,
  );
  return canvas.toDataURL('image/jpeg', 0.85);
}

function shoot() {
  if ($('shoot').disabled) return;
  selfie = capturePhoto();
  closeCamera();
  $('selfie').src = selfie;
  showScreen('review');
}

// --- Keeping the screen on ---

let wakeLock = null;
let keepAwake = false;

async function requestWakeLock() {
  if (!keepAwake || document.visibilityState !== 'visible') return;
  try {
    const lock = await navigator.wakeLock.request('screen');
    if (keepAwake) wakeLock = lock;
    else lock.release();
  } catch {
    // Not supported or refused. The game works without it.
  }
}

function setKeepAwake(on) {
  keepAwake = on;
  if (on) {
    requestWakeLock();
  } else {
    wakeLock?.release();
    wakeLock = null;
  }
}

// The browser drops the lock when the page is hidden.
document.addEventListener('visibilitychange', requestWakeLock);

// --- Round ---

async function requestFortune(job, photoDataUrl) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: accessCode, jobId: job.id, image: photoDataUrl.split(',')[1] }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (response.status === 401) throw new LockedError();
  const data = await response.json();
  if (!response.ok || !data.ok || !data.image) throw new Error('No image returned');

  const image = new Image();
  image.src = `data:${data.mimeType};base64,${data.image}`;
  await image.decode();
  return {
    imageUrl: image.src,
    file: await signFile(base64ToFile(data.image, data.mimeType), job[gender], job.punchline),
    downloadUrl: data.downloadUrl, // Missing when the image could not be stored
  };
}

function base64ToFile(base64, mimeType) {
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  const extension = mimeType === 'image/png' ? 'png' : 'jpg';
  return new File([bytes], `${FILE_NAME}.${extension}`, { type: mimeType });
}

// Moves the job names around the ball. The two rings turn in opposite directions.
// A slot gets its next name while it is behind the ball, so the change is not seen.
function startRings(wheel) {
  const rings = [['ring-top', 1], ['ring-bottom', -1]].map(([id, direction]) => {
    const slots = Array.from({ length: RING_SLOTS }, () => document.createElement('span'));
    $(id).replaceChildren(...slots);
    return { direction, slots };
  });
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const startedAt = performance.now();
  let frame;

  function draw() {
    const turned = (performance.now() - startedAt) * RING_DEGREES_PER_MS;
    rings.forEach(({ direction, slots }, ring) => {
      slots.forEach((slot, i) => {
        const angle = turned + (i * 360) / RING_SLOTS;
        const lap = Math.floor((angle + 180) / 360);
        const index = (ring * (wheel.length / 2) + i + lap * RING_SLOTS) % wheel.length;
        const name = wheel[index].wheel;
        if (slot.textContent !== name) slot.textContent = name;

        const shown = calm ? i * 360 / RING_SLOTS : angle;
        const facing = Math.cos((shown * Math.PI) / 180);
        slot.style.opacity = Math.max(0, facing * 1.7 - 0.7); // Gone before the edge of the ball
        slot.style.transform = `rotateY(${direction * shown}deg) translateZ(${RING_RADIUS_PX}px)`;
      });
    });
    frame = requestAnimationFrame(draw);
  }

  draw();
  return () => cancelAnimationFrame(frame);
}

// Runs the ball until stop() is called. "finished" resolves when the count reaches zero.
function startCountdown() {
  const stopRings = startRings(shuffle(jobs));
  const stopTension = startTensionSound(COUNTDOWN_MS / 1000);
  const startedAt = performance.now();
  let markFinished;
  const finished = new Promise((resolve) => { markFinished = resolve; });

  function tick() {
    const elapsed = performance.now() - startedAt;
    const seconds = Math.max(0, Math.ceil((COUNTDOWN_MS - elapsed) / 1000));

    $('number').textContent = seconds;
    $('ball').style.setProperty('--glow', Math.min(1, elapsed / COUNTDOWN_MS));

    if (seconds > 1) $('countdown-text').textContent = `עוד ${seconds} שניות לחשיפה`;
    else if (seconds === 1) $('countdown-text').textContent = 'עוד שנייה אחת לחשיפה';
    else $('countdown-text').textContent = 'העתיד עוד מתבהר...';

    if (seconds === 0) markFinished();
  }

  tick();
  const timer = setInterval(tick, 100);
  return {
    finished,
    stop() {
      clearInterval(timer);
      stopRings();
      stopTension();
    },
  };
}

// --- Saving the image ---

// The signed link travels after the "#", so it is not sent to the server of the page.
// The library comes from a CDN. Without it, or without a link, there is no QR code.
function showQr(downloadUrl) {
  if (!downloadUrl || !window.qrcode) return;
  try {
    const page = new URL('d.html', location.href);
    page.hash = downloadUrl;
    const code = window.qrcode(0, 'L'); // The link is long, so use the least dense code
    code.addData(page.href);
    code.make();
    $('qr').innerHTML = code.createSvgTag({ cellSize: 1, margin: 0, scalable: true });
    $('qr-area').hidden = false;
  } catch (error) {
    console.error('QR code failed', error);
  }
}

function hideQr() {
  $('qr-area').hidden = true;
  $('qr').replaceChildren();
}

function downloadFile(file) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

let sharing = false;

async function shareImage() {
  if (sharing || !resultFile) return;
  const file = resultFile;
  if (!navigator.canShare?.({ files: [file] })) return downloadFile(file);

  sharing = true;
  try {
    await navigator.share({ files: [file] });
  } catch (error) {
    // AbortError: the person closed the share menu.
    if (error.name !== 'AbortError') downloadFile(file);
  } finally {
    sharing = false;
  }
}

function showReveal(job, { imageUrl, file, downloadUrl }) {
  const name = job[gender];
  $('reveal-title').textContent = gender === 'male' ? 'ב־2027 אתה:' : 'ב־2027 את:';
  $('result-image').src = imageUrl;
  $('result-image').alt = name;
  $('result-job').textContent = name;
  $('result-punchline').textContent = job.punchline;
  resultFile = file;
  hideQr();
  showQr(downloadUrl);
  showScreen('reveal');

  celebrate();
}

// The library comes from a CDN. Without it, the reveal works with no confetti.
let fireworkTimers = [];

function celebrate() {
  const burst = (options) => window.confetti?.({
    colors: CONFETTI_COLORS,
    disableForReducedMotion: true,
    ...options,
  });

  playRevealSound(FIREWORKS.map(({ at }) => at));
  burst({ particleCount: 160, spread: 100, startVelocity: 40, origin: { y: 0.45 } });
  fireworkTimers = FIREWORKS.map(({ at, x, y }) => (
    setTimeout(() => burst({
      particleCount: 50,
      spread: 360,
      startVelocity: 18,
      gravity: 0.5,
      ticks: 90,
      scalar: 0.8,
      shapes: ['star', 'circle'],
      origin: { x, y },
    }), at * 1000)
  ));
}

function stopCelebration() {
  fireworkTimers.forEach(clearTimeout);
  window.confetti?.reset();
}

function showFail(error) {
  setKeepAwake(false);
  if (error instanceof LockedError) return askForCode('הקוד הוחלף. הקלידו את הקוד החדש.');
  // fetch reports a lost connection as a TypeError.
  const offline = !navigator.onLine || error.name === 'TypeError';
  $('fail-text').textContent = offline
    ? 'הכדור צריך חיבור לאינטרנט. בדקו את החיבור ונסו שוב.'
    : 'בואו ננסה שוב, עם אור טוב והפנים ישר למצלמה.';
  showScreen('fail');
}

// Forgets the person who just played. The jobs that were drawn stay used for the whole evening.
function nextPlayer() {
  stopCelebration();
  setKeepAwake(false);
  selfie = null;
  resultFile = null;
  hideQr();
  gender = null;
  updateShootButton();
  for (const input of document.querySelectorAll('[name="gender"]')) input.checked = false;
  for (const id of ['selfie', 'result-image']) $(id).removeAttribute('src');
  $('result-image').alt = '';
  $('result-job').textContent = '';
  $('result-punchline').textContent = '';
  showScreen('start');
}

async function playRound() {
  if (!$('countdown').hidden) return; // Ignores a second tap
  stopCelebration(); // Still running when the round starts from the reveal
  unlockSound();
  const job = drawJob();
  showScreen('countdown');
  setKeepAwake(true);

  const countdown = startCountdown();
  try {
    const [fortune] = await Promise.all([requestFortune(job, selfie), countdown.finished]);
    // Saved only on success, so a job that failed stays in the draw.
    saveUsedJobs([...readUsedJobs(), job.id]);
    showReveal(job, fortune);
  } catch (error) {
    showFail(error);
  } finally {
    countdown.stop();
  }
}

// --- Start ---

$('lock-form').addEventListener('submit', submitCode);
$('lock-retry').addEventListener('click', openLock);
$('begin').addEventListener('click', openCamera);
$('shoot').addEventListener('click', shoot);
$('retake').addEventListener('click', openCamera);
$('camera-retry').addEventListener('click', openCamera);
$('approve').addEventListener('click', playRound);
$('fail-retake').addEventListener('click', openCamera);
$('fail-next').addEventListener('click', nextPlayer);
$('share').addEventListener('click', shareImage);
$('again').addEventListener('click', playRound); // Same selfie and gender, another job
$('next').addEventListener('click', nextPlayer);
$('video').addEventListener('loadedmetadata', updateShootButton);
for (const input of document.querySelectorAll('[name="gender"]')) {
  input.addEventListener('change', () => {
    gender = input.value;
    updateShootButton();
    scrollToPreview();
  });
}

async function loadJobs() {
  try {
    const response = await fetch('jobs.json');
    if (!response.ok) throw new Error('jobs.json not loaded');
    jobs = await response.json();
    $('begin').disabled = false;
  } catch {
    $('load-error').textContent = '⚠ רשימת התפקידים לא נטענה. כדאי לרענן את הדף.';
  }
}

loadJobs();
openLock();
