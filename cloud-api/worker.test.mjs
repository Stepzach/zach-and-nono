// Run with Node 22.12+ using node --experimental-sqlite --test worker.test.mjs.
// All data is synthetic and all storage is ephemeral.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';


const ORIGIN = 'https://stepzach.github.io';
const PIN = '012345'; // Test fixture only
const ORIGINAL = '0123456789abcdef';
const FULL = Buffer.from('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA', 'base64');
const THUMB = Buffer.from('UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==', 'base64');
const details = { category: 'Weekend walks', caption: 'Canal at sunset', year: 2026 };

// D1-like statements use real SQLite SQL, parameters, constraints and transactions.
function database(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  function prepare(sql, args = []) {
    function run() {
      const results = db.prepare(sql).all(...args);
      const meta = db.prepare('SELECT changes() AS changes, last_insert_rowid() AS last_row_id').get();
      return { success: true, results, meta };
    }
    return {
      bind: (...values) => prepare(sql, values),
      first(column) {
        const row = db.prepare(sql).get(...args);
        return (column ? row?.[column] : row) ?? null;
      },
      all: run,
      run,
    };
  }
  return {
    prepare,
    exec: sql => db.exec(sql),
    batch(statements) {
      db.exec('BEGIN');
      try {
        const result = statements.map(stmt => stmt.run());
        db.exec('COMMIT');
        return result;
      } catch (err) {
        db.exec('ROLLBACK');
        throw err;
      }
    },
  };
}

class MemoryKV {
  entries = new Map();
  async put(key, value, options = {}) {
    const bytes = await new Response(value).arrayBuffer();
    this.entries.set(key, { bytes, metadata: options.metadata ?? null });
  }
  async get(key, options = 'text') {
    const item = this.entries.get(key);
    if (!item) return null;
    const response = new Response(item.bytes);
    switch (typeof options === 'string' ? options : options.type) {
      case 'arrayBuffer': return response.arrayBuffer();
      case 'stream': return response.body;
      case 'json': return response.json();
      default: return response.text();
    }
  }
  async getWithMetadata(key, options) {
    return { value: await this.get(key, options), metadata: this.entries.get(key)?.metadata ?? null };
  }
  async delete(key) { this.entries.delete(key); }
}

