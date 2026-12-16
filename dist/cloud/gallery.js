'use strict';
(async () => {
  // Use the same source of truth as the original heart gallery.
  const response = await fetch('../albums.json');
  if (!response.ok) throw new Error('Could not load the photo archive');
  const archive = (await response.json()).filter(a=>a.photos?.length);
  const notes = {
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
  "56b27d9c0c19aadb": "‘I Miss You’ plays beneath a black-and-white portrait of a smiling man.",
  "1a40e45fdb90e3fc": "‘Tokyo Rain’ by Loaded Honey is paused beneath artwork of two people kissing.",
  "f96867849388272c": "‘Try and Love Again’ by Eagles plays beneath palm trees at sunset.",
  "b8c82a66043f9d19": "‘Little by Little’ by The Marías plays beneath red artwork featuring a swan.",
  "84e385a46cd2e581": "Dancers appear behind the playback controls for ‘Talk It Over’ by Leon Bridges.",
  "d94cdfd41ca5c755": "A black-and-white group portrait accompanies ‘Mean It In The Morning’ by Loyle Carner.",
  "99bca2f707d0c763": "Five colourful silhouettes appear above ‘Siesta Freestyle’ by Lewis OfMan.",
  "ddcdde8b8ddfdae1": "‘In Your Arms’ by Loaded Honey plays beneath a close-up of a kiss.",
  "7788e22d763342bf": "A Yuji Ohno track plays beneath brown Japanese lettering on white.",
  "e0e180925803a24d": "‘Tell Me Why’ is paused beneath two studio photos on a black cover.",
  "957a036516ba5d67": "‘Distant Lover’ by Marvin Gaye plays beneath a red-bordered concert photograph.",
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
  "5f12cb2a7a9acfcd": "A colourful painting of boats and palm trees held up against the wall.",
  "da8a75cb3d1a5f29": "Getting home safely. Pink and cream chat bubbles over a photograph of us.",
  "e633df88e17a5f77": "Where to meet. Pink and cream chat bubbles over a photograph of us.",
  "a1c53a407d7c98b0": "I can hear you say it. Pink and cream chat bubbles over a photograph of us.",
  "8847ed5e498fe807": "The boyfriend requirements. Pink and cream chat bubbles over a photograph of us.",
  "7cf04a2ce915f498": "A name on WhatsApp. Pink and cream chat bubbles over a photograph of us.",
  "6abd54746294f263": "Feeling safe together. Pink and cream chat bubbles over a photograph of us.",
  "0147aa3a64e0e3aa": "Five weeks apart. Pink and cream chat bubbles over a photograph of us.",
  "9d302f30ead9b617": "Miss you too. Pink and cream chat bubbles over a photograph of us.",
  "a81f90e1c6bc89d7": "An evening of Codenames. Pink and cream chat bubbles over a photograph of us.",
  "fda2ba05702fe6d3": "A poem for Noémie, dated 19 July, over a photograph of us.",
  "2acceb30555c0907": "Madelaine Charlie. Pink and cream chat bubbles over a photograph of us.",
  "920617306883dc43": "What makes a relationship. Pink and cream chat bubbles over a photograph of us.",
  "4c9f8bf81e2c65c0": "Meeting the train. Pink and cream chat bubbles over a photograph of us."
};
  const initial = ["95b27c1ff6c055fa","c6f722b57e6a7da8","c6bb86e334006dad","5db9d9ec1b30a1b1","5c79383fbe83433c","ed7fdcb9816e05eb","603565dab4ea88ac","2671ed749dde0ebe","884f986394281771","3620830d979ca649","a76c256de07825e2","ef60cf8fba98f72f","bbf2c5c3569149ee","9d86d907c1c4466e","1ada14d800841e0f","0bc346432b17a94b","cf8b5bca83448b0a","d8e36aa2ce359a2e","d5c652575f8ab37f","f9ec075a39b9dfcd","97e1ae248945e39a","66506a1bb08f8462","5a4e4a7324b2d0a2","e1e6c959d3fea3be","282c6a2835d81fd2","b1ae411b9d66bdd9","4994e0c7da5ccbc5","30654ccafc6cd367","0c9cb58c8b522944","907dd87ae570b476","c10699619c68db77","b715c40c7b77d3ad","b67929c3f3c64f39","016a97eef993dfd8","9af1a94e090b098f","5bd7606b014df508","117bd58f2a5fe57b","0dad98b90ae9dca6","43690cbb8f2a3a2c","d555a20f624c2337","8bfe8fd74de08893","125649a96ce03ae6","16b87329242b3147","df8c1f33c584e03b","f96c0e5650530193","d148c7febef3283c","b39b6d8241e4458d","b860aa255d6dcd24","63c914fbe88c6dcf","2dc01f9967edfbab","db303b41cd6df536","cb31f85354c101b7","15959fab536b46a8","a8e32ba3d8c0de7a","1d99d66a3718a677","5ec5fb1aea69423d","4407ba46d026a6f5","6495959b450d585c","7c568ca81d6867a0","e90f4d2736e9a251","01dfc2c374470f75","56b27d9c0c19aadb","1a40e45fdb90e3fc","f96867849388272c","b8c82a66043f9d19","84e385a46cd2e581","d94cdfd41ca5c755","99bca2f707d0c763","ddcdde8b8ddfdae1","7788e22d763342bf","e0e180925803a24d","957a036516ba5d67","b674161183eed639","7157ddab14bf736c","4950bb36c30ce7e1","3a70961d66971fd8","c2295678e4494e0f","29639eeb6ff13391","3dfb3b369d1e55e9","45919add553bbfb0","80373339fbccf9d3","3769dd73fdf1fc3c","af89c74f7824cc63","0c9c31b0edcc5896","2d93e21fa7b12383","4ca9069a9671bb2d","5dfd032777135690","e5e6e91274aceba2","550f1e199beacd0f","6a7c2f4868b1770c","87209687f6b33cc2","72ba972c0e3c7d0f","fb89b516bbe78ad9","3d23aed272a1b1a8","a79fdb4b7951f246","bc29c63302963605","047c1372a62e1dfb","c428b9f859b0bafa","5c938fcb13332646","5f12cb2a7a9acfcd","da8a75cb3d1a5f29","e633df88e17a5f77","a1c53a407d7c98b0","8847ed5e498fe807","7cf04a2ce915f498","6abd54746294f263","0147aa3a64e0e3aa","9d302f30ead9b617","a81f90e1c6bc89d7","fda2ba05702fe6d3","2acceb30555c0907","920617306883dc43","4c9f8bf81e2c65c0"];
  const knownAlbums = ["Exploring London with Nono","Food with Nono","Goofy Nono","Me and Nono","Music with Nono","My Beautiful Nono","Nono's Outfits","The day I fell in love","At home with Nono","Our messages"];
  const originalIndex = a => knownAlbums.indexOf(a.name);
  for (const a of archive) {
    for (const photo of a.photos) {
      photo.year = Number(photo.year || a.year || 2026);
      photo.recent = photo.recent ?? (!!photo.sourceSha256 || !initial.includes(photo.id));
      photo.caption ||= '';
      photo.alt ||= notes[photo.id] || photo.caption || a.name;
      photo.src = '../' + photo.src;
      photo.full = '../' + photo.full;
    }
  }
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
  const strings = {
    en:{
      archive:'Photo archive', new:'View new photos', start:'A collection of our best moments',
      choose:'Choose a photo, a year or a category.', cloud:'Image Cloud', grid:'Accessible View',
      albums:'Albums', about:'About the Image Cloud', original:'Original Gallery',
      latest:'New', rand:'Random', years:'Years', categories:'Categories', copy:'Copy link',
      copied:'Link copied', access:'Share this view of the gallery.', back:'Back to cloud', share:'Share',
      show:'View photos', close:'Close', enlarge:'Enlarge', filter:'Filters', all:'All photos',
      helpTitle:'Exploring the photos', still:'A still view', count:'photos', reset:'Show all photos',
      help:'Choose a year or a category to bring those photos forward. Select it again or click the background to see the whole collection. Random picks five photos each time.',
      zoom:'Open a photo, then tap it again to enlarge it. Swipe or use the left and right arrow keys to move through your selection. Tap the background or press Escape to go back.',
      read:'Accessible View shows all 113 images in a grid. Open Albums to read the original notes alongside the photos.',
      language:'Voir en français'
    },
    fr:{
      archive:'Archives photos',new:'Voir les nouveautés',start:'Nos meilleurs moments',
      choose:'Choisis une photo, une année ou une catégorie.',cloud:'Nuage de photos',grid:'Vue accessible',
      albums:'Albums',about:'À propos du nuage',original:'Galerie originale',latest:'Récent',rand:'Au hasard',
      years:'Années',categories:'Catégories',copy:'Copier le lien',copied:'Lien copié',access:'Partage cette vue de la galerie.',
      back:'Retour au nuage',share:'Partager',show:'Voir les photos',close:'Fermer',enlarge:'Agrandir',filter:'Filtres',
      all:'Toutes les photos',helpTitle:'Explorer les photos',still:'Une vue fixe',count:'photos',reset:'Afficher toutes les photos',
      help:'Choisis une année ou une catégorie pour faire ressortir les photos correspondantes. Sélectionne-la à nouveau ou touche le fond pour tout afficher. « Au hasard » choisit cinq photos à chaque fois.',
      zoom:'Ouvre une photo et touche-la à nouveau pour l’agrandir. Balaye l’écran ou utilise les flèches gauche et droite pour parcourir ta sélection. Touche le fond ou appuie sur Échap pour revenir.',
      read:'La vue accessible présente les 113 images dans une grille. Ouvre les albums pour lire les textes originaux.',
      language:'View in English'
    }
  };
  const french = ['À Londres avec Nono','À table avec Nono','Les folies de Nono','Nono et moi','Musique avec Nono','Ma belle Nono','Les tenues de Nono','Le jour où je suis tombé amoureux','À la maison avec Nono','Nos messages'];
  const shortNames = {
    en:['Exploring London','Food','Goofy Nono','Me and Nono','Music','My Beautiful Nono','Nono’s Outfits','The day I fell in love','At home','Our messages'],
    fr:['À Londres','À table','Les folies de Nono','Nono et moi','Musique','Ma belle Nono','Les tenues','Le premier rendez-vous','À la maison','Nos messages']
  };
  const knownSlugs = ['london','food','goofy','us','music','beautiful','outfits','first-date','home','messages'];
  const slugs = archive.map((a,i) => knownSlugs[originalIndex(a)] || 'album-'+i);
  let lang = 'en';
  try { if (localStorage.getItem('zn-language')==='fr') lang='fr'; } catch {}
  const t = k => strings[lang][k];
  const title = i => lang === 'fr' ? (french[originalIndex(archive[i])] || archive[i].name) : archive[i].name.replace("'",'’');
  const label = i => shortNames[lang][originalIndex(archive[i])] || title(i);
  const order = () => archive.map((a,i)=>i).sort((a,b)=>label(a).localeCompare(label(b),lang));
  const photos = archive.flatMap((a,album) => a.photos.map(p=>({...p,album})));
  const years = [...new Set(photos.map(p=>p.year))].sort();
  const caption = p => [p.caption,title(p.album),p.year].filter(Boolean).join(', ');
  let filter='', selection=photos, randomSet=[], gridFilter='', view='', active=null, enlarged=false, previous=null, anchor=null;
  const cloud=el('photos'), viewer=el('viewer'), page=el('page'), content=el('content');
  const nav=el('links'), categoryNav=el('categories');
  function stopIntro(){el('intro').hidden=true;}
  if(reduce.matches)stopIntro();
  if(location.hash) stopIntro();
  document.addEventListener('pointerdown',stopIntro,{once:true});
  document.addEventListener('keydown',stopIntro,{once:true});
  document.addEventListener('wheel',stopIntro,{once:true});
  el('intro').addEventListener('animationend',stopIntro);

  // A fixed starting composition keeps the couple and the different albums in view.
  // Each portrait drifts independently, with the rest of the archive layered behind it.
  const anchors=[
    [0,.078,.115],[3,.316,.153],[43,.50,.103],[95,.756,.136],[2,.916,.112],
    [15,.165,.295],[60,.39,.31],[81,.616,.244],[28,.824,.316],
    [6,.075,.483],[74,.258,.4],[45,.517,.487],[30,.715,.478],[75,.935,.445],
    [12,.16,.631],[83,.384,.558],[96,.586,.708],[58,.804,.665],
    [5,.077,.803],[73,.255,.852],[44,.43,.824],[82,.688,.877],[41,.915,.865],
    [42,.323,.702],[9,.657,.557],[59,.56,.887],[80,.861,.524],[34,.213,.166],
    [72,.477,.678],[84,.785,.178]
  ];
  const chosen=new Map(anchors.map(([i,x,y],rank)=>[i,{x,y,rank}]));
  function rng(seed){
    return () => { seed = (Math.imul(1664525,seed)+1013904223)>>>0; return seed/4294967296; };
  }
  const rand=rng(777);
  const frac = x=>x-Math.floor(x);
  const fields=photos.map((p,i)=>{
    const node=make('button',null,'photo');
    const layer=make('span',null,'drift'), img=make('img');
    img.alt=p.alt;img.draggable=false;img.width=p.width;img.height=p.height;
    img.decoding='async';img.fetchPriority=chosen.has(initial.indexOf(p.id))?'high':'auto';img.src=p.src;
    layer.append(img);node.append(layer);
    node.style.setProperty('--ratio',p.width+'/'+p.height);
    node.style.setProperty('--dur',(12+rand()*15)+'s');
    node.style.setProperty('--delay',(-rand()*30)+'s');
    node.addEventListener('click',()=>openPhoto(p,node));
    return {p,i,node,point:chosen.get(initial.indexOf(p.id)),x:frac(.31+i*.754877666),y:frac(.55+i*.569840296),dx:rand()*2-1,dy:rand()*2-1,depth:Math.round(rand()*95)};
  });
  fields.sort((a,b)=>(b.point?1:0)-(a.point?1:0)).forEach(f=>cloud.append(f.node));
  function layout(){
    const W=innerWidth,H=innerHeight;
    const phone=compact.matches&&W<=600, tablet=compact.matches&&!phone;
    const large=W>1480&&H>920;
    const base=phone?clamp(W*.208,63,88):tablet?clamp(W*.098,62,92):large?clamp(W*.074,112,142):clamp(W*.075,83,104);
    const cy=phone?H*.49:tablet?H*.475:H*.49;
    const cx=W*.5;
    const fieldW=phone?W*.97:tablet?W*.86:Math.min(W*(large?.636:.69), W-2*(categoryNav.offsetWidth+(W<=1130?41:55)),H*1.53);
    const fieldH=phone?H*.79:tablet?H*.73:Math.min(H*.765,W*.54,large?H*.675:820);
    const height=Math.max(125,fieldH);
    const width=Math.max(180,fieldW);
    const isYear=years.some(y=>filter===String(y)) && selection.length===photos.length;
    const filtered=Boolean(filter)&&!isYear&&selection.length>0;
    cloud.classList.toggle('filtered',filtered);
    const spotlight = filtered ? arrangeSelection(width,height,selection,base,phone) : null;
    for(const f of fields){
      const {node,p,i,point,depth,dx,dy}=f;
      const ratio=p.width/p.height;
      const iw=base*(ratio>1.05?1.11:ratio<.57?.85:1);
      const ih=iw/ratio;
      let x=point?point.x:.024+f.x*.952;
      let y=point?point.y:.038+f.y*.924;
      let z=point?135+point.rank:depth, scale=1;
      if(isYear){
        x=.02+.96*frac(f.x+.22);
        y=.02+.96*frac(f.y+.61);
        z=(i*59)%photos.length+1;
        scale=1.06;
      }
      let px=cx+(x-.5)*(width-iw*.68), py=cy+(y-.5)*(height-ih*.68);
      if(!phone&&!isYear&&point){
        px=cx+(x-.5)*(width-iw*.27);
        py=cy+(y-.5)*(height-ih*.32);
      }
      const slot=spotlight?.get(p);
      if(slot){px=cx+slot.x;py=cy+slot.y;scale=slot.w/iw}
      const canOpen=!filtered||!!slot;
      node.classList.toggle('front',!!slot);
      node.inert=!canOpen;
      node.setAttribute('aria-hidden',String(!canOpen));
      node.tabIndex=canOpen?0:-1;
      node.style.setProperty('--w',iw+'px');
      node.style.setProperty('--dx',dx*(slot?7:phone?10:21)+'px');
      node.style.setProperty('--dy',dy*(slot?8:phone?16:23)+'px');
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
  function translate(){
    document.documentElement.lang=lang;
    all('[data-i]').forEach(n=>n.textContent=t(n.dataset.i));
    el('lang').textContent=lang==='en'?'FR':'EN';
    el('lang').lang=lang==='en'?'fr':'en';
    el('lang').setAttribute('aria-label',t('language'));
    for (const [id,key] of Object.entries({years:'years',categories:'categories',share:'share',cloud:'cloud',dismiss:'close',zoom:'enlarge',compact:'filter'}))el(id).setAttribute('aria-label',t(key));
    el('years').replaceChildren(...years.map(y=>filterButton(y,y)));
    categoryNav.replaceChildren(filterButton('random',t('rand')),...order().map(i=>filterButton(slugs[i],label(i))));
    for(const f of fields)f.node.setAttribute('aria-label',caption(f.p)+' — '+f.p.alt);
    markFilter();
  }
  function markFilter(){
    all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.filter===filter)));
    all('[data-menu]').forEach(b=>b.classList.toggle('selected',!!el(b.dataset.menu).querySelector('[aria-pressed=true]')&&filter!=='random'));
  }
  function choose(value){
    filter=value;
    if(value==='random'){
      const pool=photos.length>=10 ? photos.filter(p=>!randomSet.includes(p)) : [...photos];
      randomSet=[];
      while(randomSet.length<5 && pool.length)randomSet.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
      selection=randomSet;
    }else if(value==='new') selection=photos.filter(p=>p.recent);
    else if(slugs.includes(value)) selection=photos.filter(p=>slugs[p.album]===value);
    else if(value) selection=photos.filter(p=>String(p.year)===value);
    else selection=photos;
    markFilter();layout();
    el('status').textContent=selection.length+' '+t('count');
    el('new').setAttribute('aria-label',filter==='new'?t('reset'):t('new'));
  }
  function positionPhoto(){
    if(!active)return;
    const W=innerWidth,H=innerHeight;
    const ratio=active.width/active.height;
    const small=compact.matches||!!view;
    const pad=small?18:Math.max(85,W*.13);
    const heightCap=Math.min(H-144,H*(enlarged?.78:small?.65:.47));
    const widthCap=Math.min(W-2*pad,W*(enlarged?.93:small?.78:.44));
    const w=Math.max(1,Math.min(widthCap,heightCap*ratio));
    const h=w/ratio;
    const x=small||enlarged?W/2:clamp(anchor.x,pad+w/2,W-pad-w/2);
    const y=small||enlarged?H*.48:clamp(anchor.y,55+h/2,H-h/2-114);
    const figure=viewer.querySelector('figure');
    figure.style.setProperty('--frame',active.width+'/'+active.height);
    figure.style.setProperty('--width',w+'px');
    figure.style.setProperty('--left',x+'px');
    figure.style.setProperty('--top-img',y+'px');
    viewer.classList.toggle('big',enlarged);
    el('zoom').setAttribute('aria-label',enlarged?t('close'):t('enlarge'));
  }
  function openPhoto(p,source,step=false){
    if(!step){
      previous=source;
      const box=source.querySelector('img').getBoundingClientRect();
      anchor={x:box.x+box.width/2,y:box.y+box.height/2,w:box.width};
      enlarged=false;
    }
    active=p;stopIntro();closeMenu();
    const large=el('large');
    large.classList.remove('ready');
    el('preview').src=p.src;el('preview').alt=p.alt;
    large.onload=()=>{if(active===p)large.classList.add('ready')};
    large.src=p.full;
    el('caption').textContent=caption(p);
    viewer.hidden=false;
    document.body.classList.add('viewing');
    positionPhoto();
    if(!reduce.matches&&!step){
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
  function closePhoto(restore=true){
    if(!active)return;
    active=null;viewer.hidden=true;enlarged=false;
    document.body.classList.remove('viewing');
    if(restore&&previous?.isConnected)previous.focus({preventScroll:true});
  }
  function move(step){
    const list=view==='grid'?gridPhotos():selection;
    if(!list.includes(active)||list.length<2)return;
    openPhoto(list[(list.indexOf(active)+step+list.length)%list.length],null,true);
  }
  let swipe=null,justSwiped=false;
  viewer.addEventListener('pointerdown',e=>{swipe=[e.clientX,e.clientY];justSwiped=false;});
  viewer.addEventListener('pointercancel',()=>{swipe=null;justSwiped=false});
  viewer.addEventListener('pointerup',e=>{
    if(!swipe)return;
    const x=e.clientX-swipe[0],y=e.clientY-swipe[1];swipe=null;
    if(Math.abs(x)>45&&Math.abs(x)>Math.abs(y)){justSwiped=true;move(x<0?1:-1)}
    else if(y>65&&Math.abs(x)<y){justSwiped=true;closePhoto()}
  });
  viewer.addEventListener('click',e=>{
    if(justSwiped){justSwiped=false;return}
    if(e.target.closest('#zoom')){
      if(enlarged)closePhoto();
      else{enlarged=true;positionPhoto()}
    }else if(!e.target.closest('figcaption'))closePhoto();
  });
  function closeMenu(){
    all('.rail.open,#links.open').forEach(n=>n.classList.remove('open'));
    all('[data-menu],#menu,#share').forEach(n=>n.setAttribute('aria-expanded','false'));
    el('scrim').hidden=el('sharebox').hidden=true;
  }
  function toggleMenu(key,btn){
    const open=!el(key).classList.contains('open');
    closeMenu();closePhoto(false);
    if(!open)return;
    el(key).classList.add('open');
    btn.setAttribute('aria-expanded','true');
    el('scrim').hidden=key==='links';
  }
  // Keep open filters and photo controls in sync with browser navigation.
  window.addEventListener('pageshow',event=>{if(event.persisted){closeMenu();layout();positionPhoto()}});
  el('menu').onclick=()=>toggleMenu('links',el('menu'));
  all('[data-menu]').forEach(b=>b.onclick=()=>toggleMenu(b.dataset.menu,b));
  el('scrim').onclick=closeMenu;
  el('lang').onclick=()=>{
    lang=lang==='en'?'fr':'en';
    try{localStorage.setItem('zn-language',lang)}catch{}
    translate();layout();
    if(view)renderPage(false);
    if(active)el('caption').textContent=caption(active);
  };
  el('share').onclick=()=>{
    el('copy').textContent=t('copy');
    el('sharebox').hidden=!el('sharebox').hidden;
    el('share').setAttribute('aria-expanded',String(!el('sharebox').hidden));
  };
  el('copy').onclick=async()=>{
    try{
      await navigator.clipboard.writeText(location.href);
      el('copy').textContent=t('copied');
      setTimeout(()=>{ if(!el('sharebox').hidden)closeMenu() },1400);
    }catch{window.prompt(t('copy'),location.href)}
  };
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('#sharebox,#share')&&!el('sharebox').hidden){
      el('sharebox').hidden=true;el('share').setAttribute('aria-expanded','false');
    }
  });
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      if(active)closePhoto();
      else if(document.querySelector('.open')||!el('sharebox').hidden)closeMenu();
      else go('');
      return;
    }
    if(!active)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();move(e.key==='ArrowRight'?1:-1)}
    if(e.key==='Tab'){e.preventDefault();(document.activeElement===el('zoom')?el('dismiss'):el('zoom')).focus()}
  });

  function gridPhotos(){return photos.filter(p=>!gridFilter||slugs[p.album]===gridFilter)}
  function showGrid(){
    const bar=make('div',null,'gridbar');
    const grid=make('div',null,'grid');
    for(const i of [-1,...order()]){
      const k=i===-1?'':slugs[i];
      const b=make('button',i===-1?t('all'):label(i));
      b.setAttribute('aria-pressed',String(gridFilter===k));
      b.onclick=()=>{gridFilter=k;paint();b.focus()};
      bar.append(b);
    }
    function paint(){
      for(const [j,k] of ['',...order().map(i=>slugs[i])].entries())bar.children[j].setAttribute('aria-pressed',String(k===gridFilter));
      grid.replaceChildren();
      for(const p of gridPhotos()){
        const b=make('button'),img=make('img');
        img.alt=p.alt;img.loading='lazy';img.src=p.src;
        b.append(img,make('span',caption(p)));b.onclick=()=>openPhoto(p,b);
        grid.append(b);
      }
    }
    paint();content.append(bar,grid);
  }
  function albumLink(i){
    const a=make('a',t('show')+' ('+archive[i].photos.length+')');
    a.href='#'+slugs[i];return a;
  }
  function showAlbums(){
    for(const [i,a] of archive.entries()){
      const row=make('article',null,'story');
      const p=a.photos.find(p=>p.id===a.leadPhotoId)||a.photos[0];
      const link=make('a');link.href='#'+slugs[i];
      const img=make('img');img.alt=p.alt;img.loading='lazy';img.src=p.src;link.append(img);
      const text=make('div');text.append(make('h3',title(i)));
      for(const para of a.paragraphs||[a.subtitle]){
        if(!para)continue;
        const n=make('p',para);n.lang='en';text.append(n);
      }
      text.append(albumLink(i));row.append(link,text);content.append(row);
    }
  }
  function renderPage(reset=true){
    el('page-title').textContent=t(view);
    content.replaceChildren();content.className=view==='about'?'about':'';
    if(view==='grid')showGrid();
    if(view==='albums')showAlbums();
    if(view==='about'){
      content.append(make('h3',t('helpTitle')),make('p',t('help')),make('p',t('zoom')),make('h3',t('still')),make('p',t('read').replace('113',photos.length)));
      const a=make('a',t('grid'));a.href='#grid';content.append(a);
    }
    if(reset){page.scrollTop=0;page.focus({preventScroll:true})}
  }
  function refresh(){
    closePhoto(false);closeMenu();
    let key=location.hash.slice(1);
    if(key)stopIntro();
    view=['grid','albums','about'].includes(key)?key:'';
    document.body.classList.toggle('reading',!!view);
    page.hidden=!view;
    el('cloud').inert=!!view;
    if(view){
      gridFilter='';renderPage();
    }else{
      content.replaceChildren();
      choose(['new','random',...slugs,...years.map(String)].includes(key)?key:'');
    }
  }
  function go(key){
    if(location.hash.slice(1)===key)refresh();
    else location.hash=key;
  }
  window.addEventListener('hashchange',refresh);
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-filter]');
    if(b){
      const val=b.dataset.filter;
      go(val===filter&&val!=='random'?'':val);
      return;
    }
    if(e.target.closest('[data-home]')){e.preventDefault();go('');return}
    if(e.target.closest('#links a'))closeMenu();
    if(e.target===cloud||e.target===el('cloud'))go('');
  });
  let frame;
  window.addEventListener('resize',()=>{
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{layout();positionPhoto()});
  });
  compact.addEventListener('change',closeMenu);
  translate();refresh();
})().catch(error => {
  console.error(error);
  const notice = document.createElement('a');
  notice.href = '../';
  notice.textContent = 'Open the original gallery';
  notice.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);text-decoration:underline';
  document.getElementById('cloud').replaceChildren(notice);
});
