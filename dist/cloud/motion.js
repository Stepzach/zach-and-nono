// Measure before the route changes, then again after the new layout and scroll
// position are in place. Only the temporary, non-interactive prints move.
function measure({node,p,album,rank,button},top) {
  const rect=node.getBoundingClientRect();
  if(!rect.width || !rect.height)return;
  // The bounding box includes the tilt of a note or the back of a stack.
  // Recover the unrotated dimensions without losing the heart's parent scale.
  const transform=getComputedStyle(node).transform;
  let angle=0;
  if(transform && transform!=='none'){
    const m=new DOMMatrixReadOnly(transform);
    angle=Math.atan2(m.b,m.a);
  }
  const c=Math.cos(angle), s=Math.abs(Math.sin(angle)), d=c*c-s*s;
  const w=(rect.width*c-rect.height*s)/d, h=(rect.height*c-rect.width*s)/d;
  const x=rect.x+rect.width/2, y=rect.y+rect.height/2;
  const visible=y+rect.height/2>top && rect.y<innerHeight && x+rect.width/2>0 && rect.x<innerWidth;
  const z=button?Number(getComputedStyle(button).zIndex)||0:album?[3,1,2][rank]:0;
  return {id:p.id,album,rank,x,y,w,h,angle,z,opacity:button?.inert ? .21 : 1,visible};
}

function indexCards(cards){
  const byId=new Map(),stacks=new Map();
  for(const card of cards){
    if(!card)continue;
    if(!byId.has(card.id))byId.set(card.id,[]);
    byId.get(card.id).push(card);
    if(card.album && card.rank===0)stacks.set(card.album,card);
  }
  return {byId,stacks};
}

// A print without a visible cover tucks behind its own stack. Hidden search
// results instead fade in place. Don't fly through dozens of offscreen rows.
function endpoint(card,other,stacks,p,top){
  if(card?.visible)return card;
  const candidates=p.categories.map(name=>stacks.get(name)).filter(Boolean);
  const target=card || candidates.find(a=>a.visible) || candidates[0];
  let x=other.x,y=other.y,k=.82;
  if(target){
    x=target.x;
    if(target.visible){
      y=target.y;
      k=.84*Math.min(target.w/other.w,target.h/other.h);
    }else{
      y=target.y<top?top-other.h*.5:innerHeight+other.h*.5;
    }
  }
  return {...other,x,y,w:other.w*k,h:other.h*k,opacity:0,z:0};
}

// Scale uniformly, cropping the sides as a portrait becomes a square (or
// vice versa). The original photo and the lettering never get stretched.
function frames(node,p,a,b,notes){
  const ratio=notes?10/11:p.width/p.height;
  const width=Math.max(a.w,b.w,a.h*ratio,b.h*ratio);
  const height=width/ratio;
  Object.assign(node.style,{width:width+'px',height:height+'px'});
  const crop=!notes && (Math.abs(a.w/a.h-ratio)>.001 || Math.abs(b.w/b.h-ratio)>.001);
  function pose(box){
    const scale=Math.max(box.w/width,box.h/height);
    const x=box.x-width/2,y=box.y-height/2;
    const frame={transform:'translate3d('+x+'px,'+y+'px,0) rotate('+box.angle+'rad) scale('+scale+')'};
    if(crop){
      const dy=Math.max(0,50*(1-box.h/(height*scale))),dx=Math.max(0,50*(1-box.w/(width*scale)));
      frame.clipPath='inset('+dy+'% '+dx+'% round 6px)';
    }
    return frame;
  }
  return [{...pose(a),opacity:a.opacity},
    {opacity:a.opacity,offset:b.opacity===0 ? .62 : .12},
    {...pose(b),opacity:b.opacity}];
}

