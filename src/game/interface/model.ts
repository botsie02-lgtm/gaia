/** Detached UI contracts only. No simulation imports or command authority. */
export type Mode = 'prototype' | 'observer' | 'player';
export type Evidence = 'current' | 'remembered' | 'absent';
export type Fact<T> = { readonly state: 'known'; readonly value: T } |
  { readonly state: 'unknown' | 'disabled'; readonly reason: string };
export const known = <T>(value: T): Fact<T> => ({state:'known', value});
export const unknown = (reason: string): Fact<never> => ({state:'unknown', reason});
export const disabled = (reason: string): Fact<never> => ({state:'disabled', reason});
export interface Biology { hunger:number; thirst:number; fatigue:number; condition:number }
export interface Skill { skillId:'gathering'; attempts:number; successes:number; experience:number; proficiency:number; milestones:readonly number[] }
export interface Sample { sampleId:number; materialId:string; massKg:number; temperatureC:number; phase:string }
export type Inventory = {kind:'physical'; ownerId:string; samples:readonly Sample[]} |
  {kind:'legacy'; ownerId:string; quantities:readonly {materialId:string; amount:number}[]};
export interface Sighting {
  id:number; kind:'agent'|'deposit'|'structure'|'hub'|'water-source'|'food-source';
  label:string; x:number; y:number; evidence:Evidence; observedTick:number; checkedTick:number;
  quantity:Fact<{amount:number; unit:'kg'|'prototype units'; materialId:string}>;
}
export interface Self { id:number; faction:string; biology:Fact<Biology>; energy:Fact<number>; gathering:Fact<Skill>; inventory:Fact<Inventory> }
export interface KnowledgeFrame { worldSessionId:string; tick:number; sequence:number; observationTick:number; self:Self; sightings:readonly Sighting[] }
export interface ObserverFrame { worldSessionId:string; tick:number; sequence:number; self:Self; objects:readonly Sighting[] }
export interface View { mode:'prototype'|'observer'; worldSessionId:string; tick:number; sequence:number; observationTick:number|null; self:Self; objects:readonly Sighting[] }
const freeze = <T extends object>(v:T):Readonly<T> => Object.freeze(v);
function fact<T,U>(f:Fact<T>, map:(v:T)=>U):Fact<U> {
  return f.state==='known' ? freeze({state:'known',value:map(f.value)}) : freeze({state:f.state,reason:f.reason});
}
function unit(n:number):number {
  if(!Number.isFinite(n)||n<0||n>1) throw new RangeError('Invalid normalized score');
  return n;
}
function amount(n:number):number {
  if(!Number.isFinite(n)||n<0) throw new RangeError('Invalid quantity');
  return n;
}
function integer(n:number):number {
  if(!Number.isSafeInteger(n)||n<0) throw new RangeError('Invalid integer');
  return n;
}
function copySelf(s:Self):Self {
  return freeze({id:integer(s.id),faction:s.faction,
    biology:fact(s.biology,b=>freeze({hunger:unit(b.hunger),thirst:unit(b.thirst),fatigue:unit(b.fatigue),condition:unit(b.condition)})),
    energy:fact(s.energy,n=>{if(amount(n)>100)throw new RangeError('Invalid abstract energy');return n;}),
    gathering:fact(s.gathering,g=>{
      if(g.skillId!=='gathering'||integer(g.successes)>integer(g.attempts))throw new RangeError('Invalid gathering record');
      return freeze({skillId:g.skillId,attempts:g.attempts,successes:g.successes,experience:integer(g.experience),proficiency:unit(g.proficiency),milestones:freeze(g.milestones.map(integer))});
    }),
    inventory:fact(s.inventory,i=>{
      if(i.kind==='legacy')return freeze({kind:i.kind,ownerId:i.ownerId,quantities:freeze(i.quantities.map(q=>freeze({materialId:q.materialId,amount:amount(q.amount)})))});
      if(i.kind!=='physical')throw new RangeError('Unsupported inventory representation');
      const ids=new Set<number>();
      return freeze({kind:i.kind,ownerId:i.ownerId,samples:freeze(i.samples.map(p=>{
        if(integer(p.sampleId)===0||ids.has(p.sampleId)||amount(p.massKg)===0||!Number.isFinite(p.temperatureC)||p.temperatureC< -273.15)throw new RangeError('Invalid sample');
        ids.add(p.sampleId);
        return freeze({sampleId:p.sampleId,materialId:p.materialId,massKg:p.massKg,temperatureC:p.temperatureC,phase:p.phase});
      }))});
    })
  });
}
function copyObjects(objects:readonly Sighting[],tick:number,observationTick:number|null):readonly Sighting[] {
  const ids=new Set<number>();
  return freeze(objects.map(o=>{
    if(integer(o.id)===0||ids.has(o.id)||integer(o.observedTick)>integer(o.checkedTick)||o.checkedTick>tick||
      !['current','remembered','absent'].includes(o.evidence))throw new RangeError('Invalid sighting');
    if(observationTick!==null&&(o.checkedTick>observationTick||
      (o.evidence==='current'&&(o.observedTick!==observationTick||o.checkedTick!==observationTick))||
      (o.evidence==='absent'&&o.checkedTick<=o.observedTick)))throw new RangeError('Invalid observation evidence');
    ids.add(o.id);
    return freeze({id:o.id,kind:o.kind,label:o.label,x:integer(o.x),y:integer(o.y),evidence:o.evidence,
      observedTick:o.observedTick,checkedTick:o.checkedTick,quantity:fact(o.quantity,q=>{
        if(q.unit!=='kg'&&q.unit!=='prototype units')throw new RangeError('Invalid unit');
        return freeze({amount:amount(q.amount),unit:q.unit,materialId:q.materialId});
      })});
  }));
}
/** Caller must supply only own facts and actual observation/memory. No observer fallback. */
export function knowledgeView(f:KnowledgeFrame):View {
  if(integer(f.observationTick)>integer(f.tick))throw new RangeError('Future observation');
  return freeze({mode:'prototype',worldSessionId:f.worldSessionId,tick:f.tick,sequence:integer(f.sequence),
    observationTick:f.observationTick,self:copySelf(f.self),objects:copyObjects(f.sightings,f.tick,f.observationTick)});
}
/** Explicit privileged projection; never supplied to a knowledge renderer. */
export function observerView(f:ObserverFrame):View {
  return freeze({mode:'observer',worldSessionId:f.worldSessionId,tick:integer(f.tick),sequence:integer(f.sequence),
    observationTick:null,self:copySelf(f.self),objects:copyObjects(f.objects,f.tick,null)});
}
export interface Selection { session:string; mode:View['mode']; id:number }
export function resolveSelection(view:View,s:Selection|null):Sighting|null {
  return s&&s.session===view.worldSessionId&&s.mode===view.mode?view.objects.find(o=>o.id===s.id)??null:null;
}
export function evidenceLabel(o:Sighting,v:View):string {
  if(v.mode==='observer')return 'Observer fixture · tick '+o.observedTick;
  if(o.evidence==='absent')return 'Not at last location · checked tick '+o.checkedTick+'; last seen '+o.observedTick;
  if(o.evidence==='remembered')return 'Remembered · last seen tick '+o.observedTick;
  return 'Current observation · tick '+o.observedTick+(o.observedTick<v.tick?' (older than frame)':'');
}
export function factText<T>(f:Fact<T>,format:(v:T)=>string):string {
  return f.state==='known'?format(f.value):f.state==='disabled'?'Unavailable — '+f.reason:'Unknown — '+f.reason;
}
export const quantityText=(q:{amount:number;unit:string;materialId:string}):string=>q.amount+' '+q.unit+' · '+q.materialId;
export const percent=(n:number):string=>(n*100).toFixed(1)+'%';
export const sampleText=(p:Sample):string=>'#'+p.sampleId+' · '+p.materialId+' · '+p.massKg+' kg · '+p.temperatureC+' °C · '+p.phase;
export const SPEEDS=[5,10,30,60] as const;
export type Speed=typeof SPEEDS[number];
export interface Playback {readonly seed:number;readonly session:number;readonly frame:number;readonly running:boolean;readonly speed:Speed}
export type PlaybackAction={kind:'toggle'|'step'|'pulse'}|{kind:'speed';value:Speed}|{kind:'reset';seed:number};
export const FRAME_COUNT=4;
export const initialPlayback=():Playback=>freeze({seed:12345,session:1,frame:0,running:false,speed:10});
/** Finite fixture replay; no biology, inventory, RNG or World stepping. */
export function playback(p:Playback,a:PlaybackAction):Playback {
  switch(a.kind){
    case 'toggle':return freeze({...p,running:p.frame<FRAME_COUNT-1&&!p.running});
    case 'step':return freeze({...p,frame:Math.min(p.frame+1,FRAME_COUNT-1),running:false});
    case 'pulse':return !p.running?p:freeze({...p,frame:Math.min(p.frame+1,FRAME_COUNT-1),running:p.frame+1<FRAME_COUNT-1});
    case 'speed':if(!SPEEDS.includes(a.value))throw new RangeError('Invalid playback speed');return freeze({...p,speed:a.value});
    case 'reset':if(!Number.isSafeInteger(a.seed))throw new RangeError('Seed must be a safe integer');return freeze({...p,seed:a.seed,session:p.session+1,frame:0,running:false});
  }
}
