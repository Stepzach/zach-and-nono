// Cloudflare Worker. Bind DB (D1), PHOTOS (KV) and the encrypted GALLERY_PIN secret.
const origin = 'https://stepzach.github.io';
const month = 30 * 86400000;
const windowMs = 600000;
const noteLimit = 65536; // Room for 12,000 four-byte characters and their metadata.
const noteCategories = new Set(['Love notes', 'Poems', 'My admiration', 'Reminders']);
const noteCategoryName = value => noteCategories.has(value) ? value : '';
const schema = [
  'CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS attempts (scope TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, uploaded INTEGER DEFAULT 0, caption TEXT, category TEXT, categories TEXT, year INTEGER, month INTEGER, width INTEGER, height INTEGER, createdAt INTEGER, deletedAt INTEGER)',
  "CREATE TABLE IF NOT EXISTS notes (id TEXT PRIMARY KEY, title TEXT, text TEXT, category TEXT, categories TEXT, year INTEGER, month INTEGER, createdAt INTEGER, deletedAt INTEGER, photoIds TEXT NOT NULL DEFAULT '[]')",
  'CREATE INDEX IF NOT EXISTS bin ON photos(deletedAt)'
];
let ready = false;
const json = (data, status = 200) => Response.json(data, {status});
const fail = (status, error) => json({error}, status);
const invalid = () => fail(400, 'Check the note and date, and choose one to three categories.');
const denied = () => fail(401, 'Enter the gallery code.');
const missing = () => fail(404, 'Photo not found. Refresh the gallery.');
const random = () => crypto.randomUUID().replaceAll('-', '');
const encode = new TextEncoder();
async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', encode.encode(text));
  return Array.from(new Uint8Array(bytes), v => v.toString(16).padStart(2, '0')).join('');
}
async function smallJSON(req, limit = 24576) {
  if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) return null;
  const text = await req.text();
  if (text.length > limit) return null;
  try { return JSON.parse(text); } catch { return null; }
}
async function signIn(req, env, now) {
  const entry = await smallJSON(req);
  if (typeof entry?.pin !== 'string' || !/^\d{6}$/.test(entry.pin)) return denied();
  const db = env.DB;
  const key = await hash('address:' + Math.floor(now / windowMs) + ':' + req.headers.get('CF-Connecting-IP'));
  const until = (Math.floor(now / windowMs) + 1) * windowMs;
  const count = (scope, limit) => db.prepare(
    'INSERT INTO attempts(scope,n,until) VALUES (?,1,?) ON CONFLICT(scope) DO UPDATE SET n=n+1 WHERE n<? RETURNING n'
  ).bind(scope + ':' + until, until, limit);
  const [local, global] = await db.batch([count(key, 6), count('all', 45)]);
  if (!local.results.length || !global.results.length) return fail(429, 'Try again in ten minutes.');
  let mismatch = 0;
  for (let i = 0; i < 6; ++i) mismatch |= env.GALLERY_PIN.charCodeAt(i) ^ entry.pin.charCodeAt(i);
  if (mismatch) return denied();
  const token = random() + random();
  const digest = await hash(token + ':' + env.GALLERY_PIN);
  const expires = now + 8 * 3600000;
  await db.batch([
    db.prepare('DELETE FROM attempts WHERE until<=? OR scope=?').bind(now, key + ':' + until),
    db.prepare('UPDATE attempts SET n=n-1 WHERE scope=?').bind('all:' + until),
    db.prepare('DELETE FROM sessions WHERE expires<=?').bind(now),
    db.prepare('INSERT INTO sessions(digest,expires) VALUES(?,?)').bind(digest, expires)
  ]);
  return json({token, expires});
}
function categoryName(value) {
  if (typeof value !== 'string') return '';
  const name = value.trim().replace(/\s+/g, ' ');
  if (name.length > 60) return '';
  switch (name.toLowerCase().replaceAll('’', "'")) {
    case 'me and nono': case 'together': return 'Together';
    case "nono's outfits": case 'outfits': return 'Outfits';
    case 'exploring paris': return 'Exploring Paris';
    case 'holidays': return 'Holidays';
    case 'at home': case 'at home with nono': case 'the day i fell in love': case 'random': return '';
    default: return name;
  }
}
function metadata(input, forNote = false) {
  const names = input.categories === undefined ? [input.category] : input.categories;
  if (!Array.isArray(names) || names.length < 1 || names.length > (forNote ? 1 : 3)) return null;
  const normalize = forNote ? noteCategoryName : categoryName;
  const categories = names.map(normalize);
  if (categories.includes('') || new Set(categories.map(s => s.toLowerCase())).size !== categories.length) return null;
  if (input.category !== undefined && normalize(input.category) !== categories[0]) return null;
  if (!['number','string'].includes(typeof input.year) || !/^[1-9]\d{3}$/.test(String(input.year))) return null;
  if (input.month != null && !['number','string'].includes(typeof input.month)) return null;
  const m = Number(input.month ?? 0);
  if (!Number.isInteger(m) || m < 0 || m > 12) return null;
  return [categories[0], JSON.stringify(categories), Number(input.year), m];
}
function fields(input) {
  if (typeof input?.caption !== 'string') return null;
  const caption = input.caption.trim();
  const meta = metadata(input);
  return meta && caption.length <= 200 ? [caption, ...meta] : null;
}