export function viewMotion({fields,notes,shell,stage,cloud,page,header,compact,reduce,signal,controls}){
  const heart=fields.map(({p,node})=>({p,button:node,node:node.children[0].children[0]}));
  let running;
  function stop(){
    if(running){
      const {layer,fade,animations}=running;
      running=null;
      fade.onfinish=fade.oncancel=null;
      for(const animation of animations)animation.cancel();
      layer.remove();
    }
    cloud.classList.remove('rearranging');
  }
  signal.addEventListener('abort',stop,{once:true});
  shell.addEventListener('scroll',()=>{
    if(running && Math.abs(shell.scrollTop-running.scroll)>1)stop();
  },{signal,passive:true});
  reduce.addEventListener('change',()=>{if(reduce.matches)stop()},{signal});
  function read(view,cards){
    const top=compact.matches?header.getBoundingClientRect().bottom:0;
    return indexCards((view?cards:heart).map(card=>measure(card,top)));
  }
  function capture(view,cards){
    if(reduce.matches || !shell.animate || !shell.cloneNode || !heart.length)return null;
    // On a rapid second switch pick the prints up mid-flight.
    let start;
    if(running){
      const current=[];
      for(const {animation,a,b} of running.tracks){
        const t=animation.effect?.getComputedTiming().progress ?? 1;
        const mix=key=>a[key]+(b[key]-a[key])*t;
        const opacity=mix('opacity');
        if(opacity>.08)current.push({id:a.id,x:mix('x'),y:mix('y'),w:mix('w'),h:mix('h'),
          angle:mix('angle'),z:t>.5?b.z:a.z,opacity,visible:true});
      }
      if(current.length)start=indexCards(current);
      stop();
    }
    start??=read(view,cards);
    cloud.classList.add('rearranging');
    return start;
  }
  function play(start,view,cards){
    const end=read(view,cards);
    const layer=document.createElement('div');
    layer.className='view-motion';
    layer.inert=true;
    layer.setAttribute('aria-hidden','true');
    const top=compact.matches?header.getBoundingClientRect().bottom:0;
    if(top)layer.style.clipPath='inset('+top+'px 0 0)';
    const jobs=[];
    for(const {p,node} of heart){
      const sources=start.byId.get(p.id)||[],targets=end.byId.get(p.id)||[];
      // One photo can be a cover in two or three different albums.
      for(let i=0;i<Math.max(sources.length,targets.length);i++){
        const from=sources[i]||sources[0],to=targets[i]||targets[0];
        if(!from?.visible && !to?.visible)continue;
        const a=endpoint(from,to,start.stacks,p,top);
        const b=endpoint(to,from,end.stacks,p,top);
        jobs.push({node,p,a,b});
      }
    }
    if(!jobs.length){stop();return}
    // Prioritise visible covers and final positions as the library grows.
    const priority=({a,b})=>Number(!!b.opacity)*2+Number(!!a.opacity)+Number(!!(a.album||b.album))*4;
    jobs.sort((a,b)=>priority(b)-priority(a));
    const tracks=[],animations=[];
    const duration=notes?575:625;
    for(const {node,p,a,b} of jobs.slice(0,120)){
      const clone=node.cloneNode(notes);
      if(!notes){clone.alt='';clone.loading='eager'}
      clone.style.zIndex=String((a.album||b.album?2000*(a.album?a.z:b.z):0)+Math.max(a.z,b.z));
      const keys=frames(clone,p,a,b,notes);
      const delay=Math.min(1,Math.max(0,b.y/innerHeight)) * 48;
      layer.append(clone);
      tracks.push({clone,a,b,keys,delay});
    }
    shell.append(layer);
    for(const track of tracks){
      track.animation=track.clone.animate(track.keys,{
        duration:duration-125,delay:track.delay,easing:'cubic-bezier(.32,.02,.19,1)',fill:'both'
      });
      animations.push(track.animation);
    }
    // Let the paper settle before revealing album names, counts and search.
    for(const target of view?[page]:[stage,...controls]){
      animations.push(target.animate([{opacity:0},{opacity:0,offset:.55},{opacity:1,offset:.87},{opacity:1}],
        {duration,fill:'both'}));
    }
    const fade=layer.animate([{opacity:1},{opacity:1,offset:.85},{opacity:0}],{duration,fill:'both'});
    animations.push(fade);
    running={layer,fade,tracks,animations,scroll:shell.scrollTop,w:innerWidth,h:innerHeight};
    fade.onfinish=fade.oncancel=stop;
  }
  function checkSize(){
    if(running && (innerWidth!==running.w || innerHeight!==running.h))stop();
  }
  return {capture,play,stop,checkSize};
}
