import { categoryNames, albumCovers } from './categories.js?v=23';
import { originalPosition } from './months.js?v=6';
import { enter } from './gate.js?v=24';
import { monthNames, dateText, login, lock, readArchive, setImage, releaseMedia } from './api.js?v=23';
import { showManager } from './manage.js?v=29';
import { viewMotion } from './motion.js?v=29';

// Only keyboard navigation needs a focus ring. A tap can also move focus in a dialog.
document.addEventListener('pointerdown',event=>{
  document.documentElement.toggleAttribute('data-touch',event.pointerType!=='mouse');
},true);
document.addEventListener('keydown',event=>{
  if(event.key==='Tab' || event.key.startsWith('Arrow'))document.documentElement.removeAttribute('data-touch');
},true);
const template = document.getElementById('gallery');
let controller;
const notesRoute = () => /^#notes(?:\/|$)/.test(location.hash);
function mount(data, query = '', outgoing = null) {
  const notes = notesRoute();
  const archive = notes ? data.notes : data.photos;
  const route = key => notes ? (key ? 'notes/'+key : 'notes') : key;
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;
  document.body.classList.remove('reading','viewing');
  document.body.classList.toggle('notes-view',notes);
  document.body.replaceChildren(template.content.cloneNode(true));
  const descriptions = {
  "95b27c1ff6c055fa": "A smiling cyclist in white rides along a tree-lined street.",
  "c6f722b57e6a7da8": "A cyclist tilts her head above a bright green basket.",
  "c6bb86e334006dad": "A woman looks towards a bandstand beneath pink sunset clouds.",
  "5db9d9ec1b30a1b1": "A woman in a navy jumper walks past black railings with coffee.",
  "5c79383fbe83433c": "A woman in a tan jacket poses on a moonlit street.",
  "ed7fdcb9816e05eb": "A traveller sits beside a red suitcase beneath the Baker Street roundel.",
  "603565dab4ea88ac": "Nono stands between two Christmas trees at the entrance to the Farm Shop.",
  "2671ed749dde0ebe": "Nono leans over a red pool table to take a shot in a pub.",
  "884f986394281771": "A woman photographs two ice creams at a pavement café.",
  "3620830d979ca649": "Two pink drinks and a terrace overlooking palm trees and water.",
  "a76c256de07825e2": "Sushi rolls and small dishes on a dark wooden table.",
  "ef60cf8fba98f72f": "A scoop held above bowls of brightly coloured dessert toppings.",
  "bbf2c5c3569149ee": "Tortillas, chopped tomatoes, lettuce and other fillings surround a bowl of guacamole.",
  "9d86d907c1c4466e": "A salad and a plate of chips on a mint-green table.",
  "1ada14d800841e0f": "A long rectangular pizza on a wooden serving board.",
  "0bc346432b17a94b": "A woman makes a peace sign over breakfast and orange juice.",
  "cf8b5bca83448b0a": "Two wine glasses above a pair of knees touching under the table.",
  "d8e36aa2ce359a2e": "A diner holds two wooden spoons over a pudding.",
  "d5c652575f8ab37f": "Two plates of eggs on toast sit on fringed red placemats.",
  "f9ec075a39b9dfcd": "Wooden spoons stick out of two paper cups of ice cream.",
  "97e1ae248945e39a": "A bowl of pasta topped with whole prawns and parsley.",
  "66506a1bb08f8462": "Spaghetti with grated cheese and browned pieces of meat.",
  "5a4e4a7324b2d0a2": "A hand holds a pink patterned cup of ice cream.",
  "e1e6c959d3fea3be": "Eggs on avocado toast with bacon, cucumber and browned cheese.",
  "282c6a2835d81fd2": "A metal scoop hovers above a cup at a toppings counter.",
  "b1ae411b9d66bdd9": "Plates of food and a loaf of bread around a lit candle.",
  "4994e0c7da5ccbc5": "Nono sits behind a plate of round bites in a dark sauce.",
  "30654ccafc6cd367": "A cup of soft serve topped with berries and cookie dough.",
  "0c9cb58c8b522944": "An overhead view of bagels, berries, juice and spreads laid out for breakfast.",
  "907dd87ae570b476": "Nono photographs the roast and sides on the restaurant table.",
  "c10699619c68db77": "A smiling woman in a glossy red raincoat beside a matching car.",
  "b715c40c7b77d3ad": "A woman with round glasses sticks out her tongue above yellow flowers.",
  "b67929c3f3c64f39": "A woman in a white beanie stretches both arms across a landing.",
  "016a97eef993dfd8": "A woman in cream laughs as she reclines on striped cushions.",
  "9af1a94e090b098f": "A close-up of two people hugging and pulling faces beneath blue skies.",
  "5bd7606b014df508": "A woman grins from behind a wardrobe door with one arm raised.",
  "117bd58f2a5fe57b": "Three small white hearts dot a woman's nose and cheek.",
  "0dad98b90ae9dca6": "A blurred close-up of a woman in glasses with her mouth open.",
  "43690cbb8f2a3a2c": "A woman wearing a pink starfish hat hugs a stuffed animal.",
  "d555a20f624c2337": "A woman extends both arms beside a red Volkswagen on wet tarmac.",
  "8bfe8fd74de08893": "A person stretches out on a grey sofa beside an acoustic guitar.",
  "125649a96ce03ae6": "Nono holds her open hand toward the camera from across the table.",
  "16b87329242b3147": "Nono raises both middle fingers under autumn trees, wearing oversized sunglasses.",
  "df8c1f33c584e03b": "Two people embrace with the illuminated Eiffel Tower behind them.",
  "f96c0e5650530193": "A nighttime street mirror selfie with an arm draped over one shoulder.",
  "d148c7febef3283c": "Two people in sunglasses pose together in a narrow whitewashed lane.",
  "b39b6d8241e4458d": "Two people laugh on a sofa behind a Codenames box.",
  "b860aa255d6dcd24": "Two people stand arm in arm opposite brightly lit shops at night.",
  "63c914fbe88c6dcf": "A blurred selfie of two people wearing contrasting knitted hats.",
  "2dc01f9967edfbab": "Two people wear sheet masks in bed beside a fluffy toy.",
  "db303b41cd6df536": "A man sticks out his tongue while a woman hides behind her sleeve.",
  "cb31f85354c101b7": "A man in a black beanie holds up his phone's lock screen.",
  "15959fab536b46a8": "A gallery visitor faces a framed painting of two seated figures.",
  "a8e32ba3d8c0de7a": "A man rests with closed eyes and blue patches beneath them.",
  "1d99d66a3718a677": "A low-angle selfie with a pink starfish hat and a peace sign.",
  "5ec5fb1aea69423d": "Two people make faces in a mirror, one wearing a cream cardigan.",
  "4407ba46d026a6f5": "Two people sit close together under white bedding, one laughing.",
  "6495959b450d585c": "Brown loafers and grey trainers side by side on speckled paving.",
  "7c568ca81d6867a0": "Two hooded figures pose for a tilted selfie under warm lights.",
  "e90f4d2736e9a251": "Zach and Nono lean together for a full-length mirror selfie.",
  "01dfc2c374470f75": "Zach and Nono take a close-up selfie in the autumn sunshine.",
  "b674161183eed639": "A woman in glasses smiles from a striped seat on a train.",
  "7157ddab14bf736c": "A woman in a yellow dress photographs the sea from a clifftop path.",
  "4950bb36c30ce7e1": "A woman in a beige jacket smiles at her phone in a park.",
  "3a70961d66971fd8": "A smiling woman carries a bouquet of orange and yellow flowers.",
  "c2295678e4494e0f": "A woman in a backless yellow dress holds a glass by wooden railings.",
  "29639eeb6ff13391": "A woman in a checked skirt sits on a red bench, arms folded.",
  "3dfb3b369d1e55e9": "A woman holds a red and blue game controller beside her face.",
  "45919add553bbfb0": "A woman in a beige coat carries a plant in a canvas bag.",
  "80373339fbccf9d3": "Nono smiles across the candlelit dinner table.",
  "3769dd73fdf1fc3c": "Nono holds up her phone in the warm light of the restaurant.",
  "af89c74f7824cc63": "Nono in profile beside a lit Christmas tree.",
  "0c9c31b0edcc5896": "A woman in a floral dress sits outside a yellow and white shop.",
  "2d93e21fa7b12383": "A woman dressed in white stands on steps between whitewashed buildings.",
  "4ca9069a9671bb2d": "A woman wears a cropped brown jacket with the price tag attached.",
  "5dfd032777135690": "A large teddy bear motif covers the back of a grey knit cardigan.",
  "e5e6e91274aceba2": "A woman in an olive jacket and patterned scarf checks her phone outdoors.",
  "550f1e199beacd0f": "A man in a beige T-shirt holds a brown handbag on the pavement.",
  "6a7c2f4868b1770c": "A woman in a navy jacket looks down at her rolled-up jeans.",
  "87209687f6b33cc2": "A woman in a checked blazer and dark trousers amid passing pedestrians.",
  "72ba972c0e3c7d0f": "A hand with red nails and bracelets rests on a denim-clad knee.",
  "fb89b516bbe78ad9": "A hand wearing a ring over a glass jewellery counter.",
  "3d23aed272a1b1a8": "Nono holds out her hand above a jewellery tray, a fireplace in the background.",
  "a79fdb4b7951f246": "Nono holds a hand with a dark-stone ring against her green coat.",
  "bc29c63302963605": "A smiling woman in a yellow jumper and cap walks past climbing ivy.",
  "047c1372a62e1dfb": "A woman in yellow sits between empty metal chairs in a sunny park.",
  "c428b9f859b0bafa": "A woman in a yellow jumper raises one arm beneath ivy-covered balconies.",
  "5c938fcb13332646": "Two people arrange colourful balloon letters on the floor.",
  "5f12cb2a7a9acfcd": "A colourful painting of boats and palm trees held up against the wall."
};
  const initial = Object.keys(descriptions);
  const originalIndex = a => categoryNames.indexOf(a.name);
  const photoById=new Map();
  for (const a of data.photos) {
    for (const photo of a.photos) {
      photo.year = Number(photo.year || a.year || 2026);
      photo.caption = photo.caption?.trim() || '';
      photo.alt ||= descriptions[photo.id] || a.name;
      if(!photo.deletedAt)photoById.set(photo.id,photo);
    }
  }
  const notesByPhoto=new Map();
  if(!notes)for(const group of data.notes)for(const letter of group.photos){
    for(const id of letter.photoIds || []){
      if(!photoById.has(id))continue;
      if(!notesByPhoto.has(id))notesByPhoto.set(id,[]);
      notesByPhoto.get(id).push(letter);
    }
  }
  for(const linked of notesByPhoto.values())linked.sort((a,b)=>b.year-a.year || b.month-a.month || b.createdAt-a.createdAt);
  const el = id => document.getElementById(id);
  const all = q => Array.from(document.querySelectorAll(q));
  const make = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text != null) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  const compact = matchMedia('(max-width:919px),(max-height:559px)');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
  const knownSlugs = ['london','food','goofy','us','beautiful','outfits','paris','holidays'];
  const slugs = archive.map(a => notes ? a.name.toLowerCase().replaceAll(' ','-') :
    knownSlugs[originalIndex(a)] || 'album-' + encodeURIComponent(a.name));
  const title = i => archive[i].name.replace("'",'’');
  const order = () => archive.map((a,i)=>i).sort((a,b)=>notes?a-b:title(a).localeCompare(title(b),'en'));
  // Index each photo once, but use every membership for browsing and filtering.
  const photos = archive.flatMap((a,album) => a.photos.filter(p=>p.category===a.name)
    .map(p=>notes ? {...p,album,width:10,height:11} : {...p,album}));
  const inAlbum = (p,slug) => p.categories.includes(archive[slugs.indexOf(slug)]?.name);
  const categoryText = p => p.categories.map(name=>name.replace("'",'’')).join(' · ');
  // Keep the original order within each month. Use upload order for new photos.
  const chronological = [...photos].sort((a,b) =>
    b.year - a.year || b.month - a.month ||
    (b.createdAt || 0) - (a.createdAt || 0) ||
    originalPosition(a.id) - originalPosition(b.id)
  );
  const years = [...new Set(photos.map(p=>p.year))].sort();
  const previewLabel = p => [notes ? p.title || p.text.slice(0,80) : p.alt,categoryText(p),dateText(p),notesByPhoto.has(p.id)?'Used in a note':''].filter(Boolean).join(', ');
  function letterCard(p) {
    const card=make('span',null,'letter-card');
    card.setAttribute('aria-hidden','true');
    const sheet=make('span',null,'letter-paper');
    if(p.title)sheet.append(make('strong',p.title));
    sheet.append(make('span',p.text.slice(0,350),'letter-excerpt'));
    card.append(sheet);
    return card;
  }
  function addNoteBadge(parent,p){
    if(!notesByPhoto.has(p.id))return;
    const badge=make('span',null,'note-badge');
    badge.setAttribute('aria-hidden','true');
    parent.append(badge);
  }
  let dateFilter='',albumFilter='';
  let filter='', selection=photos, randomSet=[], gridFilter='', view='', active=null, enlarged=false, previous=null, anchor=null;
  const cloud=el('photos'), viewer=el('viewer'), page=el('page'), content=el('content');
  const categoryNav=el('categories'), monthNav=el('month-rail');
  const shell=el('gallery-shell');
  const reader=el('letter-reader');
  const letterLayer=el('letter-layer'), navigation=el('linked-navigation');
  const letterBody=el('letter-body'), letterPage=el('letter-page'), prints=el('letter-prints');
  let reflowLetter=null;
  let linkedIndex=-1, noteLink=null;
  const swap=el('swap-collection');
  swap.textContent=notes?'Switch to photos':'Switch to notes';
  swap.onclick=()=>{
    const restoreFocus=document.activeElement===swap;
    el('collection-toggle').click();
    if(restoreFocus)requestAnimationFrame(()=>el('swap-collection')?.focus({preventScroll:true}));
  };
  if(notes){
    content.classList.add('note-collection');
    el('upload').textContent='Write';
    el('upload').title='Write a note';
    el('manage').title='Edit notes';
    el('all-albums').href='#notes/albums';
    document.querySelector('.skip').href='#notes/list';
    document.querySelector('[data-home]').href='#notes';
    viewer.querySelector('figure').hidden=true;
    viewer.setAttribute('aria-labelledby','letter-title');
    viewer.setAttribute('aria-describedby','letter-body');
    el('no-results').textContent='No notes found. Try another word or date.';
  }
  el('empty').hidden=!!photos.length;

  // Keep the existing scattered destinations for filtered photos.
  const anchors=[
    [0,.078,.115],[3,.316,.153],[43,.50,.103],[84,.756,.136],[2,.916,.112],
    [15,.165,.295],[60,.39,.31],[70,.616,.244],[28,.824,.316],
    [6,.075,.483],[63,.258,.4],[45,.517,.487],[30,.715,.478],[64,.935,.445],
    [12,.16,.631],[72,.384,.558],[85,.586,.708],[58,.804,.665],
    [5,.077,.803],[62,.255,.852],[44,.43,.824],[71,.688,.877],[41,.915,.865],
    [42,.323,.702],[9,.657,.557],[59,.56,.887],[69,.861,.524],[34,.213,.166],
    [61,.477,.678],[73,.785,.178]
  ];
  const chosen=new Map(anchors.map(([i,x,y],rank)=>[i,{x,y,rank}]));
  function rng(seed){
    return () => { seed = (Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; };
  }
  const rand=rng(777);
  const frac = x=>x-Math.floor(x);
  const fields=photos.map((p,i)=>{
    const node=make('button',null,'photo');
    const layer=make('span',null,'drift');
    if(notes){
      layer.append(letterCard(p));
      node.style.setProperty('--tilt',[-5,4,-3,5,2,-4,3,-2,1][i%9]+'deg');
    }else{
      const img=make('img');
      img.alt=p.alt;img.draggable=false;img.width=p.width;img.height=p.height;
      img.decoding='async';img.fetchPriority=chosen.has(initial.indexOf(p.id))?'high':'auto';setImage(img,p.src);
      layer.append(img);addNoteBadge(layer,p);
    }
    node.append(layer);
    node.setAttribute('aria-label',previewLabel(p));
    node.style.setProperty('--ratio',p.width+'/'+p.height);
    node.style.setProperty('--dur',(12+rand()*15)+'s');
    node.style.setProperty('--delay',(-rand()*30)+'s');
    node.addEventListener('click',()=>openPhoto(p,node));
    return {p,i,node,point:chosen.get(initial.indexOf(p.id)),x:frac(.31+i*.754877666),y:frac(.55+i*.569840296),dx:rand()*2-1,dy:rand()*2-1,depth:Math.round(rand()*95)};
  });
  fields.sort((a,b)=>(b.point?1:0)-(a.point?1:0)).forEach(f=>cloud.append(f.node));
  // Build the silhouette once per collection. A resize only scales the same points.
  function heartPoints(count){
    if(count<3)return Array.from({length:count},(_,i)=>({x:.5+(i-(count-1)/2)*.28,y:.5}));
    // On a small collection, line up the lobes and point before filling the middle.
    if(notes && count>=8 && count<=10){
      const middle=count===8?[[.16,.38],[.5,.408],[.84,.38]]:
        [[.135,.385],[.38,.408],[.62,.408],[.865,.385]];
      const lower=count===10?[[.265,.627],[.5,.641],[.735,.627]]:[[.335,.635],[.665,.635]];
      return [[.255,.145],[.745,.145],...middle,...lower,[.5,.855]].map(([x,y])=>({x,y}));
    }
    const random=rng(34);
    // Trace the left half from tip to cleft, then reflect it for the other side.
    const half=[
      [.5,1],[.426,.898],[.349,.819],[.274,.753],[.199,.688],[.13,.622],
      [.073,.545],[.029,.453],[.004,.354],[0,.251],[.026,.153],[.084,.071],
      [.17,.017],[.267,0],[.365,.035],[.442,.132],[.5,.275]
    ];
    const steps=Math.min(Math.floor(count/2),Math.round(1.75*Math.sqrt(count)));
    const points=[];
    for(let i=0;i<=steps;i++){
      const t=i*(half.length-1)/steps, j=Math.min(Math.floor(t),half.length-2);
      const [x,y]=half[j], [u,v]=half[j+1];
      const a=x+(u-x)*(t-j), b=y+(v-y)*(t-j);
      if(i===0||i===steps)points.push({x:a,y:b});
      else for(const side of [-1,1]){
        points.push({x:.5+side*(.5-a)+(random()-.5)*.026,y:b+(random()-.5)*.03});
      }
    }
    // Fill the gaps with a loose scatter. Give portraits extra vertical space.
    function inside(x,y){
      x=Math.min(x,1-x);
      let hit=false;
      for(let i=1;i<half.length;i++){
        const [a,b]=half[i-1], [u,v]=half[i];
        if((b>y)!==(v>y) && x>a+(y-b)*(u-a)/(v-b))hit=!hit;
      }
      return hit;
    }
    while(points.length<count){
      let best=-1, next;
      for(let i=0;i<42;i++){
        let x,y;
        do{x=random();y=random()}while(!inside(x,y));
        let gap=Infinity;
        for(const p of points){
          gap=Math.min(gap,(p.x-x)**2+.53*(p.y-y)**2);
          if(gap<=best)break;
        }
        if(gap>best){best=gap;next={x,y}}
      }
      points.push(next);
    }
    // Mix the featured portraits through the centre and the outline.
    for(let i=points.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [points[i],points[j]]=[points[j],points[i]];
    }
    return points;
  }
  const heart=heartPoints(fields.length);
  const stage=el('cloud'), header=document.querySelector('header'), toolbar=el('compact');
  const motion=viewMotion({fields,notes,shell,stage,cloud,page,header,compact,reduce,signal,
    controls:[categoryNav,monthNav,toolbar,swap]});
  const pageCards=[];
  const shapeWidth=ratio=>ratio>1.05 ? 1.11 : ratio<.57 ? .85 : 1;
  // Estimate how much area this set of photos covers at a base width of one pixel.
  const area=photos.reduce((sum,p)=>{
    const ratio=p.width/p.height;
    return sum+shapeWidth(ratio)**2/ratio;
  },0);
  function layout(){
    if(view)return;
    const W=stage.clientWidth || innerWidth, H=stage.clientHeight || innerHeight;
    const small=compact.matches, phone=small&&W<=600;
    const large=W>1480&&H>920;
    const base=phone?clamp(W*.208,63,88):small?clamp(W*.098,62,92):large?clamp(W*.074,112,142):clamp(W*.075,83,104);
    const cx=W*.5;
    let cy=H*.49, width, height, fit=base;
    if(small){
      // Measure the space between the two controls, including browser and safe-area insets.
      const top=header.getBoundingClientRect().bottom+8;
      const bottom=toolbar.getBoundingClientRect().top-8;
      width=W*(phone ? .97 : .86);
      height=Math.max(100,bottom-top);
      cy=(top+bottom)/2;
      // Keep the layered look, but limit overlap as the screen gets shorter.
      fit=Math.sqrt(1.9*width*height/(area || 1));
    }else{
      const rail=Math.max(categoryNav.offsetWidth,monthNav.offsetWidth);
      width=Math.max(180,Math.min(W*(large?.636:.69),W-2*(rail+(W<=1130?41:55)),H*1.53));
      height=Math.max(125,Math.min(H*.765,W*.54,large?H*.675:820));
    }
    const isYear=!notes && years.some(y=>filter===String(y)) && selection.length===photos.length;
    const filtered=Boolean(filter)&&!isYear;
    // Keep a readable outline on both tall phones and wide monitors.
    const heartW=Math.min(width,height*(notes?1.04:1.2)),heartH=Math.min(height,width*1.1);
    const heartSize=Math.sqrt((phone?.78:.71)*heartW*heartH/(area||1));
    cloud.classList.toggle('filtered',filtered);
    cloud.classList.toggle('show-notes',!!filter);
    cloud.style.visibility=selection.length?'':'hidden';
    const spotlight = filtered && selection.length ? arrangeSelection(width,height,selection,notes?base*1.35:base,phone) : null;
    for(const f of fields){
      const {node,p,i,point,depth,dx,dy}=f;
      const ratio=p.width/p.height;
      const size=small ? Math.min(base,Math.max(44,fit*(point ? 1.1 : .94))) : base;
      const iw=size*shapeWidth(ratio);
      const ih=iw/ratio;
      let px,py,scale=1,z=point?135+point.rank:depth;
      const slot=spotlight?.get(p);
      if(!filter){
        // Scale the same photo buttons so a filter animates directly out of the heart.
        const {x,y}=heart[i];
        const target=heartSize*shapeWidth(ratio)*(point?1.14:.83+depth*.0017);
        const cardSize=Math.min(heartSize*.94,heartW*.226,heartH*.245*ratio);
        scale=(notes ? cardSize : Math.min(target,heartW*.14,heartH*.185*ratio))/iw;
        const margin=iw*scale*.61+2;
        const spread=notes?(fields.length>=8&&fields.length<=10?1:Math.min(.85,1-cardSize/heartH*1.31)):.82;
        px=clamp(cx+(x-.5)*heartW*(notes?spread:.87),margin,W-margin);
        py=cy+(y-.5)*heartH*spread;
      }else if(slot){
        px=cx+slot.x;
        py=cy+slot.y;
        scale=slot.w/iw;
      }else{
        let x=point?point.x:.024+f.x*.952;
        let y=point?point.y:.038+f.y*.924;
        if(isYear){
          x=.02+.96*frac(f.x+.22);
          y=.02+.96*frac(f.y+.61);
          z=(i*59)%photos.length+1;
          scale=1.06;
        }
        const featured=!phone&&!isYear&&point;
        px=cx+(x-.5)*(width-iw*(featured?.27:.68));
        py=cy+(y-.5)*(height-ih*(featured?.32:.68));
        if(small){
          const limit=Math.max(0,(height-ih*scale)/2-(phone?10:16));
          py=clamp(py,cy-limit,cy+limit);
        }
      }
      const canOpen=!filtered||!!slot;
      node.classList.toggle('front',!!slot);
      node.inert=!canOpen;
      node.setAttribute('aria-hidden',String(!canOpen));
      node.tabIndex=canOpen?0:-1;
      node.style.setProperty('--w',iw+'px');
      node.style.setProperty('--dx',dx*(notes?iw*.035:!filter?iw*.105:slot?7:phone?10:21)+'px');
      node.style.setProperty('--dy',dy*(notes?iw*.04:!filter?iw*.125:slot?8:phone?16:23)+'px');
      node.style.setProperty('--x',px+'px');
      node.style.setProperty('--y',py+'px');
      node.style.setProperty('--z',String(z));
      node.style.setProperty('--scale',String(scale));
    }
  }

  // Start each selection in place. Move a photo away from a neighbour only when
  // their overlap would obscure the centre, leaving the cloud loosely scattered.
  function arrangeSelection(w,h,items,base,phone){
    const points=new Map(), n=items.length;
    const avg=items.reduce((v,p)=>v+p.height/p.width,0)/n;
    const prng=rng(24+n*44+items[0].width);
    const size=Math.min(base*(phone?1.46:1.49),Math.sqrt(1.14*w*h/(n*avg)));
    const positions=new Map(fields.map(f=>[f.p,f.point||f]));
    for(const p of items){
      const origin=positions.get(p);
      const ratio=p.height/p.width;
      const iw=Math.min(size,w*.8,h*.8/ratio), ih=iw*ratio;
      const roomX=Math.max(0,(w-iw)/2),roomY=Math.max(0,(h-ih)/2);
      const ax=clamp((origin.x-.5)*w,-roomX,roomX);
      const ay=clamp((origin.y-.5)*h,-roomY,roomY);
      let best=Infinity, result;
      for(let k=0;k<180;k++){
        const x=k?(prng()*2-1)*roomX:ax;
        const y=k?(prng()*2-1)*roomY:ay;
        let cost=((x-ax)/w)**2+((y-ay)/h)**2;
        for(const other of points.values()){
          const dx=Math.abs(x-other.x)/((other.w+iw)*.5);
          const dy=Math.abs(y-other.y)/((other.h+ih)*.5);
          const distance=Math.max(dx,dy);
          // Keep the focus of each portrait clear, especially on small displays.
          cost+=Math.max(0,.96-distance)**2*5+Math.max(0,.64-distance)**2*70;
        }
        if(cost<best){best=cost;result={x,y,w:iw,h:ih}}
        if(cost===0)break;
      }
      points.set(p,result);
    }
    return points;
  }
  function filterButton(key,name){
    const b=make('button',name);b.dataset.filter=key;return b;
  }
  function filterPair(key,name,kind){
    const pair=make('div',null,'filter-pair');
    const clear=make('button','×','clear');
    clear.dataset.clear=kind;
    clear.dataset.slug=key;
    clear.hidden=true;
    clear.setAttribute('aria-label',kind==='date'?'Clear month':'Clear category');
    pair.append(filterButton(key,name),clear);
    return pair;
  }
  function filters(){
    renderCalendar();
    renderMonths();
    categoryNav.replaceChildren(filterButton('random','Random'),
      ...order().map(i=>filterPair(slugs[i],title(i),'album')));
    markFilter();
  }
  function markFilter(){
    all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(!!b.dataset.filter&&[filter,dateFilter,albumFilter].includes(b.dataset.filter))));
    all('[data-menu]').forEach(b=>{
      const date=b.dataset.menu==='months';
      b.classList.toggle('selected',!!(date?dateFilter:albumFilter));
      if(date)b.textContent=dateFilter?(monthNames[Number(dateFilter.slice(5))-1]?.slice(0,3)||'')+' '+dateFilter.slice(0,4):'Months';
      else b.textContent=albumFilter?title(slugs.indexOf(albumFilter)):'Categories';
    });
    all('[data-clear]').forEach(b=>{
      if(b.dataset.clear==='random'){b.hidden=filter!=='random';return}
      const selected=b.dataset.clear==='date'?dateFilter:albumFilter;
      b.hidden=!selected || (!!b.dataset.slug && b.dataset.slug!==selected);
      if(b.id==='clear-year')b.hidden=!selected || selected.length!==4;
    });
  }
  function applyFilter(val){
    if(val==='random'){go('random');return}
    const date=isDate(val)||!val?(val===dateFilter?'':val):dateFilter;
    const album=slugs.includes(val)?(val===albumFilter?'':val):albumFilter;
    go([album,date].filter(Boolean).join('+'));
  }
  function choose(value){
    const parts=value.split('+');
    albumFilter=parts.find(k=>slugs.includes(k))||'';
    dateFilter=parts.find(isDate)||'';
    filter=value==='random'?'random':[albumFilter,dateFilter].filter(Boolean).join('+');
    if(dateFilter)calendarYear=Number(dateFilter.slice(0,4));
    if(filter==='random')calendarYear=new Date().getFullYear();
    if(dateFilter || filter==='random'){
      if(calendarYear!==railYear)renderMonths();
      renderCalendar();
    }
    if(filter==='random'){
      const amount=notes?Math.min(5,Math.max(1,Math.floor(photos.length/2))):5;
      const pool=photos.length>=amount*2 ? photos.filter(p=>!randomSet.includes(p)) : [...photos];
      randomSet=[];
      while(randomSet.length<amount && pool.length)randomSet.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
      selection=randomSet;
    }else selection=photos.filter(p=>
      (!albumFilter||inAlbum(p,albumFilter))&&
      (!dateFilter||String(p.year)===dateFilter||monthKey(p.year,p.month)===dateFilter));
    el('empty').hidden=!!selection.length;
    const kind = notes?'notes':'photos';
    el('empty').textContent=!photos.length?(notes?'Choose Write to add your first note.':'Choose Upload to add your first photo.'):
      albumFilter&&dateFilter?'No '+kind+' match both filters. Clear one to see more.':'No '+kind+' here yet.';
    markFilter();layout();
    el('status').textContent=countPhotos(selection.length);
  }
  let closing=null;
  function positionPhoto(){
    if(!active||notes||closing)return;
    const W=innerWidth,H=innerHeight;
    const ratio=active.width/active.height;
    const small=compact.matches||!!view;
    const pad=small?18:Math.max(85,W*.13);
    const note=el('photo-note'),text=el('note-text');
    const dismiss=el('dismiss').getBoundingClientRect();
    // Keep the bubble clear of the close button, including on a short landscape screen.
    const besideClose=!note.hidden && small && (W+note.offsetWidth)/2+12<dismiss.left;
    const top=(besideClose?dismiss.top+4:(dismiss.bottom||56))+(note.hidden?0:note.offsetHeight);
    const bottom=(el('caption').offsetHeight||52)+36;
    const heightCap=Math.min(H-top-bottom,H*(enlarged?.72:small?.63:.47));
    const widthCap=Math.min(W-2*pad,W*(enlarged?.93:small?.78:.44));
    const w=Math.max(1,Math.min(widthCap,heightCap*ratio));
    const h=w/ratio;
    const margin=Math.max(pad+w/2,note.hidden?0:note.offsetWidth/2+18);
    const x=small||enlarged?W/2:clamp(anchor.x,margin,W-margin);
    const centre=note.hidden&&!noteLink?H*.46:(H+top-bottom)/2;
    const y=clamp(small||enlarged?centre:anchor.y,top+h/2,H-bottom-h/2);
    text.tabIndex=!note.hidden&&text.scrollHeight>text.clientHeight?0:-1;
    const figure=viewer.querySelector('figure');
    figure.style.setProperty('--frame',active.width+'/'+active.height);
    figure.style.setProperty('--width',w+'px');
    figure.style.setProperty('--left',x+'px');
    figure.style.setProperty('--top-img',y+'px');
    viewer.classList.toggle('big',enlarged);
    el('zoom').setAttribute('aria-label',enlarged?'Close':'Enlarge');
  }
  function detailsFor(p,info){
    info.replaceChildren(make('time',dateText(p)));
    const count=notesByPhoto.get(p.id)?.length || 0;
    info.classList.toggle('with-link',count>0);
    noteLink=null;
    if(count){
      noteLink=make('button',null,'linked-note');
      noteLink.type='button';
      noteLink.append(make('span',count===1?'This photo appears in a note':'This photo appears in '+count+' notes'),
        make('strong',count===1?'See note':'See notes'));
      noteLink.onclick=()=>showLinkedNote(0);
      info.append(noteLink);
    }
    info.scrollTop=0;
  }
  // Check the browser's actual line boxes, including short lines in poems.
  // A print must sit beside the writing, with clear space between it and the ink.
  function printsFit(images,runs){
    const lines=runs.flatMap(run=>Array.from(run.getClientRects())).filter(r=>r.width>0);
    if(!lines.length)return false;
    const bottom=lines[lines.length-1].bottom;
    return images.every(image=>{
      const box=image.getBoundingClientRect();
      if(!box.width || box.bottom>bottom+Math.min(40,box.height*.24))return false;
      return !lines.some(line=>line.bottom>box.top-3 && line.top<box.bottom+3 &&
        line.right>box.left-5 && line.left<box.right+5);
    });
  }
  function fillLetter(p){
    const photos=(p.photoIds || []).map(id=>photoById.get(id)).filter(Boolean).slice(0,4);
    const images=photos.map((photo,i)=>{
      const image=make('img',null,i%2?'print-right':'print-left');
      image.alt=photo.alt;
      image.draggable=false;
      image.width=photo.width;
      image.height=photo.height;
      image.style.setProperty('--ratio',photo.width/photo.height);
      setImage(image,photo.full || photo.src);
      return image;
    });

    // Preserve the original writing exactly, including whitespace, in both layouts.
    const text=p.text, pieces=[], runs=[];
    let from=0;
    images.forEach((image,i)=>{
      if(i){
        // Leave an extra half-section of writing beside the final photo.
        const target=Math.floor(text.length*i/(images.length+.5));
        const to=target+text.slice(target).match(/^\S*\s*/)[0].length;
        if(to>from){
          const run=make('span',text.slice(from,to));
          runs.push(run);
          pieces.push(run);
        }
        from=to;
      }
      pieces.push(image);
    });
    const last=make('span',text.slice(from));
    runs.push(last);
    pieces.push(last);

    let width;
    reflowLetter=(force=false)=>{
      if(!force && width===reader.offsetWidth)return;
      width=reader.offsetWidth;
      delete letterPage.dataset.photos;
      prints.replaceChildren();
      letterBody.replaceChildren(...pieces);
      if(!images.length || printsFit(images,runs))return;

      // For shorter notes keep the photos together, away from the text.
      // CSS places them above the note on phones and beside it on wider screens.
      letterPage.dataset.photos=String(images.length);
      prints.replaceChildren(...images);
      letterBody.replaceChildren(make('span',text));
    };
    reflowLetter();
  }
  function showLetter(p){
    const heading=el('letter-title');
    heading.textContent=p.title || 'Note';
    heading.classList.toggle('sr-only',!p.title);
    el('letter-details').replaceChildren(make('time',dateText(p)));
    viewer.setAttribute('aria-labelledby','letter-title');
    viewer.setAttribute('aria-describedby','letter-body');
    letterLayer.hidden=reader.hidden=viewer.hidden=false;
    heading.scrollTop=0;
    fillLetter(p);
    document.body.classList.add('viewing');
    reader.scrollTop=0;
    reader.focus({preventScroll:true});
  }
  function showLinkedNote(index){
    if(closing)return;
    const linked=notesByPhoto.get(active.id);
    linkedIndex=(index+linked.length)%linked.length;
    navigation.hidden=linked.length<2;
    el('letter-number').textContent=(linkedIndex+1)+' of '+linked.length;
    viewer.querySelector('figure').inert=true;
    viewer.classList.add('over-photo');
    el('dismiss').setAttribute('aria-label','Back to photo');
    showLetter(linked[linkedIndex]);
  }
  el('previous-letter').onclick=()=>move(-1);
  el('next-letter').onclick=()=>move(1);
  function openPhoto(p,source,step=false){
    if(closing)return;
    motion.stop();
    if(notes){
      if(!step)previous=source;
      active=p;closeMenu();
      showLetter(p);
      return;
    }
    if(!step){
      previous=source;
      const box=source.querySelector('img').getBoundingClientRect();
      anchor={x:box.x+box.width/2,y:box.y+box.height/2,w:box.width};
      enlarged=false;
    }
    active=p;closeMenu();
    const large=el('large');
    large.classList.remove('ready');
    setImage(el('preview'),p.src);el('preview').alt=p.alt;
    large.onload=()=>{if(active===p)large.classList.add('ready')};
    setImage(large,p.full);
    el('photo-note').hidden=!p.caption;
    el('note-text').textContent=p.caption;
    el('note-text').scrollTop=0;
    detailsFor(p,el('caption'));
    viewer.hidden=false;
    document.body.classList.add('viewing');
    positionPhoto();
    if(!reduce.matches&&!step&&viewer.animate){
      const figure=viewer.querySelector('figure');
      const r=figure.getBoundingClientRect();
      const dx=anchor.x-r.x-r.width/2,dy=anchor.y-r.y-r.height/2;
      figure.animate([
        {transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) scale('+anchor.w/r.width+')'},
        {transform:'translate(-50%,-50%)'}
      ],{duration:570,easing:'cubic-bezier(.22,.72,.17,1)'});
    }
    el('zoom').focus({preventScroll:true});
  }
  // Swiping can change the return destination, including to a different row.
  // Scroll that row into view underneath the still-opaque viewer.
  function returnTarget(){
    const item=(view?pageCards:fields).find(({p})=>p.id===active.id);
    if(!item)return;
    const image=view?item.node:item.node.children[0].children[0];
    previous=view?image.parentElement:item.node;
    if(view){
      const box=image.getBoundingClientRect();
      const top=header.getBoundingClientRect().bottom+8;
      if(box.bottom<=top || box.top>=innerHeight){
        shell.scrollTop+=box.y+box.height/2-(top+innerHeight)/2;
      }
    }
    return image.getBoundingClientRect();
  }
  function shrinkPhoto(target){
    const figure=viewer.querySelector('figure'),zoom=el('zoom');
    const from=zoom.getBoundingClientRect();
    if(!from.width || !from.height || !target?.width || !target.height)return;
    // Freeze a partially expanded or zoomed photo at its current size.
    const x=from.x+from.width/2,y=from.y+from.height/2;
    viewer.classList.add('returning');
    figure.getAnimations().forEach(a=>a.cancel());
    figure.style.setProperty('--left',x+'px');
    figure.style.setProperty('--top-img',y+'px');
    figure.style.setProperty('--width',from.width+'px');
    const dx=target.x+target.width/2-x,dy=target.y+target.height/2-y;
    const scale=Math.max(target.width/from.width,target.height/from.height);
    const insetX=Math.max(0,50*(1-target.width/(from.width*scale)));
    const insetY=Math.max(0,50*(1-target.height/(from.height*scale)));
    return zoom.animate([
      {transform:'translate3d(0,0,0) scale(1)',clipPath:'inset(0% 0% round 11px)',opacity:1},
      {opacity:1,offset:.92},
      {transform:'translate3d('+dx+'px,'+dy+'px,0) scale('+scale+')',
        clipPath:'inset('+insetY+'% '+insetX+'% round '+(view==='grid'?12:6)/scale+'px)',opacity:0}
    ],{duration:410,easing:'cubic-bezier(.34,.01,.22,1)',fill:'both'});
  }
  function closePhoto(restore=true){
    if(!active || (closing && restore))return;
    if(restore){
      const letter=notes||linkedIndex!==-1;
      const target=letter?null:returnTarget();
      if(!reduce.matches && viewer.animate){
        const layer=notes?viewer:letterLayer;
        closing=letter ? layer.animate([
          {opacity:getComputedStyle(layer).opacity,translate:'0 0'},
          {opacity:0,translate:'0 10px'}
        ],{duration:210,easing:'ease-in',fill:'both'}) : shrinkPhoto(target);
        if(closing){
          closing.onfinish=closing.oncancel=()=>finishClose(true);
          return;
        }
      }
    }
    finishClose(restore);
  }
  function finishClose(restore){
    if(closing){
      closing.onfinish=closing.oncancel=null;
      closing.cancel();
      closing=null;
      viewer.classList.remove('returning');
    }
    if(notes||linkedIndex!==-1){
      reader.hidden=letterLayer.hidden=navigation.hidden=true;
      reflowLetter=null;
      prints.replaceChildren();
      letterBody.replaceChildren();
    }
    if(linkedIndex!==-1){
      linkedIndex=-1;
      viewer.classList.remove('over-photo');
      viewer.querySelector('figure').inert=false;
      viewer.setAttribute('aria-labelledby','caption');
      viewer.setAttribute('aria-describedby','note-text');
      el('dismiss').setAttribute('aria-label','Close');
      if(restore){noteLink.focus({preventScroll:true});return}
    }
    active=null;viewer.hidden=true;enlarged=false;
    document.body.classList.remove('viewing');
    if(restore&&previous?.isConnected)previous.focus({preventScroll:true});
  }
  function move(step){
    if(closing)return;
    if(linkedIndex!==-1){showLinkedNote(linkedIndex+step);return}
    const list=view==='list'?results:view==='grid'?gridPhotos():selection;
    if(!list.includes(active)||list.length<2)return;
    openPhoto(list[(list.indexOf(active)+step+list.length)%list.length],null,true);
  }
  let swipe=null,justSwiped=false;
  viewer.addEventListener('pointerdown',e=>{
    justSwiped=false;
    swipe=e.target.closest('#photo-note,figcaption,#letter-header')?null:[e.clientX,e.clientY];
  });
  viewer.addEventListener('pointercancel',()=>{swipe=null;justSwiped=false});
  viewer.addEventListener('pointerup',e=>{
    if(!swipe)return;
    const x=e.clientX-swipe[0],y=e.clientY-swipe[1];swipe=null;
    if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)){justSwiped=true;move(x<0?1:-1)}
    else if(y>65&&Math.abs(x)<y&&!e.target.closest('#letter-reader')){justSwiped=true;closePhoto()}
  });
  viewer.addEventListener('click',e=>{
    if(closing)return;
    if(justSwiped){justSwiped=false;return}
    if(e.target.closest('#zoom')){
      if(enlarged)closePhoto();
      else{enlarged=true;positionPhoto()}
    }else if(!e.target.closest('figcaption,#photo-note,#letter-reader,#letter-header'))closePhoto();
  });
  function closeMenu(){
    el('months').classList.remove('open');
    all('.rail.open').forEach(n=>n.classList.remove('open'));
    all('[data-menu]').forEach(n=>n.setAttribute('aria-expanded','false'));
    el('scrim').hidden=true;
  }
  function toggleMenu(key,btn){
    const open=!el(key).classList.contains('open');
    closeMenu();
    if(!open)return;
    if(key==='months'){
      calendarYear=dateFilter?Number(dateFilter.slice(0,4)):railYear;
      renderCalendar();
    }
    el(key).classList.add('open');
    btn.setAttribute('aria-expanded','true');
    el('scrim').hidden=false;
  }
  all('[data-menu]').forEach(b=>b.onclick=()=>toggleMenu(b.dataset.menu,b));
  el('scrim').onclick=closeMenu;
  function manage(mode='edit'){
    motion.stop();
    closeMenu();
    const noteCategory=notes?archive[slugs.indexOf(view==='grid'?gridFilter:albumFilter)]?.name:undefined;
    showManager({ albums:archive, mode, notes, noteCategory, photoAlbums:data.photos, notesByPhoto, onChange:async () => {
      closePhoto(false);
      const scroll = shell.scrollTop;
      document.body.inert = true;
      try {
        const updated = await readArchive();
        releaseMedia();
        mount(updated, search.value);
        if (view) el('gallery-shell').scrollTop = scroll;
      } catch {
        alert('Changes saved. Please reopen the gallery to see them.');
        lock();
      } finally { document.body.inert=false; }
    }});
  }
  el('manage').onclick=()=>manage();
  el('upload').onclick=()=>manage('upload');
  document.addEventListener('keydown',e=>{
    if(document.querySelector('dialog[open]'))return;
    if(e.key==='Escape'){
      if(active)closePhoto();
      else if(document.querySelector('.open'))closeMenu();
      else go(view==='grid'?'albums':'');
      return;
    }
    if(!active)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
    if(e.key==='Tab'){
      e.preventDefault();
      const reading=notes||linkedIndex!==-1;
      const controls=reading?[reader]:[el('zoom')];
      if(!reading&&el('note-text').tabIndex===0)controls.unshift(el('note-text'));
      if(!reading&&noteLink)controls.push(noteLink);
      if(linkedIndex!==-1&&!navigation.hidden)controls.push(el('previous-letter'),el('next-letter'));
      controls.push(el('dismiss'));
      const next=controls.indexOf(document.activeElement)+(e.shiftKey?-1:1);
      controls[(next+controls.length)%controls.length].focus();
    }
  },{signal});

  function gridPhotos(){return photos.filter(p=>inAlbum(p,gridFilter))}
  function countPhotos(n){return n+' '+(notes?'note':'photo')+(n===1?'':'s')}
  function showAlbums(){
    el('page-title').textContent='Album view';
    el('all-albums').hidden=true;
    const overview=make('div',null,'albums');
    for(const i of order()){
      const items=archive[i].photos;
      if(!items.length && !notes)continue;
      const link=make('a',null,'album');
      link.href='#'+route('albums/'+slugs[i]);
      const stack=make('div',null,'stack');
      stack.setAttribute('aria-hidden','true');
      const front=items.find(p=>p.id===albumCovers.get(archive[i].name)) || items[0];
      const rest=items.filter(p=>p!==front);
      const covers=front?[front]:[];
      if(!front)stack.classList.add('empty-paper');
      if(rest.length)covers.push(rest.pop());
      if(rest.length)covers.push(rest[Math.floor(rest.length/2)]);
      for(const [rank,p] of covers.entries()){
        const cover=notes?letterCard(p):make('img');
        if(!notes){cover.alt='';cover.decoding='async';setImage(cover,p.src)}
        pageCards.push({p,node:cover,album:archive[i].name,rank});
        stack.append(cover);
      }
      const info=make('div',null,'album-info');
      info.append(make('strong',title(i)),make('span',countPhotos(items.length)));
      link.append(stack,info);
      overview.append(link);
    }
    if(!photos.length&&!notes)overview.append(make('p','Add a photo to create your first album.'));
    content.append(overview);
  }
  const monthKey=(year,month)=>year+'-'+String(month).padStart(2,'0');
  const monthKeys=new Set(photos.map(p=>monthKey(p.year,p.month)));
  const isDate=key=>monthKeys.has(key)||years.includes(Number(key));
  let calendarYear=new Date().getFullYear();
  const search=el('photo-search');
  if(notes){
    search.placeholder='Search notes, albums or dates';
    search.setAttribute('aria-label',search.placeholder);
  }
  search.value=query;
  let results=chronological;
  const normalise=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
    .replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const index=chronological.map(p=>normalise([p.title,p.text,p.caption,p.alt,p.categories.join(' '),dateText(p),
    p.month?monthKey(p.year,p.month):'',p.source?.split('/').pop()].join(' ')));
  function findPhotos(){
    const text=normalise(search.value);
    const words=text.split(' ');
    const buttons=el('content').children[0].children;
    results=chronological.filter((p,i)=>{
      const visible=words.every(word=>index[i].includes(word));
      buttons[i].hidden=!visible;
      return visible;
    });
    el('clear-search').hidden=!search.value;
    el('found').textContent=text?countPhotos(results.length):'';
    el('no-results').hidden=!photos.length||!!results.length;
  }
  search.oninput=()=>{if(view==='list'){motion.stop();findPhotos();shell.scrollTop=0}};
  el('clear-search').onclick=()=>{search.value='';search.oninput();search.focus()};
  search.onkeydown=e=>{
    if(e.key==='Escape'){
      e.preventDefault();e.stopPropagation();
      if(search.value){search.value='';search.oninput()}else search.blur();
    }else if(e.key==='Enter')search.blur();
  };
  function showGrid(list=false){
    const items=list?chronological:gridPhotos();
    const i=slugs.indexOf(gridFilter);
    const heading=el('page-title');
    heading.textContent=list?'List view':title(i);
    if(!list)heading.append(make('span',countPhotos(items.length)));
    el('all-albums').hidden=list;
    const grid=make('div',null,'grid');
    for(const p of items){
      const button=make('button');
      if(notes)button.append(letterCard(p));
      else{
        const img=make('img');
        img.alt=p.alt;img.loading='lazy';setImage(img,p.src);
        button.append(img);
        addNoteBadge(button,p);
      }
      button.setAttribute('aria-label',previewLabel(p));
      pageCards.push({p,node:button.children[0]});
      if(!list)button.append(make('time',dateText(p)));
      button.onclick=()=>openPhoto(p,button);
      grid.append(button);
    }
    if(!items.length)grid.append(make('p',notes?'Choose Write to add your first note.':'Choose Upload to add your first photo.'));
    content.append(grid);
    if(list)findPhotos();
  }
  const views=el('views');
  const options=all('#views [data-view]');
  function syncViews(){
    const current=view==='grid'?'albums':view;
    views.dataset.current=current;
    for(const b of options)b.setAttribute('aria-current',String(b.dataset.view===current));
  }
  for(const b of options)b.onclick=()=>go(b.dataset.view);
  views.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const i=options.indexOf(document.activeElement);
    const next=e.key==='Home'?0:e.key==='End'?options.length-1:
      (i+(e.key==='ArrowLeft'?-1:1)+options.length)%options.length;
    options[next].focus({preventScroll:true});
  };
  document.addEventListener('focusin',e=>{
    if(!e.target.closest('#months,[data-menu],.rail')&&el('months').classList.contains('open'))closeMenu();
  },{signal});
  // The desktop rail and compact calendar share the same month keys and filters.
  const railPrev=el('rail-prev'), railNext=el('rail-next');
  let railYear;
  function renderMonths(){
    railYear=calendarYear;
    el('rail-year').textContent=String(railYear);
    railPrev.disabled=railYear<=1000;
    railNext.disabled=railYear>=9999;
    const rows=monthNames.map((name,i)=>{
      const key=monthKey(railYear,i+1);
      const row=filterPair(key,name,'date');
      const button=row.children[0];
      button.disabled=!monthKeys.has(key);
      button.setAttribute('aria-label',name+' '+railYear);
      return row;
    });
    const undated=monthKey(railYear,0);
    if(monthKeys.has(undated))rows.push(filterPair(undated,'Undated','date'));
    el('month-list').replaceChildren(...rows);
  }
  function moveRailYear(step){
    calendarYear=clamp(railYear+step,1000,9999);
    renderMonths();
    renderCalendar();
    if(dateFilter)go(albumFilter);
    else markFilter();
  }
  railPrev.onclick=()=>moveRailYear(-1);
  railNext.onclick=()=>moveRailYear(1);
  function renderCalendar(){
    el('calendar-year').textContent=String(calendarYear);
    el('prev-year').disabled=calendarYear<=1000;
    el('next-year').disabled=calendarYear>=9999;
    const cells=monthNames.map((name,i)=>{
      const key=monthKey(calendarYear,i+1);
      const button=filterButton(key,name.slice(0,3));
      button.disabled=!monthKeys.has(key);
      button.setAttribute('aria-label',name+' '+calendarYear);
      button.setAttribute('aria-pressed',String(dateFilter===key));
      return button;
    });
    el('month-grid').replaceChildren(...cells);
    const key=monthKey(calendarYear,0);
    if(monthKeys.has(key))el('month-grid').append(filterButton(key,'Undated'));
  }
  el('prev-year').onclick=()=>{calendarYear--;renderCalendar()};
  el('next-year').onclick=()=>{calendarYear++;renderCalendar()};
  let albumScroll=0, mounted=false;
  let slide;
  function switchCollection(){
    if(reduce.matches || !stage.animate || active)return mount(data);
    // Capture the visible layer before mount replaces the toolbar and filters.
    // A second tap reverses from the current position, even mid-slide.
    const node=view?content:cloud;
    const progress=slide?Number(getComputedStyle(node).opacity):1;
    slide?.cancel();
    const rect=view?node.getBoundingClientRect():null;
    if(!view)node.style.transform=getComputedStyle(node).transform;
    mount(data,'',{node,rect,progress});
  }
  function slideCollection({node,rect,progress}){
    // Only the content moves. The old layer is decorative until it slides out.
    const incoming=view?content:cloud;
    const container=view?page:stage;
    node.removeAttribute('id');
    node.inert=true;
    node.setAttribute('aria-hidden','true');
    node.classList.add(view?'leaving-grid':'leaving-heart');
    if(view){
      Object.assign(node.style,{top:rect.top+'px',left:rect.left+'px',width:rect.width+'px'});
    }else if(!compact.matches){
      const edge=Math.max(monthNav.getBoundingClientRect().right,innerWidth-categoryNav.getBoundingClientRect().left);
      stage.style.setProperty('--rail-inset',edge+'px');
      stage.classList.add('sliding');
    }
    container.append(node);
    const distance=(notes?1:-1)*(view?innerWidth:Math.min(innerWidth*.96,innerHeight*1.05));
    const frame=(position,opacity)=>({translate:position*distance+'px 0',opacity});
    const timing={duration:Math.max(140,460*progress),easing:'cubic-bezier(.32,0,.18,1)',fill:'both'};
    const exit=node.animate([frame(progress-1,progress),frame(-1,0)],timing);
    slide=incoming.animate([frame(progress,1-progress),frame(0,1)],timing);
    const finish=()=>{
      exit.cancel();
      node.remove();
      stage.classList.remove('sliding');
      stage.style.removeProperty('--rail-inset');
      slide.onfinish=slide.oncancel=null;
      slide.cancel();
      slide=null;
    };
    slide.onfinish=slide.oncancel=finish;
  }
  function refresh(){
    if(notesRoute()!==notes){motion.stop();switchCollection();return}
    slide?.finish();
    const fromViewer=!!active;
    closePhoto(false);closeMenu();
    const key=notes?location.hash.replace(/^#notes\/?/,''):location.hash.slice(1);
    const before=view;
    if(before==='albums')albumScroll=shell.scrollTop;
    const child=key.startsWith('albums/')?key.slice(7):'';
    gridFilter=slugs.includes(child)?child:'';
    view=gridFilter?'grid':(key==='albums'||child)?'albums':(key==='grid'||key==='list')?'list':'';
    const start=mounted && !fromViewer && before!==view ? motion.capture(before,pageCards) : null;
    if(!start)motion.stop();
    syncViews();
    el('search-area').hidden=view!=='list';
    el('no-results').hidden=true;
    page.classList.toggle('list-view',view==='list');
    el('page-title').classList.toggle('sr-only',view!=='grid');
    document.body.classList.toggle('reading',!!view);
    page.hidden=!view;
    el('cloud').inert=!!view;
    content.replaceChildren();
    pageCards.length=0;
    if(view){
      if(view==='albums')showAlbums();else showGrid(view==='list');
      shell.scrollTop=before==='grid'&&view==='albums'?albumScroll:0;
      page.focus({preventScroll:true});
    }else{
      shell.scrollTop=0;
      if(before)cloud.classList.add('switched');
      choose(key);
    }
    if(start)motion.play(start,view,pageCards);
    mounted=true;
  }
  function go(key){
    const hash=route(key);
    if(location.hash.slice(1)===hash)refresh();
    else location.hash=hash;
  }
  window.addEventListener('hashchange',refresh,{signal});
  window.addEventListener('pageshow',syncViews,{signal});
  document.addEventListener('click',e=>{
    const clear=e.target.closest('[data-clear]');
    if(clear){
      const kind=clear.dataset.clear;
      go(kind==='random'?'':kind==='date'?albumFilter:dateFilter);
      return;
    }
    const b=e.target.closest('[data-filter]');
    if(b){
      const val=b.dataset.filter;
      applyFilter(val);
      return;
    }
    if(e.target.closest('[data-home]')){e.preventDefault();go('');return}
    if(e.target===cloud||e.target===el('cloud'))go('');
  },{signal});
  // A keyboard or a collapsing address bar can change the visible space without
  // firing a window resize. Coalesce the events and avoid animating stale positions.
  let frame, restore;
  function scheduleLayout(){
    if(frame!=null)return;
    frame=requestAnimationFrame(()=>{
      frame=null;
      motion.checkSize();
      if(compact.matches && !view){
        cloud.classList.add('resizing');
        cancelAnimationFrame(restore);
        restore=requestAnimationFrame(()=>cloud.classList.remove('resizing'));
      }
      layout();
      positionPhoto();
      reflowLetter?.();
    });
  }
  window.addEventListener('resize',scheduleLayout,{signal});
  window.visualViewport?.addEventListener('resize',scheduleLayout,{signal});
  document.fonts?.addEventListener('loadingdone',()=>{
    reflowLetter?.(true);
    scheduleLayout();
  },{signal});
  const observer=window.ResizeObserver && new ResizeObserver(scheduleLayout);
  if(observer)for(const element of [stage,header,toolbar])observer.observe(element);
  signal.addEventListener('abort',()=>{
    observer?.disconnect();
    cancelAnimationFrame(frame);
    cancelAnimationFrame(restore);
  },{once:true});
  compact.addEventListener('change',()=>{
    closeMenu();
    calendarYear=railYear;
    renderCalendar();
  },{signal});
  // Lay out the incoming heart before enabling individual filter transitions.
  if(outgoing)cloud.classList.add('switched','resizing');
  filters();refresh();
  if(outgoing && !!outgoing.rect===!!view){
    if(view)page.getAnimations().forEach(animation=>animation.finish());
    slideCollection(outgoing);
  }
  if(outgoing)requestAnimationFrame(()=>cloud.classList.remove('resizing'));
  outgoing=null;
}

window.addEventListener('pagehide', () => {
  document.body.hidden = true;
  releaseMedia();
});
window.addEventListener('pageshow', event => { if (event.persisted) lock(); });
enter(login).then(mount).catch(() => {
  const retry = document.createElement('button');
  retry.textContent = 'Could not open the gallery. Tap to try again.';
  retry.className = 'retry';
  retry.onclick = () => location.reload();
  document.body.replaceChildren(retry);
});
