// Prepares the image for sharing: a title at the top and Yarden's logo at the bottom.
// Both sit on a label, so they are readable on any photo.
const TITLE = 'אני ב2027:';
const TITLE_SIZE = 0.068; // Part of the image width
const TITLE_COLOR = '#FFCA56';
const TITLE_LABEL_COLOR = 'rgb(21 11 51 / 85%)';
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

function drawTitle(context, width) {
  const size = width * TITLE_SIZE;
  context.font = titleFont(size);
  context.direction = 'rtl';
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  const labelWidth = context.measureText(TITLE).width + size * 1.2;
  const labelHeight = size * 1.5;
  const y = width * MARGIN;
  context.fillStyle = TITLE_LABEL_COLOR;
  context.beginPath();
  context.roundRect((width - labelWidth) / 2, y, labelWidth, labelHeight, labelHeight / 2);
  context.fill();
  context.fillStyle = TITLE_COLOR;
  context.fillText(TITLE, width / 2, y + labelHeight * 0.53);
}

// Starts early, so the logo and the font are ready before the first image.
loadLogo().catch(() => {});
loadFont();

// Returns a signed copy. If the signature fails, returns the original, so the image is never lost.
export async function signFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = url;
    const [logo] = await Promise.all([loadLogo(), photo.decode(), loadFont()]);

    const canvas = document.createElement('canvas');
    const width = canvas.width = photo.naturalWidth;
    const height = canvas.height = photo.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(photo, 0, 0);

    drawTitle(context, width);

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