function fixture(t) {
  // Each fixture runs a new Worker isolate against a fresh database.
  const loaded = import('./worker.mjs?case=' + encodeURIComponent(t.name));
  const env = { GALLERY_PIN: PIN, DB: database(t), PHOTOS: new MemoryKV() };
  const request = async (method, path, body, token, origin = ORIGIN) => {
    const headers = new Headers({
      Origin: origin,
      'CF-Connecting-IP': '192.0.2.15',
      'X-Gallery': '1',
    });
    if (token) headers.set('Authorization', 'Bearer ' + token);
    if (body != null && !(body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(body);
    }
    const req = new Request('https://gallery.example.test/api/' + path, { method, headers, body });
    const promises = [];
    const response = await (await loaded).default.fetch(req, env, { waitUntil: task => promises.push(task) });
    await Promise.all(promises);
    assert(response instanceof Response, method + ' ' + path + ' returned no response');
    return response;
  };
  const login = async () => {
    const response = await request('POST', 'session', { pin: PIN });
    await expectOK(response);
    const { token } = await response.json();
    assert.equal(typeof token, 'string');
    assert(token.length >= 24);
    return (method, path, body) => request(method, path, body, token);
  };
  return { request, login, env };
}

async function expectOK(response) {
  if (!response.ok) assert.fail('HTTP ' + response.status + ': ' + (await response.text()).slice(0, 200));
  return response;
}

async function photos(call) {
  const response = await expectOK(await call('GET', 'state'));
  const state = await response.json();
  assert(Array.isArray(state.photos));
  return state.photos;
}

function multipart(meta = details, full = FULL, thumb = THUMB) {
  const form = new FormData();
  for (const [key, value] of Object.entries({ width: 1, height: 1, ...meta })) form.set(key, String(value));
  form.set('full', new Blob([full], { type: 'image/webp' }), 'full.webp');
  form.set('thumb', new Blob([thumb], { type: 'image/webp' }), 'thumb.webp');
  return form;
}

async function checkPhoto(call, id, values) {
  const record = (await photos(call)).find(photo => photo.id === id);
  assert(record, 'photo should be present in state');
  for (const [key, value] of Object.entries(values)) assert.equal(record[key], value, 'photo.' + key);
  return record;
}

test('private state, media and edits all require authentication', async t => {
  const { request } = fixture(t);
  for (const [method, path] of [
    ['GET', 'state'], ['GET', 'media/' + ORIGINAL + '/thumb'], ['POST', 'photos'],
    ['PATCH', 'photos/' + ORIGINAL], ['DELETE', 'photos/' + ORIGINAL],
    ['POST', 'photos/' + ORIGINAL + '/restore'],
  ]) assert.equal((await request(method, path)).status, 401, method + ' ' + path);
  assert.equal((await request('GET', 'state', null, 'invalid-session')).status, 401);
});

test('a leading-zero PIN works and logout revokes the same session', async t => {
  const { request, login } = fixture(t);
  assert.equal((await request('POST', 'session', { pin: '923456' })).status, 401);
  const call = await login();
  assert.deepEqual(await photos(call), []);
  await expectOK(await call('DELETE', 'session'));
  assert.equal((await call('GET', 'state')).status, 401);
});

test('repeated wrong PINs trigger throttling after six attempts', async t => {
  const { request, login } = fixture(t);
  let now = Date.UTC(2026, 0, 1);
  t.mock.method(Date, 'now', () => now);
  for (let attempt = 1; attempt <= 6; attempt++) {
    const response = await request('POST', 'session', { pin: '987654' });
    assert.equal(response.status, 401);
  }
  assert.equal((await request('POST', 'session', { pin: '987654' })).status, 429);
  now += 10 * 60 * 1000;
  await login();
});

test('editing and restoring a pre-existing photo preserves its metadata', async t => {
  const { login } = fixture(t);
  const call = await login();
  const path = 'photos/' + ORIGINAL;
  await expectOK(await call('PATCH', path, details));
  await checkPhoto(call, ORIGINAL, { ...details, uploaded: 0 });
  const since = Date.now();
  await expectOK(await call('DELETE', path));
  const deleted = await checkPhoto(call, ORIGINAL, details);
  assert(deleted.deletedAt >= since && deleted.deletedAt <= Date.now());
  await expectOK(await call('POST', path + '/restore'));
  const restored = await checkPhoto(call, ORIGINAL, details);
  assert(!restored.deletedAt);
});

test('multipart upload preserves both WebP files and supports shared editing, trash and restore', async t => {
  const { login, request } = fixture(t);
  const call = await login();
  const response = await expectOK(await call('POST', 'photos', multipart()));
  const { id } = await response.json();
  assert(id);
  await checkPhoto(call, id, { ...details, width: 1, height: 1, uploaded: 1 });
  const second = await login();
  const path = 'photos/' + id;
  for (const [version, expected] of [['full', FULL], ['thumb', THUMB]]) {
    const media = 'media/' + id + '/' + version;
    assert.equal((await request('GET', media)).status, 401);
    const result = await expectOK(await second('GET', media));
    assert.match(result.headers.get('content-type'), /^image\/webp/);
    assert.deepEqual(Buffer.from(await result.arrayBuffer()), expected);
  }
  const updated = { caption: 'Café by the canal', category: 'Exploring', year: 2025 };
  await expectOK(await second('PATCH', path, updated));
  await checkPhoto(call, id, { ...updated, uploaded: 1 });
  await expectOK(await second('DELETE', path));
  assert((await checkPhoto(call, id, updated)).deletedAt > 0);
  assert.equal((await call('GET', 'media/' + id + '/full')).status, 404);
  const cached = await expectOK(await call('GET', 'media/' + id + '/thumb'));
  assert.deepEqual(Buffer.from(await cached.arrayBuffer()), THUMB);
  await expectOK(await call('POST', path + '/restore'));
  assert(!(await checkPhoto(second, id, updated)).deletedAt);
  const image = await expectOK(await second('GET', 'media/' + id + '/full'));
  assert.deepEqual(Buffer.from(await image.arrayBuffer()), FULL);
});

test('invalid uploads leave no persistent image data', async t => {
  const { login, env } = fixture(t);
  const call = await login();
  for (const [invalid, code] of [
    [multipart(details, Buffer.from('not a picture')), 415],
    [multipart(details, FULL, new Uint8Array(100001)), 413],
    [multipart({ ...details, year: 'unknown' }), 400],
    [multipart({ ...details, category: '   ' }), 400],
    [multipart({ ...details, width: 1921 }), 400],
  ]) assert.equal((await call('POST', 'photos', invalid)).status, code);
  assert.equal(env.PHOTOS.entries.size, 0);
  assert.deepEqual(await photos(call), []);
});

test('a missing PIN or foreign origin cannot open a session', async t => {
  const { request, env } = fixture(t);
  const foreign = await request('POST', 'session', { pin: PIN }, null, 'https://example.org');
  assert.equal(foreign.status, 403);
  const options = await request('OPTIONS', 'photos');
  assert.equal(options.status, 204);
  assert.equal(options.headers.get('access-control-allow-origin'), ORIGIN);
  assert.match(options.headers.get('access-control-allow-headers'), /Authorization/i);
  delete env.GALLERY_PIN;
  assert.equal((await request('POST', 'session', { pin: PIN })).status, 503);
});

test('sessions expire and changing the PIN invalidates existing tokens', async t => {
  const { login, env } = fixture(t);
  let now = Date.UTC(2026, 0, 1);
  t.mock.method(Date, 'now', () => now);
  const expired = await login();
  now += 8 * 60 * 60 * 1000 + 1;
  assert.equal((await expired('GET', 'state')).status, 401);
  const other = await login();
  const state = await expectOK(await other('GET', 'state'));
  assert.match(state.headers.get('cache-control'), /no-store/);
  env.GALLERY_PIN = '987654';
  assert.equal((await other('GET', 'state')).status, 401);
});

test('after 30 days uploads are purged while original deletions remain recorded', async t => {
  const { login, env } = fixture(t);
  let now = Date.UTC(2026, 0, 1);
  t.mock.method(Date, 'now', () => now);
  const call = await login();
  const uploaded = await expectOK(await call('POST', 'photos', multipart()));
  const { id } = await uploaded.json();
  for (const key of [id, ORIGINAL]) await expectOK(await call('DELETE', 'photos/' + key));
  assert.equal(env.PHOTOS.entries.size, 2);
  now += 30 * 24 * 60 * 60 * 1000 + 1;
  const next = await login();
  assert.equal((await next('GET', 'media/' + id + '/thumb')).status, 404);
  for (const key of [id, ORIGINAL]) {
    assert.equal((await next('POST', 'photos/' + key + '/restore')).status, 404);
  }
  const records = await photos(next);
  assert.equal(records.length, 1);
  assert.equal(records[0].id, ORIGINAL);
  assert(records[0].deletedAt);
  assert.equal(env.PHOTOS.entries.size, 0);
});

test('failed second upload removes the partial file and adds no catalogue entry', async t => {
  const { login, env } = fixture(t);
  const call = await login();
  const put = env.PHOTOS.put.bind(env.PHOTOS);
  env.PHOTOS.put = async (...args) => {
    if (env.PHOTOS.entries.size) throw new Error('Storage unavailable');
    await put(...args);
  };
  assert.equal((await call('POST', 'photos', multipart())).status, 503);
  assert.equal(env.PHOTOS.entries.size, 0);
  assert.deepEqual(await photos(call), []);
});

test('bulk dating migrates an existing database and preserves other changes', async t => {
  const {request,login,env}=fixture(t);
  env.DB.prepare('CREATE TABLE photos (id TEXT PRIMARY KEY, uploaded INTEGER DEFAULT 0, caption TEXT, category TEXT, year INTEGER, width INTEGER, height INTEGER, createdAt INTEGER, deletedAt INTEGER)').run();
  const call=await login();
  const {id}=await (await expectOK(await call('POST','photos',multipart({...details,month:5})))).json();
  await checkPhoto(call,id,{month:5});
  const batch={ids:[id,ORIGINAL],month:9,year:2025};
  assert.equal((await request('PATCH','dates',batch)).status,401);
  assert.equal((await call('PATCH','dates',{...batch,month:13})).status,400);
  assert.equal((await expectOK(await call('PATCH','dates',batch))).status,200);
  await checkPhoto(call,id,{...details,month:9,year:2025});
  await checkPhoto(call,ORIGINAL,{month:9,year:2025});
  await expectOK(await call('DELETE','photos/'+ORIGINAL));
  const updates=[{id,month:6,year:2026},{id:ORIGINAL,month:8,year:2026},{id:'a'.repeat(32),month:4,year:2026}];
  const saved=await (await expectOK(await call('PATCH','dates',{updates}))).json();
  assert.equal(saved.saved,1);
  await expectOK(await call('POST','photos/'+ORIGINAL+'/restore'));
  await checkPhoto(call,ORIGINAL,{month:9,year:2025});
  await checkPhoto(call,id,{month:6,year:2026});
  await expectOK(await call('PATCH','photos/'+id,{...details,month:11}));
  await checkPhoto(call,id,{month:11,year:2026});
});
