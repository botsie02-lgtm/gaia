// Original GAIA GD-001 procedural PCM synthesis. CC0-1.0.
function synthesize(id,seconds,seed){
  const rate=16000,n=Math.round(rate*seconds),raw=new Float64Array(n),data=new Uint8Array(44+n*2),view=new DataView(data.buffer);
  let state=seed>>>0;
  for(let i=0;i<n;i++){state=(Math.imul(state,1664525)+1013904223)>>>0;raw[i]=state/2147483648-1;}
  const noise=i=>raw[((i%n)+n)%n];
  const smooth=(i,w)=>{let s=0;for(let j=-w;j<=w;j++)s+=noise(i+j);return s/(2*w+1);};
  const tau=2*Math.PI;
  const loop=id==="water"||id==="wind"||id==="rain"||id==="fire";
  for(let i=0;i<n;i++){
    const t=i/rate,u=i/n,white=noise(i),mid=smooth(i,3),low=smooth(i,35);
    const attack=Math.min(1,t/0.008),tail=Math.min(1,(seconds-t)/0.018);
    let v=0;
    if(id==="foot-grass")v=(0.34*mid+0.22*(white-mid)+0.14*Math.sin(tau*85*t))*Math.exp(-13*t)*(0.7+0.3*Math.cos(tau*11*t));
    if(id==="foot-dirt")v=(0.42*low+0.21*mid+0.21*Math.sin(tau*(82*t-30*t*t))+0.12*white)*Math.exp(-17*t);
    if(id==="stone-pickup")v=0.22*mid*Math.exp(-11*t)+0.18*Math.sin(tau*720*t)*Math.exp(-38*t)+0.12*white*Math.exp(-23*Math.abs(t-0.09));
    if(id==="stone-release")v=(0.36*mid+0.19*white)*Math.sin(Math.PI*u)**2+0.14*Math.sin(tau*460*t)*Math.exp(-28*t);
    if(id==="stone-impact")v=0.45*white*Math.exp(-48*t)+0.27*Math.sin(tau*185*t)*Math.exp(-20*t)+0.13*Math.sin(tau*920*t)*Math.exp(-35*t);
    if(id==="wood-harvest")v=(0.28*mid+0.22*white+0.17*Math.sin(tau*150*t))*Math.exp(-20*t)+0.16*mid*Math.exp(-45*Math.abs(t-0.14));
    if(id==="stockpile-delivery")v=(0.24*white+0.24*Math.sin(tau*100*t))*Math.exp(-22*t)+0.18*mid*Math.exp(-32*Math.abs(t-0.13));
    if(id==="water")v=(0.34*mid+0.12*white+0.24*low)*(0.75+0.25*Math.sin(tau*3*u));
    if(id==="wind")v=(0.75*low+0.08*mid)*(0.65+0.35*Math.cos(tau*2*u));
    if(id==="rain")v=0.11*white+0.24*mid+(white>0.97?0.2:0);
    if(id==="fire")v=0.32*low+0.12*mid+(white>0.99?0.4*white:0);
    if(!loop)v*=attack*tail;
    view.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,v))*32767),true);
  }
  for(const [off,s] of [[0,"RIFF"],[8,"WAVE"],[12,"fmt "],[36,"data"]])for(let i=0;i<s.length;i++)data[off+i]=s.charCodeAt(i);
  view.setUint32(4,data.length-8,true);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);
  view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);view.setUint32(40,n*2,true);
  return data;
}
export { synthesize };
