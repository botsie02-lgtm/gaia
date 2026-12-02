// Original deterministic indexed PNG generator. No dependencies or copied assets.
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
const paletteData=[
  {
    "id": "characters/river-wanderer",
    "label": "River wanderer",
    "file": "river-wanderer.png",
    "colors": [
      "#000000",
      "#1c2426",
      "#463327",
      "#684b35",
      "#c18b61",
      "#e7b789",
      "#1f6170",
      "#438b90",
      "#c2a36b",
      "#6f6549",
      "#39484a",
      "#79888a",
      "#f5d77b",
      "#d2d8c8",
      "#48a0b1",
      "#ac8a67"
    ]
  },
  {
    "id": "characters/ochre-forager",
    "label": "Ochre forager",
    "file": "ochre-forager.png",
    "colors": [
      "#000000",
      "#1c2426",
      "#3b2927",
      "#765043",
      "#885b42",
      "#ba8058",
      "#874b36",
      "#c17b4a",
      "#d7b36b",
      "#736649",
      "#494054",
      "#8d8890",
      "#f5d77b",
      "#d2d8c8",
      "#48a0b1",
      "#ac8a67"
    ]
  }
];
const specs={"idle":[500,500],"walk":[120,120,120,120],"run":[80,80,80,80],"sit":[180,400,500],"rest":[450,450,450],"eat":[180,180,240,300],"drink":[160,180,260,300],"pickup":[150,180,150,200],"carry":[120,120,120,120],"aim":[180,200,400],"throw":[140,100,70,130,260]};
const directions=["south","west","east","north"];
function pixels(action,dir,i,variant){
 const a=new Uint8Array(16*24);
 const rect=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let k=x;k<x+w;k++){if(k<0||k>=16||j<0||j>=24)throw Error("frame clipping "+action+" "+dir);a[j*16+k]=c;}};
 const side=dir==="east"||dir==="west", back=dir==="north";
 const gait=["walk","run","carry"].includes(action);
 const sitting=action==="rest"||action==="sit"&&i>0;
 const bend=action==="pickup"&&i===1;
 const bob=sitting?4:bend?3:gait?(i%2===0?0:1):action==="idle"?i:0;
 const y=3+bob+((action==='rest'&&i===1)||(action==='sit'&&i===2)?1:0), t=10+bob;
 // Feet and trousers: all poses share the fixed ground contact baseline.
 if(sitting){rect(4,19,8,4,1);rect(5,19,6,2,10);rect(4,21,3,2,9);rect(9,21,3,2,9);}
 else if(side){const stride=gait?[2,0,-2,0][i]:0;rect(6-stride,17+bob,3,6-bob,1);rect(7+stride,17+bob,3,6-bob,1);rect(7-stride,18+bob,1,4-bob,10);rect(8+stride,18+bob,1,4-bob,11);rect(5-stride,22,4,1,1);rect(7+stride,22,4,1,1);}
 else{const lift=gait?(action==="run"?3:2):0;const l=gait&&i===1?lift:0,r=gait&&i===3?lift:0;rect(4,17+bob,4,6-bob-l,1);rect(8,17+bob,4,6-bob-r,1);rect(5,18+bob,2,4-bob-l,10);rect(9,18+bob,2,4-bob-r,11);rect(4,22-l,4,1,9);rect(8,22-r,4,1,9);}
 // Torso, tunic, belt. Variant two has longer asymmetric scarf and tied hair.
 rect(side?5:4,t,side?6:8,sitting?7:8-bob,1);
 rect(side?6:5,t+1,side?4:6,sitting?5:6-bob,6);
 rect(side?6:5,t+1,2,Math.max(1,4-bob),7);
 rect(side?6:5,sitting?17:16,side?4:6,1,8);
 if(variant)rect(back?9:5,t+1,2,3,12);
 // Head, directional hairline, face and ear.
 rect(5,y,6,7,1);rect(4,y+2,8,4,1);
 rect(5,y+1,6,5,2);
 if(!back){rect(side?7:5,y+3,side?4:6,3,4);rect(side?9:6,y+3,side?2:4,2,5);rect(side?10:6,y+4,1,1,1);if(!side)rect(9,y+4,1,1,1);}
 else{rect(5,y+2,6,4,3);rect(6,y+2,2,3,2);}
 rect(5,y,6,2,2);rect(6,y,3,1,3);
 if(variant){rect(4,y+1,2,4,3);rect(4,y+4,2,3,2);rect(5,y+6,2,2,2);}
 else{rect(6,y-1,4,1,1);rect(6,y,4,1,3);}
 // Pose-specific arms and props. Props are visual only, never inventory IDs.
 const arm=(x,ay,h=4)=>{rect(x,ay,3,h,1);rect(x+1,ay+1,1,h-1,7);rect(x,ay+h-1,2,1,4);};
 const raised=(action==="eat"||action==="drink")&&(i===1||i===2);
 const reach=(action==="aim"||action==="throw"&&i<3);
 if(side){
   arm(5,t+1,Math.max(2,5-bob));
   if(raised){rect(9,t-1,4,3,1);rect(10,t-1,2,2,4);}
   else if(reach){const xx=action==="throw"&&i===0?3:10;const ay=t+(action==='aim'&&i===0?2:1);rect(xx,ay,4,2,1);rect(xx+1,ay,2,1,4);}
   else if(bend){rect(10,17,3,5,1);rect(11,20,1,2,4);}
   else if(action==="carry"||action==="pickup"&&i>=2){rect(9,t+2,4,3,1);rect(10,t+2,2,2,4);}
   else arm(9,t+1+(gait&&i%2||action==='throw'&&i===3?1:0),Math.max(2,5-bob));
 }else{
   const swing=gait&&action!=="carry"?[0,1,0,-1][i]:0;
   arm(2,t+1+swing,Math.max(2,5-bob));
   arm(11,t+1-swing,Math.max(2,5-bob));
   if(raised){rect(9,t-1,4,3,1);rect(10,t-1,2,2,4);}
   if(reach){rect(back?2:10,t-2+(i===1?0:1),3,4,1);rect(back?3:11,t-2+(i===1?0:1),1,2,4);}
   if(bend){rect(3,17,3,5,1);rect(10,17,3,5,1);rect(4,20,1,2,4);rect(11,20,1,2,4);}
 }
 const prop=(x,py,c)=>{rect(x,py,4,3,1);rect(x+1,py,2,2,c);rect(x+1,py+2,2,1,15);};
 if(action==="carry"||action==="pickup"&&i>=2){prop(side?10:6,t+3,15);}
 if(action==="pickup"&&i<2)prop(side?11:7,20,15);
 if(action==="eat"||action==="drink"){const px=side?11:9, py=raised?t-3:t+4;prop(px,py,action==="eat"?12:14);}
 if(action==="aim"||action==="throw"&&i<2){prop(side?11:back?2:10,t-2,13);}
 if(action==="throw"&&i===2){rect(side?14:back?7:12,back?1:t-3,2,2,13);}
 if(dir==="west"){for(let j=0;j<24;j++)for(let k=0;k<8;k++){const p=j*16+k,q=j*16+15-k;[a[p],a[q]]=[a[q],a[p]];}}
 return a;
}
function makeManifest(){
 const clips={};let n=0;
 for(const [action,times] of Object.entries(specs)){
  clips[action]={loop:["idle","walk","run","rest","carry","aim"].includes(action),status:["run","sit","pickup","aim","throw"].includes(action)?"prototype":action==="carry"?"state-visual":"outcome-visual",directions:{}};
  for(const dir of directions)clips[action].directions[dir]=times.map(durationMs=>{const frame={x:(n%8)*16,y:Math.floor(n/8)*24,w:16,h:24,durationMs};n++;return frame;});
 }
 return {schemaVersion:1,frameWidth:16,frameHeight:24,anchor:{x:8,y:23},sheetWidth:128,sheetHeight:Math.ceil(n/8)*24,frameCount:n,directions,appearances:paletteData.map(({id,label,file})=>({id,label,path:"/game/characters/"+file,source:"Original GAIA GD001 procedural pixel art; src/game/characters/generate.mjs",license:"Original project contribution; distributed under repository terms (no separate third-party license)"})),clips};
}
function png(manifest,variant){
 const w=manifest.sheetWidth,h=manifest.sheetHeight;const raw=new Uint8Array((w+1)*h);
 for(const [action,clip] of Object.entries(manifest.clips))for(const [dir,frames] of Object.entries(clip.directions))frames.forEach((f,i)=>{const a=pixels(action,dir,i,variant);for(let j=0;j<24;j++)raw.set(a.subarray(j*16,j*16+16),(f.y+j)*(w+1)+1+f.x);});
 const bytes=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
 const chunk=(type,data)=>{const t=[...type].map(s=>s.charCodeAt(0));let crc=0xffffffff;for(const v of [...t,...data]){crc^=v;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return [...bytes(data.length),...t,...data,...bytes((crc^0xffffffff)>>>0)];};
 const z=[0x78,0x01];let s1=1,s2=0;for(let p=0;p<raw.length;){const n=Math.min(65535,raw.length-p),last=p+n===raw.length;z.push(last?1:0,n&255,n>>>8,(~n)&255,((~n)>>>8)&255);for(let i=0;i<n;i++){const v=raw[p+i];z.push(v);s1=(s1+v)%65521;s2=(s2+s1)%65521;}p+=n;}z.push(...bytes((s2<<16)|s1));
 const pal=paletteData[variant].colors.flatMap(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
 return new Uint8Array([137,80,78,71,13,10,26,10,...chunk("IHDR",[...bytes(w),...bytes(h),8,3,0,0,0]),...chunk("PLTE",pal),...chunk("tRNS",[0]),...chunk("IDAT",z),...chunk("IEND",[])]);
}
export { pixels, makeManifest, png };
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
 const dir=resolve(dirname(fileURLToPath(import.meta.url)),'../../../public/game/characters');
 mkdirSync(dir,{recursive:true});
 const manifest=makeManifest();
 writeFileSync(resolve(dir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
 for(let i=0;i<paletteData.length;i++)writeFileSync(resolve(dir,paletteData[i].file),png(manifest,i));
}
