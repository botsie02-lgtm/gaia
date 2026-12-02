// Native Canvas 2D, integer raster coordinates, original procedural marks.
const palettes={water:['#48a0b1','#8ed2d0'],splash:['#78c7cc','#c6ece6'],
  dust:['#ac8a67','#d6b58d'],rain:['#82bcc8','#b9d9dc'],
  fire:['#f1784d','#fcbe64','#f5d77b'],ember:['#f1784d','#f5d77b'],
  smoke:['#687478','#a3adb1'],impact:['#cbd3cc','#a3adb1'],
  field:['#b1d8bf','#f5d77b'],distortion:['#a5a5db','#cbd3cc']};
const rect=(ctx,x,y,w,h)=>ctx.fillRect(Math.round(x),Math.round(y),w,h);
export function drawEffects(ctx,frame) {
  ctx.save();
  try {
    ctx.imageSmoothingEnabled=false;
    // Shadow first; light is a restrained stepped tint, not a physical solver.
    for(const p of frame) if(p.kind==='shadow'||p.kind==='light') {
      const {x,y,alpha,kind}=p;
      if(kind==='shadow'){
        ctx.fillStyle='#142426';ctx.globalAlpha=.35*alpha;
        rect(ctx,x-10,y-2,20,4);rect(ctx,x-7,y-4,14,8);
      }else{
        ctx.fillStyle='#f5d77b';
        for(const [r,a] of [[20,.05],[14,.08],[8,.13]]){
          ctx.globalAlpha=a*alpha;
          rect(ctx,x-r,y-r,r*2,r*2);
        }
      }
    }
    for(const p of frame) {
      const {kind,x,y,t,alpha,variant,staticOnly}=p;
      if(kind==='light'||kind==='shadow') continue;
      ctx.globalAlpha=Math.max(0,Math.min(1,alpha));
      const colors=palettes[kind];
      ctx.fillStyle=colors?colors[Math.floor(variant*colors.length)]:'#a3adb1';
      if(staticOnly){
        rect(ctx,x-3,y,7,1);rect(ctx,x,y-3,1,7);continue;
      }
      switch(kind){
        case 'water': rect(ctx,x-4,y,8+Math.floor(t*8),1);break;
        case 'splash': rect(ctx,x,y,2,2);break;
        case 'rain': rect(ctx,x+(variant-.5)*80,y+(variant-.5)*55,1,5);break;
        case 'dust': rect(ctx,x,y,2+Math.floor(t*3),2);break;
        case 'fire': rect(ctx,x,y,2,4-Math.floor(t*2));break;
        case 'ember': rect(ctx,x,y,1,1);break;
        case 'smoke': {const s=2+Math.floor(t*6);rect(ctx,x-s/2,y-s/2,s,s);break;}
        case 'projectile':
          ctx.fillStyle='#1c2426';rect(ctx,x-2,y-2,6,5);
          ctx.fillStyle='#a3adb1';rect(ctx,x-1,y-2,4,3);
          ctx.fillStyle='#cbd3cc';rect(ctx,x-1,y-2,2,1);break;
        case 'impact': rect(ctx,x,y,2,2);break;
        case 'field': rect(ctx,x,y,3,1);rect(ctx,x+1,y-1,1,3);break;
        case 'distortion': rect(ctx,x-3,y,7,1);rect(ctx,x+2,y+2,4,1);break;
      }
    }
  }finally{ctx.restore();}
}
