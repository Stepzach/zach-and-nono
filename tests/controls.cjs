// Exercise the real controller with a deterministic clock and small DOM test double.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.join(__dirname,'..');
class Element{
 constructor(){this.style={setProperty(){}};this.children=[];this.listeners={};this.attrs={};this.classList={add(){},remove(){}};this.open=false;}
 addEventListener(n,f){(this.listeners[n]??=[]).push(f)}
 emit(n,e={}){e.type=n;e.preventDefault??=()=>{};e.target??=this;for(const f of this.listeners[n]||[])f(e)}
 append(...els){this.children.push(...els)}setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]||null}removeAttribute(k){delete this.attrs[k]}
 set src(v){this.attrs.src=v}get src(){return this.attrs.src}setPointerCapture(){}set tabIndex(v){this._tabIndex=v;this.tabWrites=(this.tabWrites||0)+1}get tabIndex(){return this._tabIndex}closest(){return null}focus(){}querySelector(){return this.closeButton??=new Element()}
 showModal(){this.open=true}close(){this.open=false;this.emit('close')}
}
const source = fs.readFileSync(path.join(root, 'dist/app.js'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'dist/albums.json')));
const photoCount = albums => albums.reduce((sum, album) => sum + album.photos.length, 0);

async function openGallery(data) {
  const elements = new Map();
  function get(selector) {
    if (!elements.has(selector)) elements.set(selector, new Element());
    return elements.get(selector);
  }
  let clock = 100, queue = [];
  const win = new Element(), media = new Element(), coarse = new Element();
  media.matches = false;
  coarse.matches = false;
  const ctx = vm.createContext({
    document: {querySelector:get, createElement:()=>new Element(), createTextNode:t=>({textContent:t}), body:new Element()},
    window:win, innerWidth:390, innerHeight:844, matchMedia:query=>query.includes('reduced-motion') ? media : coarse,
    performance:{now:()=>clock}, requestAnimationFrame:fn=>{queue.push(fn);return queue.length},
    fetch:async()=>({ok:true, json:async()=>structuredClone(data)}), setTimeout:()=>1, clearTimeout(){}, console
  });
  const run = expression => vm.runInContext(expression, ctx);
  const advance = ms => { clock += ms; };
  function tick(ms = 16) {
    advance(ms);
    const frames = queue;
    queue = [];
    frames.forEach(frame => frame(clock));
  }
  vm.runInContext(source, ctx);
  await new Promise(resolve => setImmediate(resolve));
  tick();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(ctx.document.body.children.length, 0, 'Gallery displayed its error fallback');
  assert.equal(run('albums.length'), data.length);
  assert.equal(run('cards.length'), photoCount(data));
  return {get, run, advance, tick, win, media};
}

