import {MathUtils} from 'three'
import type {Player} from '@rift/game'

const {smoothstep}=MathUtils
// A single, reversible sample of the replicated action clock. Drawing a frame
// twice, changing cameras or joining halfway through never restarts the clip.
// The curves are local animation offsets only; contacts belong to the game.
export function meleePose(p:Player){
  const m=p.melee
  if(!m||!p.alive||p.down||p.car||p.task||p.wallPose||p.launched)return
  const jumpKick=m.id==='kick'&&m.airborne===true
  if(p.motion!=='ground'&&!(jumpKick&&p.motion==='air'&&p.jumping&&!p.chuteReleased))return
  const {id}=m
  if(id==='kick'||id==='punch'?p.slot!==0:p.slot!==4||p.slots[4]?.id!==id)return
  const t=1-m.time/m.duration
  if(!(t>0&&t<1))return
  const weight=smoothstep(t,0,.18)*(1-smoothstep(t,.6,1))
  const press=smoothstep(t,.12,.39)*(1-smoothstep(t,.42,.79))
  const sweep=smoothstep(t,.18,.57)
  const arc=Math.sin(Math.PI*sweep)
  // Slower items trace a broad curve, while the empty hand goes straight out.
  // Handedness is replicated, never toggled while rendering. Older snapshots
  // and every one-handed prop keep the original right-handed pose.
  const hand=id==='punch'&&m.side==='left'?-1:1
  const base={id,weight,press,hand,jumpKick}
  switch(id){
    case 'kick':return {...base,x:.26,y:-.07,z:-.23,tilt:-.65,roll:.32}
    case 'punch':return {...base,x:.18-.14*press,y:-.035+.06*press,z:-.29-.35*press,tilt:-.31,roll:.15}
    case 'blade':return {...base,x:.29-.46*sweep,y:.07-.23*sweep,z:-.34-.24*arc,tilt:-1.18-.26*arc,roll:-.64+1.32*sweep}
    case 'pan':return {...base,x:.44-.66*sweep,y:-.11+.08*arc,z:-.21-.33*arc,tilt:-.74-.35*arc,roll:-1.18+2.35*sweep}
    case 'crowbar':return {...base,x:.29-.34*sweep,y:-.22+.41*arc,z:-.21-.34*press,tilt:-.92+.52*arc,roll:-.65+1.19*sweep}
    case 'pickaxe':return {...base,x:.18-.13*sweep,y:.26-.53*sweep,z:-.22-.34*arc,tilt:.14-1.78*sweep,roll:-.28+.4*sweep}
  }
}
export type MeleePose=ReturnType<typeof meleePose>
