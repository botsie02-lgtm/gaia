// Offline founder tool. Never run against real secrets in CI or chat.
// No seed, master, key or manifest is printed. Paths only, not secret arguments.
import {createHmac,createHash,createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {readFileSync,writeFileSync,realpathSync} from 'node:fs';
import {resolve,dirname,relative,isAbsolute} from 'node:path';
import {fileURLToPath} from 'node:url';
const domain='GAIA-ICCC-QA-S014';
const families=['learnable','noise-and-change','frontier-and-reacquisition','survival-mixed','scarcity-and-capacity'];
const excluded=[42,7,31415,8080,73,99,12345,1777,27183,19,2026];
const aad=Buffer.from(domain+'-v1');
const canonical=x=>JSON.stringify(x,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
function ensure(ok){if(!ok)throw Error('Custody verification failed');}
function key(k){ensure(Buffer.isBuffer(k)&&k.length===32);return k;}
function checkMeta(m){
 ensure(m.version===1&&m.domain===domain&&m.rows===50&&m.distinctSeeds===300&&canonical(m.families)===canonical(families)&&/^[a-f0-9]{64}$/.test(m.manifestSha256));
}
export function commitmentFor(master){
 key(master);const used=new Set(excluded);used.add(0);
 const draw=label=>{for(let i=0;;i++){const n=createHmac('sha256',master).update(label+':'+i).digest().readUInt32BE();if(!used.has(n)){used.add(n);return n;}}};
 const rows=families.flatMap(family=>Array.from({length:10},(_,index)=>{const b=family+':'+index;return {family,index,worldSeed:draw(b+':world'),noiseSeeds:[0,1,2].map(j=>draw(b+':noise:'+j)),controlSeed:draw(b+':control'),layoutSeed:draw(b+':layout')};}));
 const salt=createHmac('sha256',master).update('manifest-salt').digest('hex');
 return createHash('sha256').update(canonical({version:1,domain,rows,salt}),'utf8').digest('hex');
}
function seal(master,k,a){
 const nonce=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(k),nonce);cipher.setAAD(a);
 const bytes=Buffer.concat([cipher.update(key(master)),cipher.final()]);
 return Buffer.concat([nonce,bytes,cipher.getAuthTag()]);
}
function open(blob,k,a){
 ensure(blob.length===60);const decipher=createDecipheriv('aes-256-gcm',key(k),blob.subarray(0,12));decipher.setAAD(a);decipher.setAuthTag(blob.subarray(44));
 return key(Buffer.concat([decipher.update(blob.subarray(12,44)),decipher.final()]));
}
const backupAAD=m=>Buffer.from(domain+'-founder-backup-v1:'+m.manifestSha256);
export function backupOriginal(m,originalKey,founderKey){
 checkMeta(m);ensure(!key(originalKey).equals(key(founderKey)));
 const master=open(Buffer.from(m.sealedMasterB64,'base64'),originalKey,aad);
 try{ensure(commitmentFor(master)===m.manifestSha256);return seal(master,founderKey,backupAAD(m));}finally{master.fill(0);}
}
export function verifyBackup(m,blob,founderKey){
 checkMeta(m);const master=open(blob,founderKey,backupAAD(m));
 try{ensure(commitmentFor(master)===m.manifestSha256);return true;}finally{master.fill(0);}
}
// Synthetic self-test factory. Never used for a real holdout.
export function syntheticOriginal(master,k){
 return {version:1,domain,rows:50,distinctSeeds:300,families:[...families],manifestSha256:commitmentFor(master),sealedMasterB64:seal(master,k,aad).toString('base64')};
}
const self=fileURLToPath(import.meta.url);
const repo=realpathSync(resolve(dirname(self),'../..'));
function external(path,exists=true){
 const absolute=exists?realpathSync(path):resolve(realpathSync(dirname(resolve(path))),resolve(path).split(/[\\/]/).at(-1));
 const rel=relative(repo,absolute);ensure(rel==='..'||rel.startsWith('..'+(process.platform==='win32'?'\\':'/'))||isAbsolute(rel));return absolute;
}
if(process.argv[1]&&resolve(process.argv[1])===self){
 try{
  const [mode,meta,a,b,c]=process.argv.slice(2),m=JSON.parse(readFileSync(meta,'utf8'));
  if(mode==='backup'){
   const original=external(a),founder=external(b),out=external(c,false);
   ensure(dirname(founder)!==dirname(out)&&dirname(original)!==dirname(out)&&original!==founder);
   const k0=readFileSync(original),k1=readFileSync(founder);
   try{const blob=backupOriginal(m,k0,k1);ensure(verifyBackup(m,blob,k1));writeFileSync(out,blob,{mode:0o600,flag:'wx'});ensure(verifyBackup(m,readFileSync(out),k1));}finally{k0.fill(0);k1.fill(0);}
  }else if(mode==='verify'){
   const blob=external(a),founder=external(b);ensure(dirname(blob)!==dirname(founder));const k=readFileSync(founder);
   try{ensure(verifyBackup(m,readFileSync(blob),k));}finally{k.fill(0);}
  }else throw Error('Mode');
  process.stdout.write('Commitment verified; no confidential material printed.\n');
 }catch{process.stderr.write('Custody verification failed; no backup accepted.\n');process.exitCode=1;}
}
