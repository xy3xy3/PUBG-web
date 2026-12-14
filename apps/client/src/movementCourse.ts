import {architecture,type Player,type Point,type State} from '@rift/game'

// Follow the existing barriers rather than adding collision to the driving lane.
// Each crossed fence is checked at its centre plane, not with a proximity circle
// that could be collected from the wrong side.
export const trail=[
  {x:23,z:24},{x:23,z:18},{x:10,z:18},{x:10,z:24},
  {x:-44,z:24},{x:-60,z:16},{x:-60,z:-12}
]
type Gate=Point & {axis:'x'|'z';width:number}
export const gates:Gate[]=[
  ...[21,17,13].map(x=>({x,z:18,axis:'x' as const,width:3.55})),
  {x:-40,z:24,axis:'x',width:3},
  ...[10,4,-2,-8].map(z=>({x:-60,z,axis:'z' as const,width:2.15})),
  {x:-60,z:-12,axis:'z',width:3}
]
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
function crossed(g:Gate,a:Point,b:Point){
  const axis=g.axis,other=axis==='x'?'z':'x'
  if(a[axis]<=g[axis]||b[axis]>g[axis])return false
  const k=(a[axis]-g[axis])/(a[axis]-b[axis])
  return Math.abs(a[other]+k*(b[other]-a[other])-g[other])<=g.width
}

export class MovementCourse {
  private previous?:Point
  private time=-1
  private match=''
  private start?:number
  private ended?:number
  private gate=0
  private reset(){
    this.previous=this.start=this.ended=undefined
    this.gate=0
  }
  read(s:State,p:Player){
    if(s.config.mode!=='training'||s.phase!=='playing'||!p.alive||p.down||p.bot||
        (p.motion!=='ground'&&p.motion!=='air'&&p.motion!=='vault')){
      this.reset()
      return
    }
    const dt=s.time-this.time
    if(s.matchId!==this.match||dt<-.1||dt>1||this.previous&&distance(p,this.previous)>2+10*Math.max(0,dt))this.reset()
    this.match=s.matchId
    this.time=s.time
    const a=this.previous
    this.previous={x:p.x,z:p.z}
    if(this.ended!==undefined){
      if(s.time-this.ended<=6)return {stage:'finish',elapsed:this.ended-this.start!,gate:this.gate} as const
      this.reset()
      return
    }
    if(this.start===undefined){
      if(a&&crossed({x:23,z:21.8,axis:'z',width:1.45},a,p)){
        this.start=s.time
      }else if(distance(p,trail[0])<3)return {stage:'ready',elapsed:0,gate:0} as const
      else return
    }
    if(s.time-this.start>120||p.z>29||p.x>27||p.x< -65||p.z< -16||
        (p.x> -55&&p.z<12)||(p.x<8&&p.x> -42&&p.z<19)){
      this.reset()
      return
    }
    if(a&&crossed(gates[this.gate],a,p)){
      this.gate++
      if(this.gate===gates.length)this.ended=s.time
    }
    return {stage:this.ended===undefined?'run':'finish',elapsed:s.time-this.start,gate:this.gate} as const
  }
}

// Only the marked pads play a reference sound. No dummy is added to the
// simulation or sent across the network. The regular mixer queries the real
// listener position, doors, slabs and staircase at each footfall.
export type ListeningPad={kind:'wall'|'above'|'below'|'stairs';x:number;y:number;z:number}
let pads:ListeningPad[]|undefined
export function listeningPads(){
  if(pads)return pads
  const b=architecture('training').find(b=>b.levels===3&&b.style==='station')!
  pads=[{kind:'wall',x:b.x+1.5,y:b.y,z:b.z+b.d/2+1}]
  for(let floor=0;floor<b.levels;floor++){
    const y=b.y+floor*b.h
    pads.push({kind:floor+1<b.levels?'above':'below',x:b.x+2,y,z:b.z+1})
    if(floor+1<b.levels)pads.push({kind:'stairs',x:b.x-.8,y,z:b.z-.6})
  }
  return pads
}
export function listeningPad(s:State,p:Player){
  if(s.config.mode!=='training'||s.phase!=='playing'||p.motion!=='ground'||!p.alive||p.down||p.bot)return
  return listeningPads().find(a=>Math.abs(a.y-p.y)<.25&&Math.abs(a.x-p.x)<.95&&Math.abs(a.z-p.z)<.95&&distance(a,p)<=.95)
}
export function practiceFootstep(p:Player,at:ListeningPad,beat:number){
  const b=architecture('training').find(b=>b.levels===3&&b.style==='station')!
  const i=[0,1,2,3,2,1][beat%6]
  const pose={x:at.x+(i-1.5)*(at.kind==='wall'?.2:.6),z:b.z+1,y:at.y}
  if(at.kind==='stairs'){
    const steps=b.parts.filter(v=>v.kind==='step'&&v.y>=at.y&&v.y<at.y+b.h)
    const tread=steps[i+3]
    Object.assign(pose,{x:tread.x,y:tread.y+tread.h,z:tread.z})
  }else if(at.kind!=='wall')pose.y+=at.kind==='above'?b.h:-b.h
  return {...p,...pose,motion:'ground' as const,stance:'stand' as const,lean:0}
}
