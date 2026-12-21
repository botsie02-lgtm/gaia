// Standalone presentation prototype: deliberately no simulation imports.
export {};
type Asset={id:string;kind:string;atlas:string;path:string;width:number;height:number;frame:{x:number;y:number;w:number;h:number};anchor:{x:number;y:number};role:string;source:string;license:string};
type Atlas={id:string;path:string;width:number;height:number};
type Manifest={schemaVersion:number;tileSize:number;assets:Asset[];atlases:Atlas[]};
const get=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const status=get<HTMLParagraphElement>('status');
const root='/game/environment/';
const zoom=get<HTMLSelectElement>('zoom');
const showAnchors=get<HTMLInputElement>('anchors');
const scene=get<HTMLCanvasElement>('scene');
const compare=get<HTMLCanvasElement>('compare');
const gallery=get<HTMLDivElement>('gallery');
function context(c:HTMLCanvasElement){const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas 2D unavailable');ctx.imageSmoothingEnabled=false;return ctx;}
async function load(){
  const response=await fetch(root+'manifest.json');if(!response.ok)throw Error('Manifest HTTP '+response.status);
  const m=await response.json() as Manifest;if(m.schemaVersion!==1||m.tileSize!==16)throw Error('Unsupported manifest');
  const assets=new Map(m.assets.map(a=>[a.id,a]));const images=new Map<string,HTMLImageElement>();
  await Promise.all(m.atlases.map(async a=>{try{const im=new Image();im.src=root+a.path;await im.decode();if(im.naturalWidth!==a.width||im.naturalHeight!==a.height)throw Error('Atlas size mismatch');images.set(a.id,im);}catch{status.textContent='Some assets failed to load; magenta fallback in use.';}}));
  function draw(ctx:CanvasRenderingContext2D,id:string,x:number,y:number,anchor=false,size?:number){const a=assets.get('environment/'+id);const im=a&&images.get(a.atlas);if(!a||!im){ctx.fillStyle='#d94c92';ctx.fillRect(x,y,16,16);return;}const w=size??a.width,h=size??a.height;const px=x-(anchor?a.anchor.x:0),py=y-(anchor?a.anchor.y:0);ctx.drawImage(im,a.frame.x,a.frame.y,a.frame.w,a.frame.h,px,py,w,h);if(anchor&&showAnchors.checked){ctx.fillStyle='#ffe078';ctx.fillRect(x-1,y,3,1);ctx.fillRect(x,y-1,1,3);}}
  const terrain=(x:number,y:number)=>{if(x>=13&&x<=20&&y>=2&&y<=8){const sides=[];if(y===2)sides.push('north');if(y===8)sides.push('south');if(x===13)sides.push('west');if(x===20)sides.push('east');return sides.length?'shore-'+sides.join('-'):'water-'+(1+(x+y)%2);}const k=y===10||x===9&&y>5?'dirt':y===9&&x>12?'sand':x<3&&y>10?'stone':'grass';return k+'-'+(1+(x*13+y*7)%3);};
  const items:[string,number,number][]=[['oak',2,3],['pine',4,3],['oak',7,4],['pine',1,7],['berry-bush',5,4],['fern',3,6],['wildflowers',7,7],['boulder',3,9],['pebbles',2,10],['log-stack',11,8],['stump',6,9],['hearth-lit',10,11],['hearth-cold',12,12],['pine',19,11],['oak',21,13],['fern',18,12],['berry-bush',21,10],['wildflowers',14,11]];
  function render(){const z=Number(zoom.value);if(![1,2,3,4].includes(z))return;scene.width=24*16;scene.height=15*16;scene.style.width=scene.width*z+'px';scene.style.height=scene.height*z+'px';const ctx=context(scene);for(let y=0;y<15;y++)for(let x=0;x<24;x++)draw(ctx,terrain(x,y),x*16,y*16);
    for(let y=5;y<8;y++)for(let x=9;x<12;x++)draw(ctx,'structure-floor',x*16,y*16);
    const objects=[...items,['structure-wall-corner',9,5],['structure-wall-horizontal',10,5],['structure-wall-horizontal',11,5],['structure-wall-vertical',9,6],['structure-wall-vertical',11,6],['structure-doorway',10,7]] as [string,number,number][];
    objects.sort((a,b)=>a[2]-b[2]||a[1]-b[1]||a[0].localeCompare(b[0]));for(const [id,x,y] of objects)draw(ctx,id,x*16+8,y*16+15,true);
    compare.width=128;compare.height=64;compare.style.width=128*z+'px';compare.style.height=64*z+'px';const c=context(compare);['grass','dirt','sand','stone'].forEach((k,i)=>{draw(c,k+'-2',i*32,0,false,32);draw(c,k+'-32',i*32,32);});
  }
  for(const a of m.assets){const el=document.createElement('figure');const c=document.createElement('canvas');c.width=32;c.height=32;c.style.width='64px';c.style.height='64px';draw(context(c),a.id.slice(12),Math.floor((32-a.width)/2),Math.floor((32-a.height)/2));const label=document.createElement('figcaption');label.textContent=a.id.slice(12)+' · '+a.width+'×'+a.height;el.append(c,label);gallery.append(el);}
  zoom.addEventListener('change',render);showAnchors.addEventListener('change',render);render();if(images.size===m.atlases.length)status.textContent=m.assets.length+' original frames · '+images.size+' atlases loaded · nearest-neighbour';
}
load().catch(error=>{status.textContent='Preview unavailable: '+String(error);});
