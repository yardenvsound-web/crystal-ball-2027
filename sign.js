// Puts Yarden's logo at the bottom of an image, on a light label so it is readable on any photo.
const LOGO_WIDTH = 0.42; // Part of the image width
const MARGIN = 0.035;
const PADDING = 0.018;
const LABEL_COLOR = 'rgb(255 250 241 / 94%)';
const JPEG_QUALITY = 0.93;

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

// Starts early, so the logo is ready before the first image.
loadLogo().catch(() => {});

// Returns a signed copy. If the signature fails, returns the original, so the image is never lost.
export async function signFile(file) {
  const url = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = url;
    const [logo] = await Promise.all([loadLogo(), photo.decode()]);

    const canvas = document.createElement('canvas');
    const width = canvas.width = photo.naturalWidth;
    const height = canvas.height = photo.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(photo, 0, 0);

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
