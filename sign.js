// Prepares the image for sharing. A strip above the photo holds the title and the job,
// so they never cover the photo. Yarden's logo sits on a light label at the bottom.
const TITLE = 'אני ב2027:';
const TITLE_SIZE = 0.068; // Part of the image width
const TITLE_COLOR = '#FFCA56';
const JOB_SIZE = 0.088;
const JOB_COLOR = '#FFFAF1';
const MAX_TEXT_WIDTH = 0.92;
const STRIP_COLORS = ['#150B33', '#440A69'];
const FONT_TIMEOUT_MS = 1500;
const LOGO_WIDTH = 0.33; // Part of the image width
const MARGIN = 0.035;
const PADDING = 0.015;
const LABEL_COLOR = 'rgb(255 250 241 / 94%)';
const JPEG_QUALITY = 0.93;

const titleFont = (size) => `600 ${size}px Fredoka, Heebo, Arial, sans-serif`;

let logoPromise = null;

function loadLogo() {
  logoPromise ??= (async () => {
    const logo = new Image();
    logo.src = new URL('assets/logo.svg', import.meta.url).href;
    await logo.decode();
    return logo;
  })().catch((error) => {
    logoPromise = null; // The next image tries again
    throw error;
  });
  return logoPromise;
}

// A slow font must not hold the image back. Without it, the title uses a regular font.
function loadFont() {
  return Promise.race([
    document.fonts.load(titleFont(60), TITLE).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, FONT_TIMEOUT_MS)),
  ]);
}

// The job is missing on the download page, and then the strip holds only the title.
function stripHeight(width, job) {
  return Math.round(width * (job ? 0.25 : 0.13));
}

function drawStrip(context, width, job) {
  const height = stripHeight(width, job);
  const background = context.createLinearGradient(0, 0, 0, height);
  STRIP_COLORS.forEach((color, i) => background.addColorStop(i, color));
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  context.direction = 'rtl';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = titleFont(width * TITLE_SIZE);
  context.fillStyle = TITLE_COLOR;
  context.fillText(TITLE, width / 2, height * (job ? 0.29 : 0.53));
  if (!job) return;

  // A long job name gets a smaller font, so it stays on one line.
  let size = width * JOB_SIZE;
  context.font = titleFont(size);
  size *= Math.min(1, (width * MAX_TEXT_WIDTH) / context.measureText(job).width);
  context.font = titleFont(size);
  context.fillStyle = JOB_COLOR;
  context.fillText(job, width / 2, height * 0.68);
}

// Starts early, so the logo and the font are ready before the first image.
loadLogo().catch(() => {});
loadFont();

// Returns a signed copy. If the signature fails, returns the original, so the image is never lost.
export async function signFile(file, job = '') {
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = url;
    const [logo] = await Promise.all([loadLogo(), photo.decode(), loadFont()]);

    const canvas = document.createElement('canvas');
    const width = canvas.width = photo.naturalWidth;
    const photoTop = stripHeight(width, job);
    const height = canvas.height = photo.naturalHeight + photoTop;
    const context = canvas.getContext('2d');
    context.drawImage(photo, 0, photoTop);

    drawStrip(context, width, job);

    const logoWidth = width * LOGO_WIDTH;
    const logoHeight = logoWidth * (logo.naturalHeight / logo.naturalWidth);
    const padding = width * PADDING;
    const labelWidth = logoWidth + padding * 2;
    const labelHeight = logoHeight + padding;
    const x = (width - labelWidth) / 2;
    const y = height - width * MARGIN - labelHeight;

    context.fillStyle = LABEL_COLOR;
    context.beginPath();
    context.roundRect(x, y, labelWidth, labelHeight, labelHeight / 4);
    context.fill();
    context.drawImage(logo, x + padding, y + padding / 2, logoWidth, logoHeight);

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, file.type, JPEG_QUALITY));
    if (!blob) throw new Error('Canvas export failed');
    return new File([blob], file.name, { type: blob.type });
  } catch (error) {
    console.error('Signature failed', error);
    return file;
  } finally {
    URL.revokeObjectURL(url);
  }
}