function validPhotoIds(ids) {
  return Array.isArray(ids) && ids.length <= 4 &&
    ids.every(id => typeof id === 'string' && /^(?:[a-f0-9]{16}|[a-f0-9]{32})$/.test(id)) &&
    new Set(ids).size === ids.length;
}

async function writeNote(req, db, id, now) {
  const missingNote = () => fail(404, 'Note not found. Refresh the gallery.');
  const invalidNote = () => fail(400, 'Check the note and date, and choose one note category.');
  let op;
  if (req.method === 'DELETE' && id) {
    if (req.headers.get('X-Confirm-Delete') !== 'permanent') return fail(409, 'Refresh the gallery before deleting.');
    op = db.prepare('DELETE FROM notes WHERE id=?').bind(id);
  } else if (req.method === (id ? 'PATCH' : 'POST')) {
    const input = await smallJSON(req, noteLimit);
    if (typeof input?.text !== 'string' || (input.title !== undefined && typeof input.title !== 'string')) return invalidNote();
    const title = input.title?.trim() || '', text = input.text.trim();
    if (!text || [...text].length > 12000 || [...title].length > 100) return invalidNote();
    const meta = metadata(input, true);
    if (!meta) return invalidNote();
    if (input.photoIds !== undefined && !validPhotoIds(input.photoIds)) {
      return fail(400, 'Choose up to four different gallery photos.');
    }
    // An omitted field preserves links on edit. Sending [] explicitly clears them.
    const links = input.photoIds === undefined ? null : JSON.stringify(input.photoIds);
    if (!id) {
      id = random();
      await db.prepare('INSERT INTO notes(id,title,text,category,categories,year,month,createdAt,photoIds) VALUES(?,?,?,?,?,?,?,?,?)')
        .bind(id, title, text, ...meta, now, links ?? '[]').run();
      return json({id}, 201);
    }
    op = db.prepare('UPDATE notes SET title=?,text=?,category=?,categories=?,year=?,month=?,photoIds=COALESCE(?,photoIds) WHERE id=?')
      .bind(title, text, ...meta, links, id);
  } else return missingNote();
  return (await op.run()).meta.changes ? json({ok:true}) : missingNote();
}

