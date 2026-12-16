// Read the camera's local calendar date before compression strips metadata.
// Neither the filename nor the file's last-modified timestamp is a capture date.
const LIMIT = 512 * 1024;
function sub(view, offset, size = view.byteLength - offset) {
  if (offset < 0 || size < 0 || offset + size > view.byteLength) throw new RangeError();
  return new DataView(view.buffer, view.byteOffset + offset, size);
}
function text(view, start, length = 4) {
  const chars = sub(view, start, length);
  return String.fromCharCode(...new Uint8Array(chars.buffer, chars.byteOffset, length));
}

function exif(view) {
  if (view.byteLength < 8) return null;
  if (text(view, 0, 6) === 'Exif\0\0') view = sub(view, 6);
  const order = text(view, 0, 2);
  const little = order === 'II';
  const u16 = pos => view.getUint16(pos, little);
  const u32 = pos => view.getUint32(pos, little);
  if ((!little && order !== 'MM') || u16(2) !== 42) return null;

  let original = null, digitized = null, exifDirectory;
  function directory(offset) {
    if (offset < 8 || offset + 2 > view.byteLength) return;
    const entries = u16(offset);
    if (entries > 4096 || offset + 2 + entries * 12 > view.byteLength) return;
    for (let i = 0; i < entries; i++) {
      const pos = offset + 2 + 12 * i;
      const tag = u16(pos), type = u16(pos + 2), count = u32(pos + 4), target = u32(pos + 8);
      if (tag === 0x8769 && (type === 4 || type === 13) && count === 1) exifDirectory = target;
      if ((tag !== 0x9003 && tag !== 0x9004) || type !== 2 || count < 10 || target + 10 > view.byteLength) continue;
      const date = text(view, target, 10);
      if (!/^[1-9]\d{3}:\d{2}:\d{2}$/.test(date)) continue;
      const [year, month, day] = date.split(':').map(Number);
      if (month < 1 || month > 12 || day < 1 || day > new Date(Date.UTC(year, month, 0)).getUTCDate()) continue;
      if (tag === 0x9003) original = { month, year };
      else digitized = { month, year };
    }
  }
  directory(u32(4));
  if (exifDirectory) directory(exifDirectory);
  return original || digitized;
}

// ISO BMFF (HEIC/HEIF/AVIF) stores EXIF in an item, often after the image data.
// Follow the item index instead of scanning the photo for date-shaped strings.
function box(header, remaining) {
  let size = header.getUint32(0) || remaining;
  const prefix = size === 1 ? 16 : 8;
  if (prefix === 16) size = Number(header.getBigUint64(8));
  if (size < prefix || size > remaining) throw new RangeError();
  return { type: text(header, 4), size, prefix };
}
function* children(view, start) {
  for (let pos = start, i = 0; pos + 8 <= view.byteLength && i < 4096; i++) {
    const { type, size, prefix } = box(sub(view, pos), view.byteLength - pos);
    yield { type, data: sub(view, pos + prefix, size - prefix), offset: pos + prefix };
    pos += size;
  }
}
function exifId(info) {
  for (const { type, data } of children(info, info.getUint8(0) === 0 ? 6 : 8)) {
    if (type !== 'infe') continue;
    const version = data.getUint8(0);
    if (version === 2 && text(data, 8) === 'Exif') return data.getUint16(4);
    if (version === 3 && text(data, 10) === 'Exif') return data.getUint32(4);
  }
  return null;
}
async function heif(meta, base, read, size) {
  let id = null, loc, inline;
  for (const item of children(meta, 4)) {
    if (item.type === 'iinf') id = exifId(item.data);
    if (item.type === 'iloc') loc = item.data;
    if (item.type === 'idat') inline = { start: base + item.offset, size: item.data.byteLength };
  }
  if (id === null || !loc || loc.getUint8(0) > 2) return null;
  const version = loc.getUint8(0);
  const offsetBytes = loc.getUint8(4) >> 4, lengthBytes = loc.getUint8(4) & 15;
  const baseBytes = loc.getUint8(5) >> 4, indexBytes = version ? loc.getUint8(5) & 15 : 0;
  let pos = 6;
  function take(n) {
    if (n > 8) throw new RangeError();
    let value = 0;
    for (let j = 0; j < n; j++) value = value * 256 + loc.getUint8(pos++);
    if (!Number.isSafeInteger(value)) throw new RangeError();
    return value;
  }
  const keyBytes = version < 2 ? 2 : 4;
  const count = take(keyBytes);
  for (let i = 0; i < Math.min(count, 4096); i++) {
    const current = take(keyBytes), method = version ? take(2) & 15 : 0;
    const external = take(2), offset = take(baseBytes), parts = take(2);
    if (current !== id) {
      pos += parts * (offsetBytes + lengthBytes + indexBytes);
      continue;
    }
    if (external || method > 1 || !parts || parts > 32) return null;
    const source = method === 1 ? inline : { start: 0, size };
    if (!source) return null;
    const data = new Uint8Array(LIMIT);
    let used = 0;
    for (let part = 0; part < parts && used < LIMIT; part++) {
      take(indexBytes);
      const start = offset + take(offsetBytes);
      const length = take(lengthBytes) || source.size - start;
      if (start + length > source.size) return null;
      const bytes = await read(source.start + start, Math.min(length, LIMIT - used));
      data.set(new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength), used);
      used += bytes.byteLength;
    }
    if (used < 12) return null;
    const item = new DataView(data.buffer, 0, used);
    const tiff = 4 + item.getUint32(0);
    return exif(tiff < used ? sub(item, tiff) : item);
  }
  return null;
}

