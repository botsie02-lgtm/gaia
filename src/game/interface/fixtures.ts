import { known, unknown, disabled, knowledgeView, observerView } from './model.js';
import type { Playback, View, Sighting, Self, Fact } from './model.js';

/** Four authored, detached frames; not derived from or applied to a World. */
export function fixtureView(p:Playback,mode:View['mode']):View {
  const tick=120+p.frame, worldSessionId='fixture:'+p.session+':'+p.seed;
  const legacy=p.seed%2===0;
  const self:Self={id:17,faction:'settler',
    biology:legacy?disabled('Biology off in this fixture'):known({hunger:.42,thirst:.67,fatigue:0,condition:.86}),
    energy:known(64),
    gathering:known({skillId:'gathering',attempts:24,successes:24,experience:48,proficiency:48/148,milestones:[10]}),
    inventory:legacy?known({kind:'legacy',ownerId:'fixture:cargo:17',quantities:[{materialId:'wood',amount:3},{materialId:'stone',amount:0}]}):
      known({kind:'physical',ownerId:'fixture:cargo:17',samples:[{sampleId:12,materialId:'wood',massKg:.75,temperatureC:20,phase:'solid'},{sampleId:18,materialId:'stone',massKg:.125,temperatureC:19.5,phase:'solid'}]})};
  const quantity=(amount:number,unit:'kg'|'prototype units',materialId:string)=>known({amount,unit,materialId});
  function object(id:number,kind:Sighting['kind'],label:string,x:number,y:number,
    q:Fact<{amount:number;unit:'kg'|'prototype units';materialId:string}>,evidence:Sighting['evidence']='current',seen=tick,checked=tick):Sighting {
    return {id,kind,label,x,y,quantity:q,evidence,observedTick:seen,checkedTick:checked};
  }
  const sightings:Sighting[]=[
    object(31,'deposit','Wood deposit',12,8,quantity(p.frame===0?3:2,'prototype units','wood')),
    object(32,'water-source','Water source',14,9,quantity(0,'kg','water')),
    object(41,'agent','Neutral agent',11,8,unknown('Cargo and biological state not observed')),
    object(52,'structure','Hearth',10,6,unknown('Fuel and heat not observed'),'remembered',116,116),
    object(53,'food-source','Food source',9,11,quantity(.5,'kg','sucrose'),'absent',115,119)
  ];
  if(p.frame>=2)sightings.shift(); // bounded knowledge fixture: forgotten, not destroyed
  if(mode==='prototype')return knowledgeView({worldSessionId,tick,sequence:p.frame,observationTick:tick,self,sightings});
  const objects=[
    object(31,'deposit','Wood deposit',12,8,quantity(p.frame===0?3:2,'prototype units','wood')),
    object(32,'water-source','Water source',14,9,quantity(0,'kg','water')),
    object(41,'agent','Neutral agent',11,8,unknown('No cargo quantity supplied')),
    object(52,'structure','Hearth',10,6,unknown('No fuel quantity supplied')),
    object(53,'food-source','Food source',20,16,quantity(.25,'kg','sucrose')),
    object(99,'deposit','Remote stone deposit',45,29,quantity(8,'prototype units','stone'))
  ];
  return observerView({worldSessionId,tick,sequence:p.frame,self,objects});
}