// Inspect the image data instead of trusting the filename or the browser's MIME field.
function format(b) {
  if (b.length < 20) return '';
  if (b[0] === 255 && b[1] === 216 && b[2] === 255 && b.at(-2) === 255 && b.at(-1) === 217) return 'image/jpeg';
  const tag = n => String.fromCharCode(...b.subarray(n, n + 4));
  if (tag(0) === 'RIFF' && tag(8) === 'WEBP' && ['VP8 ', 'VP8L', 'VP8X'].includes(tag(12)) &&
      new DataView(b.buffer).getUint32(4, true) + 8 === b.length) return 'image/webp';
  return '';
}
async function upload(req, env, now) {
  const data = await req.formData().catch(() => null);
  if (!data) return invalid();
  const input = Object.fromEntries(data);
  if (data.has('categories')) {
    try { input.categories = JSON.parse(input.categories); } catch { return invalid(); }
  }
  const meta = fields(input);
  if (!meta) return invalid();
  const width = Number(data.get('width')), height = Number(data.get('height'));
  if (![width, height].every(v => Number.isInteger(v) && v > 0 && v <= 1920)) return invalid();
  const id = random();
  /** @type {Array<[string, Uint8Array]>} */
  const files = [];
  for (const [kind, limit] of [['thumb', 100000], ['full', 1500000]]) {
    const file = data.get(kind);
    if (!file?.size || file.size > limit) return fail(413, 'Choose a smaller image.');
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!format(bytes)) return fail(415, 'Choose a supported photo.');
    files.push([id + '/' + kind, bytes]);
  }
  const stored = [];
  try {
    for (const [name, bytes] of files) {
      await env.PHOTOS.put(name, bytes.buffer);
      stored.push(name);
    }
    await env.DB.prepare('INSERT INTO photos(id,uploaded,caption,category,categories,year,month,width,height,createdAt) VALUES(?,1,?,?,?,?,?,?,?,?)')
      .bind(id, ...meta, width, height, now).run();
  } catch {
    await Promise.allSettled(stored.map(name => env.PHOTOS.delete(name)));
    return fail(503, 'Could not save the photo. Check storage or try again later.');
  }
  return json({id}, 201);
}
async function purge(env, id) {
  await Promise.all(['full','thumb'].map(kind => env.PHOTOS.delete(id + '/' + kind)));
  await env.DB.prepare('DELETE FROM photos WHERE id=? AND uploaded=1 AND deletedAt IS NOT NULL').bind(id).run();
}
async function cleanup(env, cutoff) {
  // Always retain a tombstone for an original, so that the static album cannot re-add it.
  const rows = await env.DB.prepare('SELECT id FROM photos WHERE uploaded=1 AND deletedAt<=? LIMIT 8').bind(cutoff).all();
  for (const {id} of rows.results) await purge(env,id);
}
async function route(req, env, ctx) {
  const path = new URL(req.url).pathname, method = req.method, now = Date.now();
  const db = env.DB;
  const configured = !!(db && env.PHOTOS && /^\d{6}$/.test(env.GALLERY_PIN || ''));
  if (method === 'GET' && path === '/') return json({ready: configured});
  if (req.headers.get('Origin') !== origin) return fail(403, 'Open the gallery to continue.');
  if (method === 'OPTIONS') return new Response(null, {status: 204});
  if (!configured) return fail(503, 'Gallery temporarily unavailable.');
  if (method !== 'GET' && req.headers.get('X-Gallery') !== '1') return denied();
  const note = /^\/api\/notes(?:\/([a-f0-9]{32}))?$/.exec(path);
  const limit = path === '/api/photos' ? 1650000 : note ? noteLimit : 24576;
  if (Number(req.headers.get('content-length')) > limit) return fail(413, 'Request too large.');
  const login = path === '/api/session' && method === 'POST';
  const auth = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('Authorization') || '');
  if (!login && !auth) return denied();
  if (!ready) {
    await db.batch(schema.map(sql => db.prepare(sql)));
    const ensureColumns = async (table, required) => {
      const columns = async () => (await db.prepare('PRAGMA table_info(' + table + ')').all()).results.map(c => c.name);
      const existing = await columns();
      for (const [name, type] of required) {
        if (existing.includes(name)) continue;
        try { await db.prepare('ALTER TABLE ' + table + ' ADD COLUMN ' + name + ' ' + type).run(); }
        catch (e) { if (!(await columns()).includes(name)) throw e; }
      }
    };
    await ensureColumns('photos', [['month', 'INTEGER'], ['categories', 'TEXT']]);
    await ensureColumns('notes', [['photoIds', "TEXT NOT NULL DEFAULT '[]'"]]);
    ready = true;
  }
  if (login) return signIn(req, env, now);
  const digest = await hash(auth[1] + ':' + env.GALLERY_PIN);
  const valid = await db.prepare('SELECT 1 FROM sessions WHERE digest=? AND expires>?').bind(digest, now).first();
  if (!valid) return denied();
  const cutoff = now - month;
  if (path === '/api/session' && method === 'DELETE') {
    await db.prepare('DELETE FROM sessions WHERE digest=?').bind(digest).run();
    return json({ok:true});
  }
  if (path === '/api/state' && method === 'GET') {
    const [photos, notes] = await db.batch([
      db.prepare('SELECT * FROM photos WHERE uploaded=0 OR deletedAt IS NULL ORDER BY createdAt DESC'),
      db.prepare('SELECT * FROM notes ORDER BY createdAt DESC')
    ]);
    ctx.waitUntil(cleanup(env, cutoff));
    // Legacy rows keep null here so the gallery can apply its curated defaults.
    for (const item of [...photos.results, ...notes.results]) {
      if (item.categories !== null) item.categories = JSON.parse(item.categories);
    }
    for (const item of notes.results) {
      let ids;
      try { ids = JSON.parse(item.photoIds); } catch { ids = []; }
      item.photoIds = validPhotoIds(ids) ? ids : [];
    }
    return json({photos:photos.results, notes:notes.results});
  }
  if (note) return writeNote(req, db, note[1], now);
  if (path === '/api/photos' && method === 'POST') return upload(req, env, now);
  const media = /^\/api\/media\/([a-f0-9]{32})\/(thumb|full)$/.exec(path);
  if (media && method === 'GET') {
    const row = await db.prepare('SELECT deletedAt FROM photos WHERE id=? AND uploaded=1').bind(media[1]).first();
    if (!row || row.deletedAt) return missing();
    const buffer = await env.PHOTOS.get(media[1] + '/' + media[2], 'arrayBuffer');
    if (!buffer) return missing();
    const type = format(new Uint8Array(buffer));
    if (!type) return missing();
    return new Response(buffer, {headers: {'Content-Type':type}});
  }
  const match = /^\/api\/photos\/([a-f0-9]{16}|[a-f0-9]{32})$/.exec(path);
  if (!match) return missing();
  const id = match[1];
  let op;
  if (method === 'DELETE') {
    if (req.headers.get('X-Confirm-Delete') !== 'permanent') return fail(409, 'Refresh the gallery before deleting.');
    op = id.length === 16
      ? db.prepare('INSERT INTO photos(id,deletedAt) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET deletedAt=excluded.deletedAt WHERE photos.deletedAt IS NULL').bind(id, now)
      : db.prepare('UPDATE photos SET deletedAt=1 WHERE id=? AND deletedAt IS NULL').bind(id);
  } else if (method === 'PATCH') {
    const meta = fields(await smallJSON(req));
    if (!meta) return invalid();
    op = id.length === 16
      ? db.prepare('INSERT INTO photos(id,caption,category,categories,year,month) VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET caption=excluded.caption,category=excluded.category,categories=excluded.categories,year=excluded.year,month=excluded.month WHERE photos.deletedAt IS NULL').bind(id, ...meta)
      : db.prepare('UPDATE photos SET caption=?,category=?,categories=?,year=?,month=? WHERE id=? AND deletedAt IS NULL').bind(...meta, id);
  } else return missing();
  const result = await op.run();
  // New deletions are final. If KV is unavailable, the next state read retries the purge.
  if (result.meta.changes && method==='DELETE' && id.length===32) {
    await purge(env,id).catch(()=>{});
  }
  return result.meta.changes ? json({ok:true}) : missing();
}
export default {
  async fetch(request, env, ctx) {
    let response;
    try { response = await route(request, env, ctx); }
    catch { response = fail(503, 'Gallery temporarily unavailable. Please try again.'); }
    const h = response.headers;
    h.set('Access-Control-Allow-Origin', origin);
    h.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    h.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Gallery, X-Confirm-Delete');
    h.set('Access-Control-Max-Age', '600');
    h.set('Cache-Control', 'private, no-store');
    h.set('X-Content-Type-Options', 'nosniff');
    h.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    return response;
  }
};