export async function captureDate(file) {
  try {
    if (!file || !Number.isSafeInteger(file.size) || file.size < 12) return null;
    const size = file.size;
    let budget = 4 * LIMIT, reads = 0;
    const read = async (offset, length) => {
      if (!Number.isSafeInteger(offset) || offset < 0 || length < 0 || offset + length > size ||
          length > LIMIT || (budget -= length) < 0 || ++reads > 256) throw new RangeError();
      return new DataView(await file.slice(offset, offset + length).arrayBuffer());
    };
    const header = await read(0, 12);
    if (['II', 'MM'].includes(text(header, 0, 2))) return exif(await read(0, Math.min(size, LIMIT)));
    if (header.getUint16(0) === 0xffd8) {
      for (let pos = 2; pos + 4 <= size;) {
        const segment = await read(pos, 4);
        const marker = segment.getUint8(1);
        if (segment.getUint8(0) !== 0xff || marker === 0xda || marker === 0xd9) break;
        if (marker === 0xff) { pos++; continue; }
        const length = segment.getUint16(2);
        if (length < 2 || pos + 2 + length > size) return null;
        if (marker === 0xe1) {
          const app = await read(pos + 4, length - 2);
          if (app.byteLength >= 6 && text(app, 0, 6) === 'Exif\0\0') return exif(app);
        }
        pos += length + 2;
      }
      return null;
    }
    const png = text(header, 0, 8) === '\x89PNG\r\n\x1a\n';
    const webp = text(header, 0) === 'RIFF' && text(header, 8) === 'WEBP';
    if (png || webp) {
      for (let pos = png ? 8 : 12; pos + 8 <= size;) {
        const chunk = await read(pos, 8);
        const type = text(chunk, png ? 4 : 0);
        const length = chunk.getUint32(png ? 0 : 4, webp);
        if (pos + 8 + length > size || type === 'IEND') break;
        if (type === (png ? 'eXIf' : 'EXIF')) return exif(await read(pos + 8, Math.min(length, LIMIT)));
        pos += 8 + length + (png ? 4 : length % 2);
      }
    } else if (text(header, 4) === 'ftyp') {
      for (let pos = 0; pos + 8 <= size;) {
        const next = await read(pos, Math.min(size - pos, 16));
        const { type, size: length, prefix } = box(next, size - pos);
        if (type === 'meta') {
          const meta = await read(pos + prefix, length - prefix);
          return await heif(meta, pos + prefix, read, size);
        }
        pos += length;
      }
    }
  } catch {
    // Missing, malformed or too-large metadata must never prevent an upload.
  }
  return null;
}
