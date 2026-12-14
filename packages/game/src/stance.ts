import type {Player} from './types.js'

export type Posture = 'stand'|'crouch'|'prone'
export type StanceWeights = {stand:number;crouch:number;prone:number}
export type StanceSample = Pick<StanceWeights,'crouch'|'prone'>
export type StanceTransition = StanceSample & {elapsed:number;duration:number}

// Seconds of visual animation, not a delay applied to input or collision.
export const STANCE_SECONDS:Record<Posture,Record<Posture,number>>={
  stand:{stand:0,crouch:.24,prone:.56},
  crouch:{stand:.25,crouch:0,prone:.48},
  prone:{stand:.62,crouch:.52,prone:0}
}
type SamplePlayer=Pick<Player,'stance'|'stanceTransition'|'stanceVisual'>
const endpoint=(s:Posture):StanceWeights=>({stand:+(s==='stand'),crouch:+(s==='crouch'),prone:+(s==='prone')})
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const full=({crouch,prone}:StanceSample):StanceWeights=>({stand:Math.max(0,1-crouch-prone),crouch,prone})

export function stanceBlend(p:SamplePlayer):StanceWeights {
  if(p.stanceVisual)return full(p.stanceVisual)
  const to=endpoint(p.stance),tr=p.stanceTransition
  if(!tr)return to
  const phase=Math.max(0,Math.min(1,tr.elapsed/tr.duration))
  const eased=phase*phase*(3-2*phase)
  return full({crouch:mix(tr.crouch,to.crouch,eased),prone:mix(tr.prone,to.prone,eased)})
}

// Only a renderer sample gets the optional interpolated pair. It is never
// accepted from an input packet and never required by collision or hit tests.
export function blendStance(a:SamplePlayer,b:SamplePlayer,t:number,baseline=b):{stanceVisual?:StanceSample} {
  if(!a.stanceTransition&&!b.stanceTransition&&!a.stanceVisual&&!b.stanceVisual&&a.stance===b.stance&&baseline.stance===b.stance&&!baseline.stanceTransition&&!baseline.stanceVisual)return {}
  const from=stanceBlend(a),to=stanceBlend(b)
  return {stanceVisual:{crouch:mix(from.crouch,to.crouch,t),prone:mix(from.prone,to.prone,t)}}
}

export function advanceStance(p:Player,dt:number) {
  const tr=p.stanceTransition
  if(!tr)return
  if(p.motion!=='ground'||p.down||p.launched||!p.alive||tr.elapsed+dt>=tr.duration-1e-7){
    delete p.stanceTransition
  }else{
    // Replace instead of mutating: render prediction only shallow-copies p.
    p.stanceTransition={...tr,elapsed:tr.elapsed+dt}
  }
}

export function changeStance(p:Player,next:Posture) {
  const from=stanceBlend(p)
  const duration=from.stand*STANCE_SECONDS.stand[next]+from.crouch*STANCE_SECONDS.crouch[next]+
    from.prone*STANCE_SECONDS.prone[next]
  p.stance=next
  if(p.motion==='ground'&&duration>.025){
    p.stanceTransition={crouch:from.crouch,prone:from.prone,elapsed:0,duration}
  }else delete p.stanceTransition
}
