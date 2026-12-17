import { categoryNames, photoCategories, canonicalCategory } from './categories.js?v=14';
import { originalMonths } from './months.js?v=6';

export const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export function dateText(p) {
  return [monthNames[p.month - 1], p.year].filter(Boolean).join(' ');
}
const endpoint = 'https://zach-nono-gallery.zachstep05.workers.dev';
let token = '', base, timer;
const cached = new Map();
const sources = new WeakMap();

async function send(path, options = {}) {
  const headers = new Headers(options.headers);
  if (token) headers.set('Authorization', 'Bearer ' + token);
  if (options.method && options.method !== 'GET') headers.set('X-Gallery', '1');
  const result = await fetch(endpoint + path, {
    ...options, headers, cache: 'no-store', credentials: 'omit', redirect: 'error',
    signal: options.signal || AbortSignal.timeout?.(30000)
  });
  if (result.status === 401 && token) lock();
  return result;
}

export function lock() {
  document.body.replaceChildren();
  clearTimeout(timer);
  if (token) send('/api/session', {method:'DELETE', keepalive:true}).catch(()=>{});
  token = '';
  location.reload();
}

// Credentials live in this tab's memory only. Never include them in a link or a photo URL.
export async function login(pin) {
  const result = await send('/api/session', {
    method: 'POST', headers: {'Content-Type':'application/json'}, body:JSON.stringify({pin})
  });
  if (!result.ok) throw Object.assign(new Error('Could not open gallery'), {status: result.status});
  const session = await result.json();
  token = session.token;
  try {
    clearTimeout(timer);
    timer = setTimeout(lock, 8 * 3600000);
    return await readArchive();
  } catch (error) {
    clearTimeout(timer);
    token = '';
    throw error;
  }
}

async function originals() {
  if (!base) {
    const result = await fetch('../albums.json', {signal:AbortSignal.timeout?.(30000)});
    if (!result.ok) throw new Error('Could not load photos');
    base = await result.json();
  }
  return base;
}

// The heart site owns the originals. Cloud-specific updates never write to its albums.
export function mergeArchive(albums, state) {
  const groups = new Map(), changes = new Map(state.photos.map(p => [p.id, p]));
  const group = name => {
    if (!groups.has(name)) groups.set(name, {name, photos:[]});
    return groups.get(name);
  };
  categoryNames.forEach(group);
  const include = (photo, category, change) => {
    if (change?.deletedAt) return;
    const categories = photoCategories(photo.id, category, change);
    const item = {
      ...photo, category:categories[0], categories, caption:change?.caption ?? '',
      year:Number(change?.year ?? photo.year ?? 2026),
      month:Number(change?.month ?? photo.month ?? originalMonths[photo.id] ?? 0),
      deletedAt: null
    };
    for (const name of categories) group(name).photos.push(item);
  };
  for (const album of albums) {
    for (const p of album.photos || []) {
      if (p.kind === 'message' || excluded.has(p.id)) continue;
      include({...p, src:'../' + p.src, full:'../' + p.full}, album.name, changes.get(p.id));
    }
  }
  for (const p of state.photos) {
    if (!p.uploaded) continue;
    const media = '/api/media/' + p.id;
    include({...p, src:media + '/thumb', full:media + '/full', recent:true}, p.category, p);
  }
  return [...groups.values()];
}

// Share the gallery's album navigation while keeping letters and photo captions independent.
export function noteAlbums(rows = []) {
  const albums = new Map();
  for (const row of rows) {
    if (row.deletedAt || !row.text?.trim()) continue;
    const categories = [...new Set((row.categories ?? [row.category]).map(canonicalCategory).filter(Boolean))];
    if (!categories.length) categories.push('Together');
    const item = {...row, title: row.title || '', categories, category:categories[0]};
    for (const name of categories) {
      if (!albums.has(name)) albums.set(name, {name, photos:[]});
      albums.get(name).photos.push(item);
    }
  }
  return [...albums.values()];
}

export async function readArchive() {
  const [archive, response] = await Promise.all([originals(), send('/api/state')]);
  if (!response.ok) throw new Error('Could not update photos');
  const state = await response.json();
  return {photos:mergeArchive(archive, state), notes:noteAlbums(state.notes)};
}
export function api(path, options) { return send(path, options); }

async function media(path) {
  for (const delay of [0, 850, 2500]) {
    if (delay) await new Promise(done => setTimeout(done, delay));
    const res = await send(path);
    if (res.ok) return URL.createObjectURL(await res.blob());
    if (res.status !== 404) break;
  }
  throw new Error('Photo unavailable');
}
export function setImage(img, path) {
  sources.set(img, path);
  if (!path.startsWith('/api/media/')) {
    img.src = path;
    return;
  }
  img.removeAttribute('src');
  if (!cached.has(path)) cached.set(path, media(path));
  cached.get(path).then(url => {
    if (sources.get(img) === path) img.src = url;
  }).catch(() => {
    cached.delete(path);
    if (sources.get(img) === path) img.alt = 'Photo unavailable. Try again shortly.';
  });
}

export function releaseMedia() {
  for (const promise of cached.values()) promise.then(url => URL.revokeObjectURL(url)).catch(()=>{});
  cached.clear();
}

// Retire these original screenshots for this gallery only.
const excluded = new Set(["56b27d9c0c19aadb","1a40e45fdb90e3fc","f96867849388272c","b8c82a66043f9d19","84e385a46cd2e581","d94cdfd41ca5c755","99bca2f707d0c763","ddcdde8b8ddfdae1","7788e22d763342bf","e0e180925803a24d","957a036516ba5d67"]);
