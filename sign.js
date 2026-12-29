// Prepares the image for sharing. A strip above the photo holds the title, the job and the punchline,
// so they never cover the photo. The logos sit on light labels at the bottom.
const TITLE = 'אני ב2027:';
const TITLE_SIZE = 0.068; // Part of the image width
const TITLE_COLOR = '#FFCA56';
const JOB_SIZE = 0.088;
const JOB_COLOR = '#FFFAF1';
const PUNCHLINE_SIZE = 0.058;
const PUNCHLINE_COLOR = '#FFEBA1';
const MAX_TEXT_WIDTH = 0.92;
const STRIP_COLORS = ['#150B33', '#440A69'];
const FONT_TIMEOUT_MS = 1500;
const LOGO_WIDTH = 0.33; // Part of the image width
const MARGIN = 0.035;
const PADDING = 0.015;
const LABEL_COLOR = 'rgb(255 250 241 / 94%)';
const JPEG_QUALITY = 0.93;

const titleFont = (size) => `600 ${size}px Fredoka, Heebo, Arial, sans-serif`;

const LOGOS = ['assets/event-logo.svg', 'assets/logo.svg']; // From left to right
let logosPromise = null;

function loadLogos() {
  logosPromise ??= Promise.all(LOGOS.map(async (path) => {
    const logo = new Image();
    logo.src = new URL(path, import.meta.url).href;
    await logo.decode();
    return logo;
  })).catch((error) => {
    logosPromise = null; // The next image tries again
    throw error;
  });
  return logosPromise;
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
  return Math.round(width * (job ? 0.325 : 0.13));
}

// A long text gets a smaller font, so it stays on one line.
function drawLine(context, text, { width, y, size, color }) {
  context.font = titleFont(size);
  const scale = Math.min(1, (width * MAX_TEXT_WIDTH) / context.measureText(text).width);
  context.font = titleFont(size * scale);
  context.fillStyle = color;
  context.fillText(text, width / 2, y);
}

function drawStrip(context, width, job, punchline) {
  const height = stripHeight(width, job);
  const background = context.createLinearGradient(0, 0, 0, height);
  STRIP_COLORS.forEach((color, i) => background.addColorStop(i, color));
  context.fillStyle = background;
  context.fillRect(0, 0, width, height);

  context.direction = 'rtl';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  drawLine(context, TITLE, {
    width, y: width * (job ? 0.072 : 0.069), size: width * TITLE_SIZE, color: TITLE_COLOR,
  });
  if (!job) return;
  drawLine(context, job, { width, y: width * 0.17, size: width * JOB_SIZE, color: JOB_COLOR });
  drawLine(context, punchline, {
    width, y: width * 0.262, size: width * PUNCHLINE_SIZE, color: PUNCHLINE_COLOR,
  });
}

// Starts early, so the logo and the font are ready before the first image.
loadLogos().catch(() => {});
loadFont();

// Returns a signed copy. If the signature fails, returns the original, so the image is never lost.
export async function signFile(file, job = '', punchline = '') {
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = url;
    const [logos] = await Promise.all([loadLogos(), photo.decode(), loadFont()]);

    const canvas = document.createElement('canvas');
    const width = canvas.width = photo.naturalWidth;
    const photoTop = stripHeight(width, job);
    const height = canvas.height = photo.naturalHeight + photoTop;
    const context = canvas.getContext('2d');
    context.drawImage(photo, 0, photoTop);

    drawStrip(context, width, job, punchline);

    const logoWidth = width * LOGO_WIDTH;
    const padding = width * PADDING;
    const labelWidth = logoWidth + padding * 2;
    const heightOf = (logo) => logoWidth * (logo.naturalHeight / logo.naturalWidth);
    const labelHeight = Math.max(...logos.map(heightOf)) + padding;
    const rowWidth = labelWidth * logos.length + padding * (logos.length - 1);
    const y = height - width * MARGIN - labelHeight;

    logos.forEach((logo, i) => {
      const x = (width - rowWidth) / 2 + i * (labelWidth + padding);
      context.fillStyle = LABEL_COLOR;
      context.beginPath();
      context.roundRect(x, y, labelWidth, labelHeight, labelHeight / 4);
      context.fill();
      const logoHeight = heightOf(logo);
      context.drawImage(logo, x + padding, y + (labelHeight - logoHeight) / 2, logoWidth, logoHeight);
    });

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