(async()=>{
const {get, run, advance, tick, win, media} = await openGallery(manifest);
assert(run('cards.every((a,i)=>cards.slice(i+1).every(b=>Math.abs(a.album.x+a.x-b.album.x-b.x)>(a.w+b.w)/2||Math.abs(a.album.y+a.y-b.album.y-b.y)>(a.h+b.h)/2+15))'));
const positions=run('JSON.stringify(cards.map(c=>[c.x,c.y,c.album.x,c.album.y]))');
assert(run('albums.every(a=>a.scale===1)'));
assert(run('albums.every(a=>!a.paragraphs||a.paragraphs.join(" ")===a.subtitle)'));
assert(run('cards.every(c=>albums.every(a=>a.blocks.every(b=>Math.abs(c.worldX-a.x-b.x)>(c.w+b.w)/2||Math.abs(c.worldY-a.y-b.y)>(c.h+b.h)/2+12)))'));
assert(run(`albums.every(a => {
  const photos = a.photos.filter(p => p.id !== a.leadPhotoId && !p.overviewPosition);
  return a.blocks.slice(1).every((block,i) => {
    const previous = a.blocks[i];
    const card = a.cards.find(c => c.photo === photos[i]);
    if (!card) return block.y - block.h/2 > previous.y + previous.h/2;
    if (!card.pinned) return false;
    if (a.compactText || a.leadPhotoId) {
      if (block.x !== previous.x || block.y - block.h/2 < previous.y + previous.h/2 + 27) return false;
      return a.compactText ? card.x === block.x && card.y - card.h/2 > block.y + block.h/2
        : card.y === block.y && Math.abs(card.x - block.x) > (card.w + block.w)/2;
    }
    return card.y - card.h/2 > previous.y + previous.h/2 && card.y + card.h/2 < block.y - block.h/2;
  });
})`), 'Story photos and paragraphs lost their interleaving');
assert(run('albums.filter(a=>a.leadPhotoId).every(a=>{const p=cards.find(c=>c.photo.id===a.leadPhotoId),b=a.blocks[0];return p.pinned&&p.x===b.x&&p.y+p.h/2+26<b.y-b.h/2;})'));
assert(run('initialZoom()<baseZoom()'),'Mobile opening is not zoomed out');

assert(run('cards.filter(c=>c.img.src).length') < photoCount(manifest));
const c=get('#canvas');
const before=run('camera.z');
c.emit('pointerdown',{button:0,pointerId:1,clientX:300,clientY:400});
advance(16);c.emit('pointermove',{pointerId:1,clientX:100,clientY:400});tick();
for(let i=0;i<20;i++)tick();assert.equal(run('camera.z'),before,'Zoom changes underneath an active drag');
assert(run('camera.x')>0);
// Finish a long drag just off a known cluster center, independent of its layout.
const finish=run('({x:100-(albums[3].x+80-camera.x)*camera.z,y:400-(albums[3].y-camera.y)*camera.z})');
advance(16);c.emit('pointermove',{pointerId:1,clientX:finish.x,clientY:finish.y});
advance(120);c.emit('pointerup',{pointerId:1});for(let i=0;i<250;i++)tick();
assert(Math.abs(run('camera.x-albums[3].x-80'))<.01,'Mobile pan snaps to the cluster');assert.equal(run('flight'),null);assert(Math.abs(run('camera.y-albums[3].y'))<.01);
assert.equal(run('camera.z'),before,'Mobile snap automatically zooms');assert(run('albums[3].scale')===1);
assert.equal(run('JSON.stringify(cards.map(c=>[c.x,c.y,c.album.x,c.album.y]))'),positions);
assert(run('cards.every(c=>Math.abs((c.worldX-camera.x)*camera.z)>=width/2+c.w*camera.z/2||Math.abs((c.worldY-camera.y)*camera.z)>=height/2+(c.h+30)*camera.z/2||c.el.style.visibility==="visible")'));
assert(run('cards.filter(c=>c.photo.overviewPosition).every(c=>c.pinned&&Math.abs(c.worldX-c.photo.overviewPosition.x)<.001&&Math.abs(c.worldY-c.photo.overviewPosition.y)<.001)'));
assert.equal(run('albums.reduce((n,a)=>n+a.blocks.length,0)'), manifest.reduce((n,a)=>n+(a.paragraphs?.length ?? 1),0));
assert(run('imageLoads<=3'));
const writes=run('cards.reduce((n,c)=>n+c.button.tabWrites,0)');
for(let i=0;i<100;i++){run('requestFrame()');tick();}
assert.equal(run('cards.reduce((n,c)=>n+c.button.tabWrites,0)'),writes,'Idle frames rewrite every photo tab index');
run('innerHeight=800');win.emit('resize');tick();
assert.equal(run('JSON.stringify(cards.map(c=>[c.x,c.y,c.album.x,c.album.y]))'),positions,'Mobile toolbar resize repacks the entire canvas');
run('innerHeight=844');win.emit('resize');tick();
assert(run('albums.every(a=>!a.el.style.opacity||Number(a.el.style.opacity)===1)'));
assert(!get('#letter').style.opacity);assert(!get('#letter').style.visibility);
// Short drags inside the selected cluster must not snap back.
const inside=run('camera.x');c.emit('pointerdown',{button:0,pointerId:2,clientX:200,clientY:400});advance(16);
c.emit('pointermove',{pointerId:2,clientX:180,clientY:400});advance(120);c.emit('pointerup',{pointerId:2});
for(let i=0;i<100;i++)tick();assert(run('camera.x')>inside+10);assert.equal(run('flight'),null);assert.equal(run('camera.z'),before,'Mobile free pan automatically zooms');
// The same world point follows the midpoint of a two-finger pan and pinch.
const finger = (type,id,x,y,other={}) => c.emit(type, {
  button:0, pointerType:'touch', pointerId:id, clientX:x, clientY:y, ...other
});
finger('pointerdown',3,100,300);
finger('pointerdown',4,200,300);
const anchor = run('({x:camera.x+(150-width/2)/camera.z,y:camera.y+(300-height/2)/camera.z})');
const pinch = run('camera.z');
advance(16);
finger('pointermove',4,250,320);
tick();
assert(run('camera.z') > pinch);
assert(Math.abs(run('camera.x+(175-width/2)/camera.z')-anchor.x) < .001);
assert(Math.abs(run('camera.y+(310-height/2)/camera.z')-anchor.y) < .001);
finger('pointerup',4,250,320);
const remaining = run('({...camera})');
advance(16);
finger('pointermove',3,125,300);
tick();
assert(Math.abs((remaining.x-run('camera.x'))*remaining.z-25)<.01, 'Camera jumps as one finger lifts');
assert.equal(run('camera.z'),remaining.z);
finger('pointercancel',3,125,300);
assert.equal(run('vx'),0);
assert.equal(run('vy'),0);

// A drag followed by a pause still must not activate the photo on release.
const photoButton = run('cards[0].button');
const dialog = get('#photo-dialog');
finger('pointerdown',9,200,300,{target:photoButton});
advance(20);
finger('pointermove',9,230,300);
advance(900);
finger('pointerup',9,230,300);
photoButton.emit('click',{detail:1});
assert.equal(dialog.open,false,'A slow drag or long hold opened a photo');
advance(500);
finger('pointerdown',10,180,300,{target:photoButton});
const beforeTap = run('({...camera})');
finger('pointermove',10,181,301);
tick();
assert.equal(run('JSON.stringify(camera)'),JSON.stringify(beforeTap),'Finger tremor moved the camera while tapping');
finger('pointerup',10,181,301);
photoButton.emit('click',{detail:1});
assert(dialog.open,'A fresh tap did not open a photo');
assert.equal(get('#full-photo').src,run('cards[0].photo.full'));
dialog.close();
photoButton.emit('click',{detail:0});
assert(dialog.open,'Keyboard activation did not open a photo');
dialog.close();
finger('pointerdown',11,180,300);
advance(16);
finger('pointermove',11,205,300);
finger('lostpointercapture',11,205,300);
assert.equal(run('pointers.size'),0);
assert.equal(run('vx'),0);
assert.equal(run('vy'),0);
run('goTo(200,300)');win.emit('blur');tick();assert.equal(run('camera.x'),200);assert.equal(run('camera.y'),300);
media.matches=true;run('goTo(0,0)');assert.equal(run('camera.x'),0);assert.equal(run('flight'),null);
// All gestures remain finite, and the opening can be restored from the keyboard.
win.emit('keydown',{key:'Home'});for(let i=0;i<30;i++)tick();assert.equal(run('manualZoom'),1);assert(Number.isFinite(run('camera.z')));
// Pan limits must expose the actual outer media, not just the album centers.
for(const [x,y,axis,edge,screenLimit] of [[1e6,0,'x','right',350],[-1e6,0,'x','left',40],[0,1e6,'y','bottom',804],[0,-1e6,'y','top',40]]) {
  run(`manualZoom=1;goTo(${x},${y},initialZoom())`);for(let i=0;i<60;i++)tick();
  const projected=run(`(sceneBounds.${edge}-camera.${axis})*camera.z+${axis==='x'?'width':'height'}/2`);
  assert(Math.abs(projected-screenLimit)<.1,`${edge} edge unreachable: ${projected}`);
}
// At the farthest zoom, the entire heart fits on a phone and remains still on pan.
run('goTo(0,0);zoomAt(.001)');tick();
assert(run('camera.z<.12'),'Phone overview cannot zoom out far enough');
for(const [edge,axis,size] of [['left','x','width'],['right','x','width'],['top','y','height'],['bottom','y','height']]) {
  const projected=run(`(sceneBounds.${edge}-camera.${axis})*camera.z+${size}/2`);
  assert(projected>=39.9&&projected<=run(size)-39.9,`${edge} does not fit in overview`);
}
assert(run('cards.every(c=>c.el.style.visibility==="visible")'),'Overview hides a photo');
const overviewZoom=run('camera.z');
run('beginGesture();camera.x+=200;maybeSnap();requestFrame()');tick();
assert.equal(run('camera.z'),overviewZoom);assert.equal(run('flight'),null);
const overviewCamera=run('JSON.stringify(camera)');
for(let i=0;i<10;i++){run('zoomAt(.8)');tick();}
assert.equal(run('JSON.stringify(camera)'),overviewCamera,'Zoom limit shifts on repeated pinches');
// All photos and authored text stay within the heart, including after more albums are added.
assert(run('cards.every(c=>fitsHeart({x:c.worldX,y:c.worldY,w:c.w,h:c.h}))'));
assert(run('albums.every(a=>a.shapes.every(s=>fitsHeart({...s,x:a.x+s.x,y:a.y+s.y})))'));
win.emit('keydown',{key:'Home'});tick();assert.equal(run('camera.x'),0);assert.equal(run('camera.y'),0);
// Desktop retains its gentle approach zoom; explicit mobile zoom remains manual.
run('innerWidth=1440;innerHeight=1000;coarsePointer.matches=false');win.emit('resize');tick();
run('manualZoom=1;goTo(0,0,initialZoom())');for(let i=0;i<60;i++)tick();
const desktopZoom=run('camera.z');run('goTo(albums[3].x,albums[3].y)');for(let i=0;i<60;i++)tick();
assert(run('camera.z')>desktopZoom);
run('manualZoom=1;camera.x=0;camera.y=0;beginGesture();camera.x=albums[3].x+80;camera.y=albums[3].y;maybeSnap()');for(let i=0;i<60;i++)tick();
assert(Math.abs(run('camera.x-albums[3].x'))<.01,'Desktop cluster snapping is lost');
const html=fs.readFileSync(path.join(root,'dist/index.html'),'utf8');assert(!html.includes('id="places"'));assert(!html.includes('class="controls"'));assert(!html.includes('little-star'));assert(!html.includes('a little world of us'));assert(!html.includes('class="invitation"'));assert(!html.includes('drag gently, in any direction'));assert(!html.includes('↖')&&!html.includes('↗'));
// A growing collection must place more than eight albums, with mixed photo sizes,
// without editing the layout or making every thumbnail load on first paint.
const extraAlbums = Array.from({length:10}, (_, i) => ({
  name:`Trip ${i+1}`, subtitle:'A new memory.',
  photos:Array.from({length:24}, (_, j) => ({
    id:`trip-${i}-${j}`, width:j%2 ? 400 : 600, height:j%2 ? 600 : 400,
    caption:'', size:['small','medium','large'][j%3], src:'thumb.webp', full:'full.webp'
  }))
}));
const sampleMessages = [0,3,7].map((index,page) => Object.assign(extraAlbums[0].photos[index], {
  kind:'message', alt:`Message ${page+1}`, full:`page-${page+1}.webp`
}));
const extended = await openGallery([...manifest,...extraAlbums]);
assert(extended.run('cards.every(c=>Number.isFinite(c.worldX)&&Number.isFinite(c.worldY)&&fitsHeart({x:c.worldX,y:c.worldY,w:c.w,h:c.h}))'), 'Expanded collection has out-of-bounds photos');
assert(extended.run('cards.every((a,i)=>cards.slice(i+1).every(b=>Math.abs(a.worldX-b.worldX)>(a.w+b.w)/2||Math.abs(a.worldY-b.worldY)>(a.h+b.h)/2+15))'), 'Expanded photos overlap');
assert(extended.run('cards.filter(c=>c.img.src).length < cards.length/2'), 'All images were fetched on first paint');
// Tap the middle message. Paging follows the album sequence even when cards are
// placed in a different order by size or ordinary photos appear between pages.
extended.run('cards.find(c=>c.photo.id==="trip-0-3").button').emit('click',{detail:0});
const full=extended.get('#full-photo'),prev=extended.get('#previous-message'),next=extended.get('#next-message');
assert.equal(full.alt,sampleMessages[1].alt);
next.emit('click');
assert.equal(full.src,sampleMessages[2].full);
assert.equal(next.getAttribute('aria-disabled'),'true');
next.emit('click');
assert.equal(full.src,sampleMessages[2].full);
extended.win.emit('keydown',{key:'ArrowLeft'});
assert.equal(full.src,sampleMessages[1].full);
prev.emit('click');
assert.equal(full.src,sampleMessages[0].full);
assert.equal(prev.getAttribute('aria-disabled'),'true');
extended.get('#photo-dialog').close();
extended.run('cards.find(c=>c.photo.id==="trip-0-1").button').emit('click',{detail:0});
extended.win.emit('keydown',{key:'ArrowRight'});
assert.equal(extended.get('#photo-dialog').getAttribute('data-kind'),'photo');
assert.equal(full.src,extraAlbums[0].photos[1].full);
// The published manifest is the source of truth as the collection grows.
for (const album of manifest) {
  for (const photo of album.photos) {
    for (const asset of [photo.src, photo.full]) {
      assert(fs.statSync(path.join(root,'dist',asset)).size > 0, `Missing image: ${asset}`);
    }
  }
}

console.log(`PASS: mobile and desktop controls, gallery layout, photo viewer and ${photoCount(manifest)} photo pairs. Stress gallery: ${extended.run('cards.length')} photos in ${extended.run('albums.length')} albums.`);
})().catch(error => { console.error(error); process.exitCode=1; });
