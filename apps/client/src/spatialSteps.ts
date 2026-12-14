import {eye,mapId,solids,trace,world,type Player,type State} from '@rift/game'
import type {Burst} from './fieldAudio.js'

export type StepLayer='clear'|'wall'|'above'|'below'|'stairs'

// Transmission is relative to the unfiltered material sound. The faint
// secondary thud is structural resonance, not a second simulated footfall.
type Transmission={gain:number; cutoff:number; resonance?:Burst}
export const stepTransmission:Record<StepLayer,Transmission>={
  clear:{gain:1,cutoff:0},
  wall:{gain:.80,cutoff:680},
  above:{gain:.67,cutoff:410,resonance:{at:.009,seconds:.20,hz:122,end:65,gain:.039}},
  below:{gain:.53,cutoff:245},
  stairs:{gain:.84,cutoff:2900,resonance:{at:.059,seconds:.088,hz:431,end:225,gain:.041}}
}

const tread=(kind:string)=>kind==='step'||kind==='stair'
const slab=new Set(['deck','gantry','bridge','roof','roofSlope'])

// Called only for audible footfalls. Sample just off the sole: a ray from
// directly underneath hits the thin floor within 30 cm of the endpoint,
// inside the usual obstruction tolerance for effects. A hill has no slab.
export function stepLayer(s:State,listener:Player,source:Player):StepLayer {
  const from=eye(listener),{x,y,z}=source
  const to={x,y:y+.06,z}
  const contact:{surface?:string}={}
  const hit=trace(s,from,to,0,contact)
  const gap=Math.hypot(from.x-x,from.y-to.y,from.z-z)-hit
  if(gap>.005){
    const kind=contact.surface===undefined?undefined:world(mapId(s.config)).boxes[Number(contact.surface)]?.kind
    if(kind&&slab.has(kind)&&Math.abs(y-listener.y)>1.8)return y>listener.y?'above':'below'
    if(gap>.3&&(!kind||!tread(kind)))return 'wall'
  }
  if(source.motion==='ground'&&solids(s,x,z,.32).some(
    b=>tread(b.kind)&&Math.abs(b.y+b.h-y)<.11
  ))return 'stairs'
  return gap>.3?'wall':'clear'
}
