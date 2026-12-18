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
  const request = async (method, path, body, token, origin = ORIGIN, confirmed = true) => {
    const headers = new Headers({
      Origin: origin,
      'CF-Connecting-IP': '192.0.2.15',
      'X-Gallery': '1',
    });
    if (confirmed) headers.set('X-Confirm-Delete', 'permanent');
    if (token) headers.set('Authorization', 'Bearer ' + token);
    if (body != null && !(body instanceof FormData)) {
      headers.set('Content-Type', 'application/json');
      body = JSON.stringify(body);
      headers.set('Content-Length', String(Buffer.byteLength(body)));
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
    return (method, path, body, confirmed) => request(method, path, body, token, ORIGIN, confirmed);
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
    ['POST', 'notes'], ['PATCH', 'notes/' + ORIGINAL.repeat(2)], ['DELETE', 'notes/' + ORIGINAL.repeat(2)],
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

test('a deleted original stays excluded', async t => {
  const { login } = fixture(t);
  const call = await login();
  const path = 'photos/' + ORIGINAL;
  await expectOK(await call('PATCH', path, details));
  await checkPhoto(call, ORIGINAL, { ...details, uploaded: 0 });
  const since = Date.now();
  await expectOK(await call('DELETE', path));
  const deleted = await checkPhoto(call, ORIGINAL, details);
  assert(deleted.deletedAt >= since && deleted.deletedAt <= Date.now());
  assert.equal((await call('POST', path + '/restore')).status,404);
  assert.equal((await call('PATCH',path,details)).status,404);
});

test('multipart upload preserves both WebP files and supports shared edits and immediate deletion', async t => {
  const { login, request, env } = fixture(t);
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
  assert.equal((await photos(call)).length,0);
  assert.equal(env.PHOTOS.entries.size,0);
  for (const kind of ['full','thumb']) assert.equal((await call('GET','media/'+id+'/'+kind)).status,404);
  assert.equal((await call('POST',path+'/restore')).status,404);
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

test('single photo dates remain editable',async t=>{
  const {login}=fixture(t);
  const call=await login();
  await expectOK(await call('PATCH','photos/'+ORIGINAL,{...details,month:7}));
  await checkPhoto(call,ORIGINAL,{...details,month:7});
  assert.equal((await call('PATCH','dates',{})).status,404);
});

test('migrates old single-category data without overwriting it or assigning explicit tags', async t => {
  const { env, login } = fixture(t);
  env.DB.exec('CREATE TABLE photos (id TEXT PRIMARY KEY, uploaded INTEGER DEFAULT 0, caption TEXT, category TEXT, year INTEGER, width INTEGER, height INTEGER, createdAt INTEGER, deletedAt INTEGER)');
  env.DB.prepare('INSERT INTO photos(id,category,caption,year) VALUES(?,?,?,?)')
    .bind(ORIGINAL, 'At home with Nono', 'Dinner', 2026).run();
  const call = await login();
  await checkPhoto(call, ORIGINAL, { category: 'At home with Nono', categories: null, caption: 'Dinner', year: 2026, month: null });
  await expectOK(await call('PATCH','photos/' + ORIGINAL, { ...details, category: 'Me and Nono', month: 9 }));
  const after = await checkPhoto(call, ORIGINAL, { category: 'Together', month: 9 });
  assert.deepEqual(after.categories, ['Together']);
});

test('upload and edit retain ordered categories across sessions on both originals and uploads', async t => {
  const { login } = fixture(t);
  const first = await login();
  const second = await login();
  const categories = ['Exploring Paris', 'Together', 'Holidays'];
  const form = multipart({ ...details, category: categories[0], categories: JSON.stringify(categories) });
  const { id } = await (await expectOK(await first('POST', 'photos', form))).json();
  const stored = await checkPhoto(second, id, { category: categories[0] });
  assert.deepEqual(stored.categories, categories);
  for (const photoId of [id, ORIGINAL]) {
    const path = 'photos/' + photoId;
    await expectOK(await second('PATCH', path, { ...details, category: 'Outfits', categories: ['Nono’s Outfits', 'Me and Nono'] }));
    const pair = await checkPhoto(first, photoId, { category: 'Outfits' });
    assert.deepEqual(pair.categories, ['Outfits', 'Together']);
    await expectOK(await first('PATCH', path, { ...details, categories: [details.category] }));
    const single = await checkPhoto(second, photoId, details);
    assert.deepEqual(single.categories, [details.category]);
  }
});

test('enforces unique active categories, a valid primary and the three-category limit before storing data', async t => {
  const { login, env } = fixture(t);
  const call = await login();
  for (const categories of [
    null, 'single', [], [''], ['   '], [false], ['a'.repeat(61)],
    ['Outfits', 'Together', 'Exploring Paris', 'Holidays'], ['Together', 'me and nono'],
    ['Outfits', ' OUTFITS '], ['At home'], ['At home with Nono'], ['The day I fell in love'],
    ['Together', 'random'], ['Outfits', null]
  ]) {
    const item = { ...details, category: categories?.[0], categories };
    assert.equal((await call('PATCH', 'photos/' + ORIGINAL, item)).status, 400);
    const form = multipart({ ...item, categories: JSON.stringify(categories) });
    assert.equal((await call('POST', 'photos', form)).status, 400);
  }
  assert.equal((await call('PATCH', 'photos/' + ORIGINAL, { ...details, categories: ['Holidays'] })).status, 400);
  assert.equal((await call('POST', 'photos', multipart({ ...details, categories: 'invalid json' }))).status, 400);
  assert.equal(env.PHOTOS.entries.size, 0);
  assert.deepEqual(await photos(call), []);
});

const note = {text: 'A walk by the canal.\n\nA picnic by the river.', categories:['Love notes'], year:2026, month:8};
async function notes(call) {
  const state = await (await expectOK(await call('GET', 'state'))).json();
  assert(Array.isArray(state.notes));
  return state.notes;
}

test('notes persist across sessions, edit independently and require explicit permanent deletion', async t => {
  const {login, env} = fixture(t);
  const first = await login(), second = await login();
  assert.deepEqual(await notes(first), []);
  const response = await first('POST', 'notes', {...note, text:'  '+note.text+'  '});
  assert.equal(response.status, 201);
  const {id} = await response.json();
  assert.match(id,/^[a-f0-9]{32}$/);
  const path = 'notes/'+id;
  const [saved] = await notes(second);
  assert(saved.createdAt > 0);
  assert.deepEqual(saved, {...note,id,title:'',category:'Love notes',createdAt:saved.createdAt,deletedAt:null,photoIds:[]});
  const revised = {title:'A picnic',text:'This afternoon 🌿',categories:['Poems'],year:2025,month:4};
  await expectOK(await second('PATCH', path, {...revised,title:'  A picnic  ', createdAt:1}));
  assert.deepEqual(await notes(first), [{...saved,...revised,category:'Poems'}]);
  assert.equal((await first('DELETE', path, undefined, false)).status,409);
  assert.equal((await notes(first)).length,1);
  await expectOK(await second('DELETE', path));
  assert.deepEqual(await notes(first), []);
  assert.equal(env.DB.prepare('SELECT COUNT(*) AS n FROM notes').first('n'),0);
  assert.equal((await first('DELETE', path)).status,404);
  assert.equal((await first('PATCH', path, note)).status,404);
  assert.equal((await first('PATCH', 'notes/letter-02',note)).status,404);
  assert.deepEqual(await photos(first),[]);
  assert.equal(env.PHOTOS.entries.size,0);
});

test('notes require exactly one approved category on creation and edit, keeping both storage fields in sync', async t => {
  const {login,env}=fixture(t);
  const call=await login();
  const {id}=await (await expectOK(await call('POST','notes',note))).json();
  const path='notes/'+id;
  const before=await notes(call);
  for (const fields of [
    {categories:undefined}, {categories:null}, {categories:'Poems'}, {categories:[]},
    {categories:[null]}, {categories:['']}, {categories:['London']}, {categories:['Other']},
    {categories:['Love notes','Poems']}, {categories:['Poems','Poems']},
    {category:'Poems',categories:['Reminders']}, {category:'Reminders',categories:['Reminders','My admiration']},
    {category:'Free text',categories:undefined}
  ]) {
    for (const [method,endpoint] of [['POST','notes'],['PATCH',path]]) {
      const response=await call(method,endpoint,{...note,text:'Do not save this',...fields});
      assert.equal(response.status,400);
      assert.match((await response.json()).error,/one note category/);
    }
  }
  assert.deepEqual(await notes(call),before);
  for (const category of ['My admiration','Reminders','Poems','Love notes']) {
    const categories=[category];
    await expectOK(await call('PATCH',path,{...note,category,categories}));
    const row=env.DB.prepare('SELECT category,categories FROM notes WHERE id=?').bind(id).first();
    assert.equal(row.category,category);
    assert.equal(row.categories,JSON.stringify(categories));
    const created=await (await expectOK(await call('POST','notes',{...note,category,categories:undefined}))).json();
    const saved=(await notes(call)).find(n=>n.id===created.id);
    assert.equal(saved.category,category);
    assert.deepEqual(saved.categories,categories);
  }
});

test('older notes receive an empty photo list and retain their original content and dates', async t => {
  const {env,login}=fixture(t);
  const id=ORIGINAL.repeat(2);
  env.DB.exec('CREATE TABLE notes (id TEXT PRIMARY KEY, title TEXT, text TEXT, category TEXT, categories TEXT, year INTEGER, month INTEGER, createdAt INTEGER, deletedAt INTEGER)');
  env.DB.prepare('INSERT INTO notes(id,title,text,category,categories,year,month,createdAt) VALUES(?,?,?,?,?,?,?,?)')
    .bind(id,'A letter',note.text,note.categories[0],JSON.stringify(note.categories),2026,8,12345).run();
  const call=await login();
  assert.deepEqual(await notes(call),[{...note,id,title:'A letter',category:'Love notes',createdAt:12345,deletedAt:null,photoIds:[]}]);
  assert.equal(env.DB.prepare('SELECT photoIds FROM notes').first('photoIds'),'[]');
  await expectOK(await call('PATCH','notes/'+id,{...note,photoIds:[ORIGINAL]}));
  assert.deepEqual((await notes(call))[0].photoIds,[ORIGINAL]);
});

test('notes retain up to four ordered gallery references across sessions and never copy or delete media', async t => {
  const {login,env}=fixture(t);
  const first=await login(), second=await login();
  const {id:upload}=await (await expectOK(await first('POST','photos',multipart()))).json();
  const photoIds=[upload,ORIGINAL,'b'.repeat(16),'c'.repeat(16)];
  const before=await photos(first);
  const {id}=await (await expectOK(await first('POST','notes',{...note,photoIds}))).json();
  const path='notes/'+id;
  assert.equal(env.DB.prepare('SELECT photoIds FROM notes WHERE id=?').bind(id).first('photoIds'),JSON.stringify(photoIds));
  assert.deepEqual((await notes(second))[0].photoIds,photoIds);
  await expectOK(await second('PATCH',path,{...note,title:'Edited'}));
  assert.deepEqual((await notes(first))[0].photoIds,photoIds);
  const reordered=[ORIGINAL,upload];
  await expectOK(await first('PATCH',path,{...note,photoIds:reordered}));
  assert.deepEqual((await notes(second))[0].photoIds,reordered);
  await expectOK(await second('PATCH',path,{...note,photoIds:[]}));
  assert.deepEqual((await notes(first))[0].photoIds,[]);
  await expectOK(await first('PATCH',path,{...note,photoIds:[upload]}));
  await expectOK(await second('DELETE',path));
  assert.deepEqual(await photos(first),before);
  assert.equal(env.PHOTOS.entries.size,2);
});

test('invalid, repeated, or excessive photo links cannot create or overwrite notes', async t => {
  const call=await fixture(t).login();
  const {id}=await (await expectOK(await call('POST','notes',{...note,photoIds:[ORIGINAL]}))).json();
  const before=await notes(call);
  for (const photoIds of [
    null, ORIGINAL, {}, [false], [null], [1234567890123456], [[ORIGINAL]], [ORIGINAL.toUpperCase()],
    [''], ['a'.repeat(15)], ['a'.repeat(17)], ['a'.repeat(31)], ['a'.repeat(33)], ['g'.repeat(16)],
    ['https://gallery.example.test/image.jpg'], [ORIGINAL,ORIGINAL], ['0','1','2','3','4'].map(x=>x.repeat(16))
  ]) {
    for (const [method,path] of [['POST','notes'],['PATCH','notes/'+id]]) {
      const response=await call(method,path,{...note,text:'Must not be saved',photoIds});
      assert.equal(response.status,400);
      assert.match((await response.json()).error,/four different gallery photos/);
    }
  }
  assert.deepEqual(await notes(call),before);
});

test('notes validate text, title, date and full-size Unicode while keeping photo caption limits', async t => {
  const call = await fixture(t).login();
  for (const invalid of [
    {text:undefined},{text:'  \n\t '},{text:42},{text:'a'.repeat(12001)},
    {title:123},{title:'a'.repeat(101)},{year:202},{year:[2026]},{month:13},{month:-1},{month:4.5},{month:false},
    {categories:[]},{categories:['Together','me and nono']},{category:'Goofy Nono'},
    {categories:['one','two','three','four']},{categories:['random']}
  ]) assert.equal((await call('POST','notes',{...note,...invalid})).status,400);
  assert.equal((await call('POST','notes',{...note,text:'z'.repeat(66000)})).status,413);
  assert.equal((await call('PATCH','photos/'+ORIGINAL,{...details,caption:'x'.repeat(201)})).status,400);
  assert.deepEqual(await notes(call),[]);
  const text='🌷'.repeat(12000),title='É'.repeat(100);
  const {id} = await (await expectOK(await call('POST','notes',{...note,title,text}))).json();
  assert.equal((await call('PATCH','notes/'+id,{...note,text:''})).status,400);
  assert.equal((await notes(call))[0].text,text);
});

test('imported D1 letters can share IDs with photos without affecting captions, media or timestamps', async t => {
  const {login,env}=fixture(t);
  const call=await login();
  const {id}=await (await expectOK(await call('POST','photos',multipart()))).json();
  env.DB.prepare('INSERT INTO notes(id,title,text,category,categories,year,month,createdAt) VALUES(?,?,?,?,?,?,?,?)')
    .bind(id,'My letter',note.text,note.categories[0],JSON.stringify(note.categories),2026,8,12345).run();
  const before=await photos(call);
  assert.equal((await notes(call))[0].text,note.text);
  await expectOK(await call('PATCH','notes/'+id,{...note,text:'A revised letter.'}));
  assert.equal((await notes(call))[0].createdAt,12345);
  await expectOK(await call('DELETE','notes/'+id));
  assert.deepEqual(await notes(call),[]);
  assert.deepEqual(await photos(call),before);
  assert.equal(env.PHOTOS.entries.size,2);
});
