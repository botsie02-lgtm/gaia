import { writeFileSync, mkdirSync } from 'node:fs';
import { createLibrary, encodePng } from './art.mjs';
const out=new URL('../../../public/game/environment/',import.meta.url);
mkdirSync(out,{recursive:true});
const {manifest,atlases}=createLibrary();
writeFileSync(new URL('manifest.json',out),JSON.stringify(manifest,null,2)+'\n');
for(const a of atlases)writeFileSync(new URL(a.path,out),encodePng(a));
