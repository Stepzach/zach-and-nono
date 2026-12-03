const canvas = document.querySelector('#canvas');
const world = document.querySelector('#world');
const letter = document.querySelector('#letter');
const photoDialog = document.querySelector('#photo-dialog');
const photoScroll = document.querySelector('#photo-scroll');
const previousMessage = document.querySelector('#previous-message');
const nextMessage = document.querySelector('#next-message');
const status = document.querySelector('#status');
const coarsePointer = matchMedia('(pointer: coarse)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const camera = { x: 0, y: 0, z: 1 };
const albums = [], cards = [], pointers = new Map(), imageQueue = [];
let imageLoads = 0, desiredZoom = 1;
let heartScale = 1;
let nearbyCards = [], viewCache = null;
const cardCells = new Map();
const cellSize = 400;
const dragThreshold = 6;
let moved = false;
let width = innerWidth, height = innerHeight, frame = 0, previousTime = 0;
let vx = 0, vy = 0, flight = null, wheelTimer, manualZoom = 1;
let suppressClickUntil = 0, lastPointerTime = 0;
let gestureStart = null, snapPending = false, lastFocus = null;
let messageReader = null;
let sceneBounds = {left:0,right:0,top:0,bottom:0};
const clamp = (v,a,b) => Math.min(b,Math.max(a,v));
const smooth = t => { t=clamp(t,0,1); return t*t*(3-2*t); };
const homeZoom = () => Math.min(1,(height-65)/670,(width-42)/440);
const baseZoom = () => homeZoom() * .70;
const mobileView = () => width<=600||coarsePointer.matches;
const initialZoom = () => baseZoom()*(mobileView()?.88:1);
const minimumZoom = () => Math.min(baseZoom(),(width-80)/(sceneBounds.right-sceneBounds.left),(height-80)/(sceneBounds.bottom-sceneBounds.top));
// A soft silhouette used only while placing content, never a clipping mask.
function insideHeart(x,y) {
  x/=heartScale;y/=heartScale;
  if(y < -800) return (Math.abs(x)-1150)**2+(y+800)**2 <= 1250**2;
  return y <= 2300 && Math.abs(x) <= 2400*(.5*Math.sqrt(Math.max(0,1-((y+800)/3100)**2))+.5*(2300-y)/3100);
}
function fitsHeart(box) {
  const left=box.x-box.w/2,right=box.x+box.w/2,top=box.y-box.h/2,bottom=box.y+box.h/2;
  return insideHeart(left,top)&&insideHeart(right,top)&&insideHeart(left,bottom)&&insideHeart(right,bottom)&&
    (left>=0||right<=0||insideHeart(0,top));
}
function requestFrame() { if(!frame) frame=requestAnimationFrame(render); }
function nearest(x=camera.x,y=camera.y) {
  let found=null;
  for(const album of albums)for(const block of album.blocks) {
    const bx=album.x+block.x,by=album.y+block.y,distance=Math.hypot(x-bx,y-by);
    if(!found||distance<found.distance)found={album,block,distance,x:bx,y:by};
  }
  return found;
}
function zoomFor(x,y) {
  let focus=0;
  for(const a of albums)for(const b of a.blocks) {
    const bx=a.x+b.x,by=a.y+b.y,home=Math.hypot(bx,by);
    focus=Math.max(focus,smooth((home-Math.hypot(x-bx,y-by))/Math.max(1,home-230)));
  }
  return clamp((baseZoom()+(homeZoom()*1.15-baseZoom())*focus)*manualZoom,minimumZoom(),1.8);
}
function pumpImages() {
  while(imageLoads<3&&imageQueue.length) {
    const card=imageQueue.pop();
    card.started=true;
    imageLoads++;
    card.img.src=card.photo.src;
    Promise.resolve(card.img.decode?.()).catch(()=>{}).finally(()=>{imageLoads--;pumpImages();});
  }
}

// Find intersecting buckets without walking every photo or placement in the gallery.
function visitCells(x,y,w,h,visit) {
  const right=Math.floor((x+w/2)/cellSize),bottom=Math.floor((y+h/2)/cellSize);
  for(let col=Math.floor((x-w/2)/cellSize);col<=right;col++) {
    for(let row=Math.floor((y-h/2)/cellSize);row<=bottom;row++) {
      if(visit(col+','+row))return true;
    }
  }
  return false;
}
function addToIndex(index,item,x,y,w,h) {
  visitCells(x,y,w,h,key=>{
    let bucket=index.get(key);
    if(!bucket){bucket=[];index.set(key,bucket);}
    bucket.push(item);
  });
}
function layout() {
  const slots=[[1100,1000],[-1250,-400],[1000,-1150],[1100,-150],[-850,-1050],[-1350,550],[-700,740],[0,950]];
  const photoArea=cards.reduce((sum,c)=>sum+(c.w*1.08+14)*(c.h*1.08+36),0);
  // The original eight-album heart comfortably holds about seven million square pixels of photos.
  heartScale=Math.sqrt(Math.max(1,photoArea/7000000,albums.length/slots.length));
  albums.forEach((a,i)=>{
    const angle=i*2.39996;
    const [x,y]=slots[i]||[Math.cos(angle)*1350,Math.sin(angle)*1100-200];
    a.x=x*heartScale;a.y=y*heartScale;a.scale=1;
  });
  // One continuous field: reserve only the words, then pack the photographs
  // across album boundaries. Every photograph keeps a stable world position.
  const letterScale=homeZoom()/baseZoom();
  const letterBox={x:0,y:0,w:(letter.offsetWidth||410)*letterScale+34,h:(letter.offsetHeight||557)*letterScale+34};
  for(const album of albums)for(const block of album.blocks) {
    block.w=block.el.offsetWidth||310;block.h=block.el.offsetHeight||244;
  }
  letter.style.transform=`translate(-50%,-50%) scale(${letterScale})`;
  const occupied=[],buckets=new Map();
  function occupy(box) {
    occupied.push(box);
    addToIndex(buckets,box,box.x,box.y,box.w,box.h);
  }
  function available(box) {
    return !visitCells(box.x,box.y,box.w,box.h,key=>buckets.get(key)?.some(b=>
      Math.abs(box.x-b.x)<(box.w+b.w)/2&&Math.abs(box.y-b.y)<(box.h+b.h)/2
    ))&&fitsHeart(box);
  }
  occupy(letterBox);
  // Keep the first-date story in a compact reading column, with its lead photo
  // above the title and the smaller photographs alternating alongside the words.
  cards.forEach(c=>{c.pinned=false;});
  const fixedPhotos=cards.filter(c=>c.photo.overviewPosition);
  for(const c of fixedPhotos) {
    c.pinned=true;
    occupy({...c.photo.overviewPosition,w:c.w*1.08+14,h:c.h*1.08+36});
  }
  for(const a of albums) {
    const own=a.photos.map(photo=>a.cardByPhoto.get(photo)).filter(c=>c&&!c.pinned),lead=own.find(c=>c.photo.id===a.leadPhotoId);
    const between=own.filter(c=>c!==lead);a.shapes=[];
    const reserve=photo=>a.shapes.push({x:photo.x,y:photo.y,w:photo.w*1.08+14,h:photo.h*1.08+36});
    a.blocks.forEach((block,i)=>{
      block.x=0;block.y=0;
      if(i>0) {
        const previous=a.blocks[i-1],photo=between[i-1];
        if(!photo) {
          block.y=previous.y+previous.h/2+28+block.h/2;
        } else if(a.compactText) {
          block.y=previous.y+previous.h/2+28+block.h/2;
          // Put the photograph in the continuation paragraph's previous spot.
          photo.x=0;photo.y=previous.y+previous.h/2+64+photo.h+26+block.h/2;
        } else if(a.leadPhotoId) {
          block.y=previous.y+previous.h/2+28+block.h/2;
          photo.x=(i%2?-1:1)*(block.w/2+40+photo.w/2);photo.y=block.y;
        } else {
          photo.x=0;photo.y=previous.y+previous.h/2+32+(photo.h+26)/2;
          block.y=photo.y+(photo.h+26)/2+32+block.h/2;
        }
        if(photo){photo.pinned=true;reserve(photo);}
      } else if(lead) {
        lead.pinned=true;lead.x=0;lead.y=-block.h/2-32-(lead.h+26)/2;reserve(lead);
      }
      a.shapes.push({x:block.x,y:block.y,w:block.w+24,h:block.h+24});
      block.el.style.left=block.x+'px';block.el.style.top=block.y+'px';
    });
  }
  const stories=[...albums].sort((a,b)=>b.shapes.reduce((n,s)=>n+s.h,0)-a.shapes.reduce((n,s)=>n+s.h,0));
  for(const a of stories) {
    function fitsStory(candidate) {
      return a.shapes.every(shape=>available({...shape,x:shape.x+candidate.x,y:shape.y+candidate.y}));
    }
    const anchor={x:a.x,y:a.y};let position=null;
    for(let radius=0;!position&&radius<1200;radius+=24) {
      const steps=Math.max(1,Math.ceil(2*Math.PI*radius/42));
      for(let step=0;step<steps;step++) {
        const angle=step/steps*Math.PI*2;
        const candidate={x:anchor.x+Math.cos(angle)*radius,y:anchor.y+Math.sin(angle)*radius};
        if(fitsStory(candidate)){position=candidate;break;}
      }
    }
    while(!position) {
      for(const candidate of latticeAround(a)) {
        if(fitsStory(candidate)){position=candidate;break;}
      }
      if(!position)heartScale*=1.2;
    }
    a.x=position.x;a.y=position.y;
    a.homeDistance=Math.hypot(a.x,a.y);a.el.style.transform=`translate(${a.x}px,${a.y}px)`;
    for(const shape of a.shapes)occupy({...shape,x:shape.x+a.x,y:shape.y+a.y});
  }
  for(const c of fixedPhotos){c.x=c.photo.overviewPosition.x-c.album.x;c.y=c.photo.overviewPosition.y-c.album.y;}
  const byAlbum=albums.map(a=>a.cards.filter(c=>!c.pinned));
  const ordered=[];
  for(let i=0;byAlbum.some(group=>group[i]);i++)byAlbum.forEach(group=>{if(group[i])ordered.push(group[i]);});
  ordered.sort((a,b)=>b.w*b.h-a.w*a.h);
  const distanceTo=(point,album)=>Math.min(...album.blocks.map(b=>Math.hypot(point.x-album.x-b.x,point.y-album.y-b.y)));
  // Once a neighbourhood fills, continue outwards on a lattice. Each album
  // and photo footprint keeps its own cursor so occupied cells are not rescanned.
  const cursors=new Map();
  function* latticeAround(album) {
    const step=128;
    const originX=Math.round(album.x/step),originY=Math.round(album.y/step);
    const ringLimit=Math.ceil(2400*heartScale/step)+Math.max(Math.abs(originX),Math.abs(originY))+1;
    const point=(x,y)=>({x:(originX+x)*step,y:(originY+y)*step});
    yield point(0,0);
    for(let ring=1;ring<=ringLimit;ring++) {
      for(let k=-ring;k<ring;k++) {
        yield point(k,-ring);yield point(ring,k);
        yield point(-k,ring);yield point(-ring,-k);
      }
    }
  }
  function placeFurtherOut(card,box) {
    const key=[card.album.index,Math.ceil(box.w/64),Math.ceil(box.h/64)].join(',');
    for(;;) {
      if(!cursors.has(key))cursors.set(key,latticeAround(card.album));
      const cursor=cursors.get(key);
      let item;
      while(!(item=cursor.next()).done) {
        const candidate={...item.value,...box};
        if(available(candidate))return candidate;
      }
      heartScale*=1.2;cursors.clear();
    }
  }
  for(const c of ordered) {
    const box={w:c.w*1.08+14,h:c.h*1.08+36};
    const block=c.album.blocks[c.index%c.album.blocks.length];
    const count=byAlbum[c.album.index].length;
    const preferred=c.index/Math.max(1,count)*Math.PI*2-Math.PI/2;
    let position=null;
    const localRadius=heartScale>1.05?430:1750;
    for(let radius=140;!position&&radius<localRadius;radius+=24) {
      const steps=Math.ceil(2*Math.PI*radius/42);
      for(let step=0;step<steps;step++) {
        const offset=(step%2?-1:1)*Math.ceil(step/2)/steps*Math.PI*2;
        const angle=preferred+offset;
        const candidate={x:c.album.x+block.x+Math.cos(angle)*radius,y:c.album.y+block.y+Math.sin(angle)*radius,...box};
        if(!available(candidate))continue;
        const ownDistance=distanceTo(candidate,c.album);
        if(albums.every(a=>a===c.album||distanceTo(candidate,a)+800>=ownDistance)) {position=candidate;break;}
      }
    }
    if(!position)position=placeFurtherOut(c,box);
    occupy(position);c.x=position.x-c.album.x;c.y=position.y-c.album.y;
  }
  cardCells.clear();viewCache=null;
  for(const c of cards) {
    c.el.style.left=`${c.x}px`;c.el.style.top=`${c.y}px`;
    c.worldX=c.album.x+c.x;c.worldY=c.album.y+c.y;
    addToIndex(cardCells,c,c.worldX,c.worldY,c.w*1.2,(c.h+40)*1.2);
  }
  // Include every photograph and caption, even the ones packed past their album.
  sceneBounds={
    left:Math.min(...occupied.map(b=>b.x-b.w/2)),right:Math.max(...occupied.map(b=>b.x+b.w/2)),
    top:Math.min(...occupied.map(b=>b.y-b.h/2)),bottom:Math.max(...occupied.map(b=>b.y+b.h/2))
  };
}
function stopMotion() { desiredZoom=camera.z;flight=null;vx=vy=0;snapPending=false;clearTimeout(wheelTimer);wheelTimer=null; }
function goTo(x,y,z=mobileView()?camera.z:zoomFor(x,y)) {
  stopMotion();
  desiredZoom=z;
  if(reducedMotion.matches) Object.assign(camera,{x,y,z:desiredZoom});
  else flight={from:{...camera},to:{x,y,z:desiredZoom},start:performance.now()};
  requestFrame();
}
function beginGesture() {
  const n=nearest(); gestureStart={x:camera.x,y:camera.y,inside:n&&n.distance<260};
}
function maybeSnap() {
  snapPending=false;
  if(!gestureStart) return;
  // Mobile stays entirely free; the zoomed-out desktop overview does too.
  if(mobileView()||manualZoom<.75){gestureStart=null;return;}
  const travel=Math.hypot(camera.x-gestureStart.x,camera.y-gestureStart.y),n=nearest();
  // Small movements inside a cluster stay exactly where the visitor leaves them.
  if(n&&travel>120&&(!gestureStart.inside||travel>480)&&n.distance<Math.min(510,n.album.homeDistance*.6)) {
    goTo(n.x,n.y);status.textContent=n.album.name;
  }
  if(!flight&&!gestureStart.inside&&!mobileView())desiredZoom=zoomFor(camera.x,camera.y);
  gestureStart=null;
}
function setCardVisibility(card,visible,focusable) {
  if(card.rendered!==visible) {
    card.el.style.visibility=visible?'visible':'hidden';card.rendered=visible;
  }
  const tabIndex=focusable?0:-1;
  if(card.tabIndex!==tabIndex){card.button.tabIndex=tabIndex;card.tabIndex=tabIndex;}
}
function updateViewport() {
  // Keep enough thumbnails around the viewport for a fast flick. Rebuild this
  // set only after appreciable movement; a normal pan touches just nearby cards.
  if(!viewCache||viewCache.w!==width||viewCache.h!==height||
      Math.abs(camera.x-viewCache.x)*camera.z>80||Math.abs(camera.y-viewCache.y)*camera.z>80||
      Math.abs(Math.log(camera.z/viewCache.z))>.10) {
    const margin=Math.max(width,height)*.65+120;
    const w=(width+2*margin)/camera.z,h=(height+2*margin)/camera.z;
    const next=new Set();
    visitCells(camera.x,camera.y,w,h,key=>{
      for(const card of cardCells.get(key)||[])next.add(card);
    });
    for(const card of nearbyCards)if(!next.has(card))setCardVisibility(card,false,false);
    nearbyCards=[...next];
    imageQueue.length=0;
    for(const card of nearbyCards)if(!card.started)imageQueue.push(card);
    const distance=c=>(c.worldX-camera.x)**2+(c.worldY-camera.y)**2;
    imageQueue.sort((a,b)=>distance(b)-distance(a));
    viewCache={...camera,w:width,h:height};
    pumpImages();
  }
  for(const c of nearbyCards) {
    const sx=Math.abs((c.worldX-camera.x)*camera.z),sy=Math.abs((c.worldY-camera.y)*camera.z);
    const visible=sx<width/2+c.w*camera.z*.6+100&&sy<height/2+(c.h+40)*camera.z*.6+100;
    setCardVisibility(c,visible,sx<width/2&&sy<height/2);
  }
}
function render(time) {
  frame=0;const dt=Math.min(40,time-(previousTime||time-16));previousTime=time;
  if(flight) {
    const t=clamp((time-flight.start)/800,0,1),ease=1-Math.pow(1-t,3);
    camera.x=flight.from.x+(flight.to.x-flight.from.x)*ease;
    camera.y=flight.from.y+(flight.to.y-flight.from.y)*ease;
    camera.z=flight.from.z+(flight.to.z-flight.from.z)*ease;
    if(t===1)flight=null;
  } else if(!pointers.size&&Math.abs(vx)+Math.abs(vy)>.015) {
    const decay=Math.exp(-dt/135),travel=135*(1-decay);
    camera.x-=vx*travel/camera.z;camera.y-=vy*travel/camera.z;
    vx*=decay;vy*=decay;
  } else if(snapPending&&!pointers.size) { vx=vy=0;maybeSnap(); }
  // Do not change scale underneath a moving finger or active scroll gesture.
  const zoomActive=!flight&&!pointers.size&&!wheelTimer&&Math.abs(vx)+Math.abs(vy)<=.015;
  if(zoomActive) {
    camera.z=reducedMotion.matches?desiredZoom:camera.z+(desiredZoom-camera.z)*(1-Math.exp(-dt/150));
    if(Math.abs(camera.z-desiredZoom)<.001)camera.z=desiredZoom;
  }
  const halfWidth=width/(2*camera.z),halfHeight=height/(2*camera.z),edgeMargin=40/camera.z;
  const constrain=(value,min,max,half)=>max-min<=2*(half-edgeMargin)?(min+max)/2:clamp(value,min+half-edgeMargin,max-half+edgeMargin);
  const x=constrain(camera.x,sceneBounds.left,sceneBounds.right,halfWidth);
  const y=constrain(camera.y,sceneBounds.top,sceneBounds.bottom,halfHeight);
  if(x!==camera.x)vx=0;
  if(y!==camera.y)vy=0;
  camera.x=x;camera.y=y;
  world.style.transform=`translate3d(${width/2-x*camera.z}px,${height/2-y*camera.z}px,0) scale(${camera.z})`;
  updateViewport();
  if(flight||snapPending||(!pointers.size&&Math.abs(vx)+Math.abs(vy)>.015)||(zoomActive&&camera.z!==desiredZoom))requestFrame();
}
function zoomAt(factor,sx=width/2,sy=height/2) {
  stopMotion();const old=camera.z;
  const next=clamp(old*factor,minimumZoom(),1.8);
  manualZoom=clamp(manualZoom*next/old,.05,2.2);
  camera.x+=(sx-width/2)*(1/old-1/next);camera.y+=(sy-height/2)*(1/old-1/next);
  camera.z=next;desiredZoom=next;requestFrame();
}
function showViewerImage(photo,album) {
  const img=document.querySelector('#full-photo');
  img.src=photo.full;img.alt=photo.alt||photo.caption||album.name;
  document.querySelector('#full-caption').textContent=[photo.caption,album.name].filter(Boolean).join(' · ');
  photoScroll.scrollTop=0;
}
function showMessage(index) {
  const reader=messageReader;
  if(!reader||!reader.photos[index])return;
  reader.index=index;
  previousMessage.setAttribute('aria-disabled',String(index===0));
  nextMessage.setAttribute('aria-disabled',String(index===reader.photos.length-1));
  showViewerImage(reader.photos[index],reader.album);
}
function openPhoto(photo,album,trigger) {
  stopMotion();lastFocus=trigger;
  const isMessage=photo.kind==='message';
  photoDialog.setAttribute('data-kind',isMessage?'message':'photo');
  photoScroll.tabIndex=isMessage?0:-1;
  if(isMessage) {
    messageReader={album,photos:album.photos.filter(item=>item.kind==='message')};
    showMessage(messageReader.photos.indexOf(photo));
  } else showViewerImage(photo,album);
  photoDialog.showModal();
  photoScroll.scrollTop=0;
}
function makePhoto(photo,album,x,y,w,index) {
  const h=w*clamp(photo.height/photo.width,.65,1.55),el=document.createElement('figure');
  el.className='photo';el.style.cssText=`left:${x}px;top:${y}px;width:${w}px`;
  if(photo.kind==='message')el.classList.add('message');
  const button=document.createElement('button');button.className='photo-button';button.style.height=`${h}px`;
  button.style.setProperty('--rotation',`${((index*7)%9-4)*.65}deg`);
  button.setAttribute('aria-label',`Open ${photo.caption||photo.alt||'photo'} in ${album.name}`);
  const img=document.createElement('img');img.alt=photo.alt||photo.caption||album.name;img.draggable=false;img.decoding='async';img.width=photo.width;img.height=photo.height;
  button.append(img);const caption=document.createElement('figcaption');caption.textContent=photo.caption;
  el.append(button,caption);album.el.append(el);
  button.addEventListener('click',e=>{
    if(e.detail!==0&&performance.now()<suppressClickUntil)return;
    openPhoto(photo,album,button);
  });
  el.style.visibility='hidden';button.tabIndex=-1;
  const card={el,button,img,photo,album,x,y,w,h,index,rendered:false,tabIndex:-1};
  album.cardByPhoto.set(photo,card);album.cards.push(card);cards.push(card);
}
async function init() {
  camera.z=desiredZoom=initialZoom();
  world.style.transform=`translate3d(${width/2}px,${height/2}px,0) scale(${camera.z})`;
  letter.style.transform=`translate(-50%,-50%) scale(${homeZoom()/baseZoom()})`;
  const fontReady=document.fonts?.load('400 27px Newsreader').catch(()=>{});
  const response=await fetch('albums.json',{cache:'no-cache'});if(!response.ok)throw Error('The album list could not be loaded.');
  const data=await response.json();
  data.forEach((album,i)=>{
    album.cards=[];album.cardByPhoto=new Map();album.index=i;album.el=document.createElement('section');album.el.className='cluster-group';album.el.setAttribute('aria-label',album.name);album.scale=1;
    albums.push(album);world.append(album.el);
    album.blocks=[];
    (album.paragraphs?.length?album.paragraphs:[album.subtitle||'']).forEach((text,index)=>{
      const label=document.createElement('div');label.className='cluster-label';
      if(album.paragraphs)label.classList.add('story-block');
      if(index===0){const title=document.createElement('h2');title.textContent=album.name;label.append(title);album.label=label;}
      const paragraph=document.createElement('p');paragraph.textContent=text;label.append(paragraph);album.el.append(label);
      album.blocks.push({el:label,x:0,y:0});
    });
    const groups=['large','medium','small'].map(size=>album.photos.filter(p=>p.size===size)),ordered=[];
    for(let j=0;groups.some(g=>j<g.length);j++)for(const g of groups)if(g[j])ordered.push(g[j]);
    ordered.forEach((photo,j)=>makePhoto(photo,album,0,0,{large:290,medium:220,small:155}[photo.size]*(photo.displayScale||1),j));
  });
  await fontReady;
  layout();camera.z=initialZoom();desiredZoom=camera.z;requestFrame();
}
let pinch=null;
function pinchGeometry() {
  const [a,b]=pointers.values();
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(a.x-b.x,a.y-b.y)};
}
function startPinch() {
  const center=pinchGeometry();
  pinch={...center,z:camera.z,manual:manualZoom,
    worldX:camera.x+(center.x-width/2)/camera.z,
    worldY:camera.y+(center.y-height/2)/camera.z};
}
canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||pointers.size>=2)return;
  stopMotion();
  if(!pointers.size){beginGesture();moved=false;suppressClickUntil=0;}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY});
  (e.target.closest('button')||canvas).setPointerCapture(e.pointerId);
  if(pointers.size===2){moved=true;gestureStart=null;startPinch();}
  lastPointerTime=performance.now();canvas.classList.add('dragging');
});
canvas.addEventListener('pointermove',e=>{
  const pointer=pointers.get(e.pointerId);
  if(!pointer)return;
  const now=performance.now();
  const previousX=pointer.x,previousY=pointer.y;
  pointer.x=e.clientX;pointer.y=e.clientY;
  if(pointers.size===2) {
    const center=pinchGeometry();
    if(pinch.distance<2){startPinch();return;}
    const z=clamp(pinch.z*center.distance/pinch.distance,minimumZoom(),1.8);
    camera.x=pinch.worldX-(center.x-width/2)/z;
    camera.y=pinch.worldY-(center.y-height/2)/z;
    camera.z=desiredZoom=z;
    manualZoom=clamp(pinch.manual*z/pinch.z,.05,2.2);
  } else {
    // Keep a tap steady through small finger tremors. Once the gesture is a
    // drag, follow the finger exactly and filter only the release velocity.
    if(!moved&&Math.hypot(pointer.x-pointer.startX,pointer.y-pointer.startY)<dragThreshold)return;
    const dx=pointer.x-(moved?previousX:pointer.startX);
    const dy=pointer.y-(moved?previousY:pointer.startY);
    const elapsed=Math.max(1,now-lastPointerTime);
    const weight=1-Math.exp(-elapsed/32);
    vx+=(clamp(dx/elapsed,-2.2,2.2)-vx)*weight;
    vy+=(clamp(dy/elapsed,-2.2,2.2)-vy)*weight;
    camera.x-=dx/camera.z;camera.y-=dy/camera.z;
    moved=true;
  }
  suppressClickUntil=now+350;lastPointerTime=now;requestFrame();
});
function release(e) {
  if(!pointers.delete(e.pointerId))return;
  const now=performance.now(),canceled=e.type!=='pointerup';
  if(moved)suppressClickUntil=now+350;
  if(pinch||canceled||reducedMotion.matches||now-lastPointerTime>90)vx=vy=0;
  // Starting the remaining finger's drag here discards the pinch's velocity.
  pinch=null;lastPointerTime=now;
  if(canceled)gestureStart=null;
  if(!pointers.size) {
    canvas.classList.remove('dragging');
    snapPending=!canceled&&moved;
    requestFrame();
  }
}
canvas.addEventListener('pointerup',release);canvas.addEventListener('pointercancel',release);
canvas.addEventListener('lostpointercapture',release);
canvas.addEventListener('wheel',e=>{
  e.preventDefault();if(pointers.size)return;const continuing=!!wheelTimer;stopMotion();if(!continuing)beginGesture();
  const unit=e.deltaMode===1?16:e.deltaMode===2?height:1;
  if(e.ctrlKey||e.metaKey){zoomAt(Math.exp(-e.deltaY*.006),e.clientX,e.clientY);gestureStart=null;}
  else{camera.x+=(e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX)*unit/camera.z;camera.y+=(e.shiftKey?0:e.deltaY)*unit/camera.z;}
  wheelTimer=setTimeout(()=>{wheelTimer=null;snapPending=true;requestFrame();},180);requestFrame();
},{passive:false});
window.addEventListener('keydown',e=>{
  if(photoDialog.open) {
    if(messageReader&&(e.key==='ArrowLeft'||e.key==='ArrowRight')) {
      e.preventDefault();
      showMessage(messageReader.index+(e.key==='ArrowLeft'?-1:1));
    }
    return;
  }
  if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault();stopMotion();camera.x+=(e.key==='ArrowRight'?60:e.key==='ArrowLeft'?-60:0)/camera.z;camera.y+=(e.key==='ArrowDown'?60:e.key==='ArrowUp'?-60:0)/camera.z;requestFrame();
  }else if(e.key==='Home'){e.preventDefault();manualZoom=1;goTo(0,0,initialZoom());status.textContent='Back to the opening message.';}
  else if(e.key==='+'||e.key==='=')zoomAt(1.2);else if(e.key==='-')zoomAt(1/1.2);
});
previousMessage.addEventListener('click',()=>{if(messageReader)showMessage(messageReader.index-1);});
nextMessage.addEventListener('click',()=>{if(messageReader)showMessage(messageReader.index+1);});
photoDialog.querySelector('[data-close]').addEventListener('click',()=>photoDialog.close());
photoDialog.addEventListener('click',e=>{if(e.target===photoDialog){const r=photoDialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)photoDialog.close();}});
photoDialog.addEventListener('close',()=>{messageReader=null;lastFocus?.focus({preventScroll:true});document.querySelector('#full-photo').removeAttribute('src');});
window.addEventListener('resize',()=>{
  const crossedLayoutBreakpoint=(width<=600)!==(innerWidth<=600);
  width=innerWidth;height=innerHeight;
  if(crossedLayoutBreakpoint&&albums.length)layout();
  if(pinch)startPinch();
  requestFrame();
});
window.addEventListener('blur',()=>{pointers.clear();pinch=null;gestureStart=null;if(flight)Object.assign(camera,flight.to);stopMotion();canvas.classList.remove('dragging');requestFrame();});
reducedMotion.addEventListener('change',()=>{stopMotion();requestFrame();});
init().catch(error=>{console.error(error);status.textContent=error.message;const note=document.createElement('p');note.className='fallback';note.textContent='The memories could not load. Please refresh, or start the site using the included local server.';document.body.append(note);});
