// Public address of the Vercel project, without a trailing slash. Not a secret.
const PRODUCTION_API = 'https://crystal-ball-2027.vercel.app';

const isLocal = ['localhost', '127.0.0.1'].includes(location.hostname);
const API_URL = `${isLocal ? '' : PRODUCTION_API}/api/fortune`;

const MAX_PHOTO_WIDTH = 1024;
const REQUEST_TIMEOUT_MS = 45_000;

const $ = (id) => document.getElementById(id);

let jobs = [];
let photo = null; // JPEG data URL, kept in memory only
let isCreating = false;

function showStatus(text, isError = false) {
  $('status').textContent = text;
  $('status').classList.toggle('is-error', isError);
}

function updateForm() {
  $('create').disabled = isCreating || !photo || !$('job').value;
  $('photo').disabled = isCreating;
  $('job').disabled = isCreating;
}

// Shrinks the photo and converts it to JPEG. The browser applies the photo's rotation.
async function preparePhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();

    const scale = Math.min(1, MAX_PHOTO_WIDTH / image.naturalWidth);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * scale);
    canvas.height = Math.round(image.naturalHeight * scale);
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function requestFortune(jobId, photoDataUrl) {
  const response = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jobId, image: photoDataUrl.split(',')[1] }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const data = await response.json();
  if (!response.ok || !data.ok || !data.image) throw new Error('No image returned');
  return `data:${data.mimeType};base64,${data.image}`;
}

$('photo').addEventListener('change', async () => {
  const file = $('photo').files[0];
  if (!file) return;

  photo = null;
  $('preview').hidden = true;
  $('result').hidden = true;
  showStatus('');
  updateForm();
  try {
    photo = await preparePhoto(file);
    $('preview').src = photo;
    $('preview').hidden = false;
    $('photo-label').textContent = 'החלפת תמונה';
  } catch {
    showStatus('⚠ אי אפשר לפתוח את הקובץ. כדאי לבחור תמונה אחרת.', true);
  }
  $('photo').value = ''; // Lets the same file be chosen again
  updateForm();
});

$('job').addEventListener('change', updateForm);

$('test-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const job = jobs.find(({ id }) => id === $('job').value);
  if (isCreating || !photo || !job) return;

  isCreating = true;
  updateForm();
  $('result').hidden = true;

  const startedAt = performance.now();
  const seconds = () => (performance.now() - startedAt) / 1000;
  showStatus('יוצרים תמונה... 0 שניות');
  const timer = setInterval(() => {
    showStatus(`יוצרים תמונה... ${Math.floor(seconds())} שניות`);
  }, 1000);

  try {
    const image = await requestFortune(job.id, photo);
    const elapsed = seconds().toFixed(1);
    const name = job.male === job.female ? job.male : `${job.male} / ${job.female}`;
    $('result-image').src = image;
    $('result-image').alt = name;
    $('result-job').textContent = name;
    $('result-punchline').textContent = job.punchline;
    $('result-time').textContent = `זמן תגובה: ${elapsed} שניות`;
    $('result').hidden = false;
    showStatus('✓ התמונה מוכנה');
  } catch {
    showStatus('⚠ התמונה לא נוצרה. כדאי לנסות שוב.', true);
  } finally {
    clearInterval(timer);
    isCreating = false;
    updateForm();
  }
});

async function loadJobs() {
  try {
    const response = await fetch('jobs.json');
    if (!response.ok) throw new Error('jobs.json not loaded');
    jobs = await response.json();
    for (const { id, male, female } of jobs) {
      $('job').add(new Option(male === female ? male : `${male} / ${female}`, id));
    }
  } catch {
    showStatus('⚠ רשימת התפקידים לא נטענה. כדאי לרענן את הדף.', true);
  }
}

loadJobs();
