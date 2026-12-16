// Cloudflare Worker. Bind DB (D1), PHOTOS (KV) and the encrypted GALLERY_PIN secret.
const origin = 'https://stepzach.github.io';
const month = 30 * 86400000;
const windowMs = 600000;
const schema = [
  'CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS attempts (scope TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, uploaded INTEGER DEFAULT 0, caption TEXT, category TEXT, year INTEGER, month INTEGER, width INTEGER, height INTEGER, createdAt INTEGER, deletedAt INTEGER)',
  'CREATE INDEX IF NOT EXISTS bin ON photos(deletedAt)'
];
let ready = false;
const json = (data, status = 200) => Response.json(data, {status});
const fail = (status, error) => json({error}, status);
const invalid = () => fail(400, 'Check the label, year and category.');
const denied = () => fail(401, 'Enter the gallery code.');
const missing = () => fail(404, 'Photo not found. Refresh the gallery.');
const random = () => crypto.randomUUID().replaceAll('-', '');
const encode = new TextEncoder();
async function hash(text) {
  const bytes = await crypto.subtle.digest('SHA-256', encode.encode(text));
  return Array.from(new Uint8Array(bytes), v => v.toString(16).padStart(2, '0')).join('');
}
async function smallJSON(req) {
  if (!/^application\/json\b/i.test(req.headers.get('content-type') || '')) return null;
  const text = await req.text();
  if (text.length > 24576) return null;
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
function fields(input) {
  if (typeof input?.caption !== 'string' || typeof input?.category !== 'string') return null;
  const caption = input.caption.trim();
  const category = input.category.trim();
  if (caption.length > 200 || !category || category.length > 60 || !/^[1-9]\d{3}$/.test(String(input.year))) return null;
  const m = Number(input.month ?? 0);
  if (!Number.isInteger(m) || m < 0 || m > 12) return null;
  return [caption, category, Number(input.year), m];
}

async function saveDates(req, db) {
  const data = await smallJSON(req);
  const updates = data?.updates ?? (Array.isArray(data?.ids) ?
    data.ids.map(id => ({id, month:data.month, year:data.year})) : []);
  if (!Array.isArray(updates) || updates.length === 0 || updates.length > 200 ||
      updates.some(p => typeof p?.id !== 'string' || !/^([a-f0-9]{16}|[a-f0-9]{32})$/.test(p.id) ||
        !Number.isInteger(p.month) || p.month < 1 || p.month > 12 ||
        !Number.isInteger(p.year) || p.year < 1000 || p.year > 9999)) return invalid();
  // One atomic statement for a mixed batch. Never resurrect deleted photos or
  // overwrite captions and categories when all that's changing is a date.
  const result = await db.prepare(
    "INSERT INTO photos(id,year,month) " +
    "SELECT json_extract(value,'$.id'),json_extract(value,'$.year'),json_extract(value,'$.month') " +
    "FROM json_each(?) WHERE length(json_extract(value,'$.id'))=16 OR " +
    "EXISTS(SELECT 1 FROM photos WHERE id=json_extract(value,'$.id') AND uploaded=1) " +
    "ON CONFLICT(id) DO UPDATE SET year=excluded.year,month=excluded.month WHERE photos.deletedAt IS NULL"
  ).bind(JSON.stringify(updates)).run();
  return json({saved:result.meta.changes});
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
  const meta = fields(Object.fromEntries(data));
  if (!meta) return invalid();
  const width = Number(data.get('width')), height = Number(data.get('height'));
  if (![width, height].every(v => Number.isInteger(v) && v > 0 && v <= 1920)) return invalid();
  const id = random(), files = [];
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
    await env.DB.prepare('INSERT INTO photos(id,uploaded,caption,category,year,month,width,height,createdAt) VALUES(?,1,?,?,?,?,?,?,?)')
      .bind(id, ...meta, width, height, now).run();
  } catch {
    await Promise.allSettled(stored.map(name => env.PHOTOS.delete(name)));
    return fail(503, 'Could not save the photo. Check storage or try again later.');
  }
  return json({id}, 201);
}
async function cleanup(env, cutoff) {
  // Always retain a tombstone for an original, so that the static album cannot re-add it.
  const rows = await env.DB.prepare('SELECT id FROM photos WHERE uploaded=1 AND deletedAt<=? LIMIT 8').bind(cutoff).all();
  for (const {id} of rows.results) {
    await Promise.all(['full','thumb'].map(kind => env.PHOTOS.delete(id + '/' + kind)));
    await env.DB.prepare('DELETE FROM photos WHERE id=? AND deletedAt<=?').bind(id, cutoff).run();
  }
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
  if (Number(req.headers.get('content-length')) > (path === '/api/photos' ? 1650000 : 24576)) return fail(413, 'Request too large.');
  const login = path === '/api/session' && method === 'POST';
  const auth = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.get('Authorization') || '');
  if (!login && !auth) return denied();
  if (!ready) {
    await db.batch(schema.map(sql => db.prepare(sql)));
    const hasMonth = async () => (await db.prepare('PRAGMA table_info(photos)').all()).results.some(c => c.name === 'month');
    if (!await hasMonth()) {
      try { await db.prepare('ALTER TABLE photos ADD COLUMN month INTEGER').run(); }
      catch (e) { if (!await hasMonth()) throw e; }
    }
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
    const rows = await db.prepare('SELECT * FROM photos WHERE uploaded=0 OR deletedAt IS NULL OR deletedAt>? ORDER BY createdAt DESC').bind(cutoff).all();
    ctx.waitUntil(cleanup(env, cutoff));
    return json({photos:rows.results, cutoff});
  }
  if (path === '/api/dates' && method === 'PATCH') return saveDates(req, db);
  if (path === '/api/photos' && method === 'POST') return upload(req, env, now);
  const media = /^\/api\/media\/([a-f0-9]{32})\/(thumb|full)$/.exec(path);
  if (media && method === 'GET') {
    const row = await db.prepare('SELECT deletedAt FROM photos WHERE id=? AND uploaded=1').bind(media[1]).first();
    if (!row || (row.deletedAt && (media[2] === 'full' || row.deletedAt <= cutoff))) return missing();
    const buffer = await env.PHOTOS.get(media[1] + '/' + media[2], 'arrayBuffer');
    if (!buffer) return missing();
    const type = format(new Uint8Array(buffer));
    if (!type) return missing();
    return new Response(buffer, {headers: {'Content-Type':type}});
  }
  const match = /^\/api\/photos\/([a-f0-9]{16}|[a-f0-9]{32})(\/restore)?$/.exec(path);
  if (!match) return missing();
  const id = match[1];
  let op;
  if (match[2] && method === 'POST') {
    op = db.prepare('UPDATE photos SET deletedAt=NULL WHERE id=? AND deletedAt>?').bind(id, cutoff);
  } else if (!match[2] && method === 'DELETE') {
    op = id.length === 16
      ? db.prepare('INSERT INTO photos(id,deletedAt) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET deletedAt=excluded.deletedAt WHERE photos.deletedAt IS NULL').bind(id, now)
      : db.prepare('UPDATE photos SET deletedAt=? WHERE id=? AND deletedAt IS NULL').bind(now, id);
  } else if (!match[2] && method === 'PATCH') {
    const meta = fields(await smallJSON(req));
    if (!meta) return invalid();
    op = id.length === 16
      ? db.prepare('INSERT INTO photos(id,caption,category,year,month) VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET caption=excluded.caption,category=excluded.category,year=excluded.year,month=excluded.month WHERE photos.deletedAt IS NULL').bind(id, ...meta)
      : db.prepare('UPDATE photos SET caption=?,category=?,year=?,month=? WHERE id=? AND deletedAt IS NULL').bind(...meta, id);
  } else return missing();
  const result = await op.run();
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
    h.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Gallery');
    h.set('Access-Control-Max-Age', '600');
    h.set('Cache-Control', 'private, no-store');
    h.set('X-Content-Type-Options', 'nosniff');
    h.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    return response;
  }
};
