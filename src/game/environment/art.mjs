// Original GAIA pixel designs. Pure deterministic integer rasterization, no dependencies.
export const palette = ['#315a43','#3d6949','#4a8051','#77a866','#283e35','#6f6549','#907451','#ac8a67','#c5ac7a','#dac395','#9e865e','#6c777a','#899393','#a3adb1','#cbd3cc','#49565a','#1f6170','#286e7e','#368899','#48a0b1','#8ac3c2','#1c2426','#674835','#987052','#bd9361','#e0b979','#f5d77b','#e78d4e','#b54c38','#536b3e','#8fbc70','#d5a9a3'];
const rgb = palette.map(c=>[parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),255]);
const hash=(x,y,s)=>((Math.imul(x+17,374761393)^Math.imul(y+31,668265263)^Math.imul(s+1,1274126177))>>>0);
function surface(w,h){const data=new Uint8Array(w*h*4);return {w,h,data};}
function painter(s){
  const p=(x,y,c)=>{if(x>=0&&y>=0&&x<s.w&&y<s.h)s.data.set(rgb[c],(y*s.w+x)*4);};
  const rect=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)p(i,j,c);};
  const oval=(x,y,w,h,c)=>{for(let j=0;j<h;j++)for(let i=0;i<w;i++)if(((2*i+1-w)/w)**2+((2*j+1-h)/h)**2<=1)p(x+i,y+j,c);};
  const poly=(points,c)=>{for(let y=0;y<s.h;y++)for(let x=0;x<s.w;x++){let inside=false;for(let i=0,j=points.length-1;i<points.length;j=i++){const [a,b]=points[i], [d,e]=points[j];if((b>y+.5)!=(e>y+.5)&&x+.5<(d-a)*(y+.5-b)/(e-b)+a)inside=!inside;}if(inside)p(x,y,c);}};
  return {p,rect,oval,poly};
}
const groundColors={grass:[1,0,2,3],dirt:[5,22,6,7],sand:[8,10,9,7],stone:[12,15,13,14],water:[16,17,18,19]};
function ground(kind,n,variant){const s=surface(n,n),{p,rect}=painter(s),c=groundColors[kind];rect(0,0,n,n,c[0]);
  for(let y=2;y<n-2;y++)for(let x=2;x<n-2;x++){const k=hash(x,y,variant+kind.length);if(k%43===0){p(x,y,c[1]);if(kind==='grass'){p(x,y-1,c[2]);p(x+1,y-2,c[3]);}else if(kind==='water'){rect(x-1,y,3,1,c[2]);}else{p(x+1,y,c[2]);}}else if(k%71===0)p(x,y,c[2]);}
  if(kind==='stone'){const q=variant%3;rect(4+q,6,4,1,c[1]);rect(7+q,7,1,3,c[1]);p(5+q,5,c[3]);}
  if(kind==='water'){rect(3+variant%3,4,4,1,c[2]);rect(10,11+variant%2,3,1,c[1]);}
  return s;
}
const shoreNames=['north','east','south','west','north-east','south-east','south-west','north-west'];
function shore(name){const s=ground('water',16,0),{p}=painter(s);const sides=name.split('-');const bend=[0,0,0,1,1,0,0,-1,-1,0,0,1,1,0,0,0];for(let y=0;y<16;y++)for(let x=0;x<16;x++){let d=99;for(const side of sides){const a=side==='north'?y:side==='south'?15-y:side==='west'?x:15-x;const b=side==='north'||side==='south'?x:y;d=Math.min(d,a-bend[b]);}if(d<=3)p(x,y,d===3?10:8);else if(d===4)p(x,y,18);else if(d===5)p(x,y,20);else if(d===6)p(x,y,17);}return s;}
const objectNames=['oak','pine','berry-bush','fern','wildflowers','boulder','pebbles','log-stack','stump','hearth-cold','hearth-lit'];
const structureNames=['floor','wall-horizontal','wall-vertical','wall-corner','doorway','roof'];
function object(name){const tall=name==='oak'||name==='pine';const s=surface(tall?24:16,tall?32:16);const {p,rect,oval,poly}=painter(s);const shadow=()=>oval(tall?4:2,tall?26:11,tall?19:13,tall?5:4,4);
  if(tall){shadow();rect(10,17,5,12,22);rect(10,18,2,10,23);if(name==='oak'){oval(1,5,23,21,4);oval(1,3,21,20,0);oval(3,2,16,16,2);oval(5,3,10,8,3);oval(10,12,12,10,1);oval(4,10,7,6,2);rect(6,5,4,2,30);p(14,7,3);p(5,13,3);}else{for(const [y,w] of [[14,22],[8,18],[2,12]]){poly([[12,y],[12+w/2,y+14],[12-w/2,y+14]],4);poly([[11,y],[11+w/2,y+12],[11-w/2,y+12]],0);poly([[11,y+1],[11,y+10],[12-w/2,y+10]],2);p(10,y+5,3);}}return s;}
  if(name==='berry-bush'){shadow();oval(1,4,14,10,0);oval(2,3,11,9,2);oval(3,3,7,5,3);for(const [x,y] of [[4,7],[9,5],[11,9],[6,10]]){p(x,y,28);p(x,y-1,31);}}
  else if(name==='fern'){shadow();rect(7,5,1,8,29);for(let i=0;i<4;i++){rect(2+i,4+i*2,5-i,1,2);rect(8,3+i*2,5-i,1,3);}p(7,3,30);}
  else if(name==='wildflowers'){for(const [x,y] of [[3,6],[8,3],[12,8]]){rect(x,y,1,13-y,2);rect(x-1,y,3,1,31);p(x,y-1,26);p(x+1,y+3,3);}}
  else if(name==='boulder'){shadow();poly([[2,10],[3,5],[7,2],[12,3],[15,9],[12,13],[4,13]],15);poly([[2,9],[4,4],[8,2],[12,4],[13,8],[8,9]],13);poly([[4,4],[8,2],[11,4],[7,6]],14);poly([[8,9],[13,8],[14,10],[11,12],[5,12]],11);}
  else if(name==='pebbles'){for(const [x,y,w] of [[2,8,5],[9,4,5],[8,11,4]]){oval(x,y,w,4,15);oval(x,y,w-1,3,13);p(x+1,y,14);}}
  else if(name==='log-stack'){shadow();for(const [x,y] of [[2,8],[5,5],[1,3]]){rect(x+2,y,9,5,22);rect(x+2,y,9,1,23);oval(x,y,5,5,24);oval(x+1,y+1,3,3,25);p(x+2,y+2,23);}}
  else if(name==='stump'){shadow();rect(5,5,7,8,22);rect(5,6,2,6,23);oval(4,2,9,7,24);oval(5,3,7,5,25);oval(7,4,3,3,23);p(8,5,25);}
  else if(name.startsWith('hearth')){shadow();oval(1,4,14,11,15);oval(3,6,10,7,21);for(const [x,y] of [[3,5],[7,4],[11,5],[12,9],[8,12],[3,10]]){oval(x-1,y,4,3,13);p(x,y,14);}rect(5,8,6,2,22);if(name==='hearth-lit'){poly([[5,11],[4,7],[7,8],[9,2],[12,8],[11,11]],28);poly([[6,10],[7,6],[9,8],[10,5],[11,10]],27);rect(8,8,2,2,26);}}
  return s;
}
function structure(name){const s=surface(16,16),{p,rect,poly}=painter(s);const wall=(x,y,w,h)=>{rect(x,y,w,h,22);rect(x,y,w,2,24);rect(x,y+2,1,h-2,23);for(let i=x+3;i<x+w-1;i+=4)rect(i,y+3,1,h-3,23);};
  if(name==='floor'){rect(0,0,16,16,23);for(let y=0;y<16;y+=4){rect(0,y,16,1,24);rect(0,y+3,16,1,22);p((y*3+5)%16,y+2,22);}}
  if(name==='wall-horizontal')wall(0,3,16,10);
  if(name==='wall-vertical')wall(5,0,6,16);
  if(name==='wall-corner'){wall(5,0,6,13);wall(5,3,11,10);}
  if(name==='doorway'){wall(0,3,4,10);wall(12,3,4,10);rect(0,3,16,2,24);rect(4,12,8,1,23);}
  if(name==='roof'){poly([[0,7],[8,0],[16,7],[16,16],[0,16]],22);poly([[0,7],[8,0],[8,15],[0,15]],6);poly([[8,0],[16,7],[16,15],[8,15]],5);for(let y=8;y<16;y+=3){rect(0,y,8,1,7);rect(8,y,8,1,10);}rect(7,3,2,12,24);}
  return s;
}
export function createLibrary(){
  const specs=[{id:'terrain',w:128,h:48,cell:16,items:[]},{id:'comparison',w:128,h:32,cell:32,items:[]},{id:'objects',w:192,h:96,cell:32,items:[]}];
  const add=(a,id,kind,s,anchor,role)=>a.items.push({id:'environment/'+id,kind,s,anchor,role});
  for(const kind of ['grass','dirt','sand','stone'])for(let i=0;i<3;i++)add(specs[0],kind+'-'+(i+1),'terrain',ground(kind,16,i),[0,0],kind==='grass'||kind==='dirt'?'terrain-view':'decorative');
  for(let i=0;i<2;i++)add(specs[0],'water-'+(i+1),'terrain',ground('water',16,i),[0,0],'terrain-view');
  for(const name of shoreNames)add(specs[0],'shore-'+name,'shore',shore(name),[0,0],'decorative');
  for(const kind of ['grass','dirt','sand','stone'])add(specs[1],kind+'-32','comparison',ground(kind,32,1),[0,0],'decorative');
  for(const name of objectNames){const s=object(name);add(specs[2],name,'object',s,[Math.floor(s.w/2),s.h===32?29:name==='wildflowers'?12:13],['boulder','log-stack','hearth-cold','hearth-lit'].includes(name)?'entity-view':'decorative');}
  for(const name of structureNames)add(specs[2],'structure-'+name,'structure',structure(name),[8,15],'decorative');
  const assets=[],atlases=[];for(const a of specs){const s=surface(a.w,a.h);a.items.forEach((item,i)=>{const x=i%(a.w/a.cell)*a.cell,y=Math.floor(i/(a.w/a.cell))*a.cell;for(let j=0;j<item.s.h;j++)s.data.set(item.s.data.subarray(j*item.s.w*4,(j+1)*item.s.w*4),((y+j)*s.w+x)*4);assets.push({id:item.id,kind:item.kind,atlas:a.id,path:a.id+'.png',width:item.s.w,height:item.s.h,frame:{x,y,w:item.s.w,h:item.s.h},anchor:{x:item.anchor[0],y:item.anchor[1]},role:item.role,source:'src/game/environment/art.mjs',license:'CC0-1.0'});});atlases.push({id:a.id,path:a.id+'.png',width:a.w,height:a.h,pixels:s.data});}
  return {manifest:{schemaVersion:1,tileSize:16,lighting:'north-west',assets,atlases:atlases.map(({pixels,...a})=>a)},atlases};
}
// RGBA PNG encoder, deterministic stored DEFLATE blocks, CRC32 and Adler32.
const u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
function crc(bytes){let c=~0;for(const b of bytes){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (~c)>>>0;}
function chunk(type,data){const bytes=[...type].map(c=>c.charCodeAt(0)).concat(Array.from(data));return [...u32(data.length),...bytes,...u32(crc(bytes))];}
export function encodePng(a){const raw=[];for(let y=0;y<a.height;y++){raw.push(0);for(const b of a.pixels.subarray(y*a.width*4,(y+1)*a.width*4))raw.push(b);}const z=[0x78,1];for(let i=0;i<raw.length;i+=65535){const n=Math.min(65535,raw.length-i);z.push(i+n===raw.length?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255);z.push(...raw.slice(i,i+n));}let x=1,y=0;for(const b of raw){x=(x+b)%65521;y=(y+x)%65521;}z.push(...u32((y<<16)|x));return Uint8Array.from([137,80,78,71,13,10,26,10,...chunk('IHDR',[...u32(a.width),...u32(a.height),8,6,0,0,0]),...chunk('IDAT',z),...chunk('IEND',[])]);}
