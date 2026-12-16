// Only freshly rendered pixels leave the device. Never fall back to uploading the input.
const JPEG = 'image/jpeg';
const WEBP = 'image/webp';
const PHOTO = { edge: 1920, target: 450000, limit: 1500000, webp: .86, jpeg: .89 };
const THUMB = { edge: 400, target: 32000, limit: 100000, webp: .78, jpeg: .82 };

// A large camera JPEG may take hundreds of MB at its native resolution. Ask
// the decoder to shrink the long edge, without overriding EXIF orientation.
function jpegDimensions(bytes, view) {
  let i = 2;
  while (i + 9 < bytes.length && bytes[i] === 0xff) {
    while (bytes[i] === 0xff) i++;
    if (i + 8 >= bytes.length) break;
    const marker = bytes[i++];
    if (marker === 0xda || marker === 0xd9) break;
    const length = view.getUint16(i);
    if (length < 2) break;
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return [view.getUint16(i + 5), view.getUint16(i + 3)];
    }
    i += length;
  }
  return [];
}

async function inspect(file) {
  if (!file?.size) throw new Error('This file is empty. Choose another photo.');
  if (file.size > 64 * 1024 * 1024) throw new Error('Choose a photo smaller than 64 MB.');
  const header = await file.slice(0, 256 * 1024).arrayBuffer();
  const bytes = new Uint8Array(header);
  const view = new DataView(header);
  const text = String.fromCharCode(...bytes.subarray(0, 48));
  let type;
  let dimensions = [];
  if (text.startsWith('\xff\xd8\xff')) {
    type = JPEG;
    dimensions = jpegDimensions(bytes, view);
  } else if (text.startsWith('\x89PNG\r\n\x1a\n') && bytes.length >= 24) {
    type = 'image/png';
    dimensions = [view.getUint32(16), view.getUint32(20)];
  } else if (text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP') type = WEBP;
  else if (/^GIF8[79]a/.test(text)) type = 'image/gif';
  else if (text.startsWith('BM')) type = 'image/bmp';
  else if (text.startsWith('II*\0') || text.startsWith('MM\0*')) type = 'image/tiff';
  else if (text.slice(4, 8) === 'ftyp') {
    if (/avif|avis/.test(text)) type = 'image/avif';
    else if (/hei[csx]|hev[cx]/.test(text)) type = 'image/heic';
    else if (/mif1|msf1/.test(text)) type = 'image/heif';
  }
  if (!type) throw new Error('Choose a photo such as a JPEG, PNG, WebP or HEIC file.');
  const [w, h] = dimensions;
  if (w * h > 100000000) throw new Error('This photo is over 100 megapixels. Try a smaller copy.');
  const options = { imageOrientation: 'from-image' };
  if (Math.max(w, h) > PHOTO.edge && Math.max(w, h) <= 3 * Math.min(w, h)) {
    options[w >= h ? 'resizeWidth' : 'resizeHeight'] = PHOTO.edge;
    options.resizeQuality = 'high';
  }
  return { input: file.slice(0, file.size, type), options };
}

async function decode(input, options) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(input, options);
      return { pixels: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Some browsers can open HEIC via an image element but not via ImageBitmap.
    }
  }
  const image = new Image();
  const url = URL.createObjectURL(input);
  const release = () => { image.removeAttribute('src'); URL.revokeObjectURL(url); };
  try {
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = url;
    });
    return { pixels: image, width: image.naturalWidth, height: image.naturalHeight, release };
  } catch {
    release();
    if (/^image\/hei/.test(input.type)) {
      throw new Error('This browser could not read HEIC. Try Safari on your iPhone or choose a JPEG copy.');
    }
    throw new Error('This browser could not open the photo. Try a JPEG or PNG copy.');
  }
}

function draw(pixels, width, height, edge) {
  if (!width || !height) throw new Error('The photo has no readable pixels.');
  const scale = Math.min(1, edge / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext('2d', { colorSpace: 'srgb' });
  if (!ctx) throw new Error('Not enough memory to resize this photo. Try a smaller copy.');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(pixels, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Safari versions without a WebP encoder can silently return a PNG instead.
let supportsWebP;
function outputType() {
  if (supportsWebP === undefined) {
    const test = document.createElement('canvas');
    test.width = test.height = 1;
    try { supportsWebP = test.toDataURL(WEBP).startsWith('data:image/webp'); }
    catch { supportsWebP = false; }
  }
  return supportsWebP ? WEBP : JPEG;
}

async function encode(canvas, profile) {
  let type = outputType();
  let quality = type === WEBP ? profile.webp : profile.jpeg;
  let tuned = false;
  while (true) {
    if (type === JPEG) {
      // Composite transparent PNGs onto white in browsers that require JPEG.
      const ctx = canvas.getContext('2d');
      ctx.globalCompositeOperation = 'destination-over';
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    const blob = await new Promise(resolve => canvas.toBlob(resolve, type, quality));
    if (!blob?.size || blob.type !== type) {
      if (type === JPEG) throw new Error('This photo could not be compressed. Try a smaller copy.');
      supportsWebP = false;
      type = JPEG;
      quality = profile.jpeg;
      tuned = false;
      continue;
    }
    const edge = Math.max(canvas.width, canvas.height);
    if (blob.size <= profile.target || (tuned && blob.size <= profile.limit &&
        (blob.size <= profile.target * 1.3 || edge <= profile.edge * .80))) return blob;
    if (!tuned) {
      // Preserve detail on ordinary photos and trim quality only when necessary.
      quality -= Math.min(.11, .035 + .08 * (blob.size / profile.target - 1));
      tuned = true;
      continue;
    }
    if (edge <= 64) throw new Error('This photo could not fit the upload limit.');
    const next = Math.max(64, Math.floor(edge * Math.max(.70, Math.sqrt(profile.target / blob.size))));
    const reduced = draw(canvas, canvas.width, canvas.height, next);
    canvas.width = reduced.width;
    canvas.height = reduced.height;
    canvas.getContext('2d').drawImage(reduced, 0, 0);
    reduced.width = reduced.height = 1;
  }
}

export async function compressPhoto(file) {
  const { input, options } = await inspect(file);
  const source = await decode(input, options);
  let canvas, thumbnail;
  try {
    canvas = draw(source.pixels, source.width, source.height, PHOTO.edge);
  } finally {
    source.release();
  }
  try {
    const full = await encode(canvas, PHOTO);
    const { width, height } = canvas;
    if (Math.max(width, height) <= THUMB.edge && full.size <= THUMB.limit) {
      return { full, thumb: full, width, height };
    }
    thumbnail = draw(canvas, width, height, THUMB.edge);
    const thumb = await encode(thumbnail, THUMB);
    return { full, thumb, width, height };
  } finally {
    canvas.width = canvas.height = 1;
    if (thumbnail) thumbnail.width = thumbnail.height = 1;
  }
}
