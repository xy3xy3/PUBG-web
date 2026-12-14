import {NETWORK_HZ, blendStance, type State, type Player, type Vec, type Car} from '@rift/game'
import {blendSlide} from './slideStep.js'

const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const turn=(a:number,b:number,t:number)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t
const position=(a:Vec,b:Vec,t:number)=>({x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),z:mix(a.z,b.z,t)})
type Pose=Pick<Player,'id'|'x'|'y'|'z'|'yaw'|'pitch'|'lean'|'alive'|'deaths'|'car'|'seat'|'motion'|'wing'|'deploy'|'stance'|'stanceTransition'|'crouchCarry'>

// Deploying or folding a vehicle changes array indices. Keep the common
// stable-order path constant-time, but match identities on both sides of a splice.
export function vehicleSample(cars:Car[],current:Car,index:number){
  const c=cars[index]?.id===current.id?cars[index]:cars.find(v=>v.id===current.id)
  return c&&c.kind===current.kind?c:undefined
}

export function blendWing(a:Pose,b:Pose,t:number){
  if(!a.wing||!b.wing)return
  return {deploy:mix(a.deploy??1,b.deploy??1,t),wing:{
    turn:mix(a.wing.turn,b.wing.turn,t),bank:mix(a.wing.bank,b.wing.bank,t),
    swing:mix(a.wing.swing,b.wing.swing,t),rate:mix(a.wing.rate,b.wing.rate,t),
    trim:mix(a.wing.trim,b.wing.trim,t)
  }}
}

// Blend only adjacent local simulation ticks. UI state, input and hit evaluation stay at tick time.
export class LocalFrames {
  private previous?:{time:number;players:Pose[];cars:Car[];plane:Vec}
  capture(s:State){
    const players=s.players.map(({id,x,y,z,yaw,pitch,lean,alive,deaths,car,seat,motion,wing,deploy,stance,stanceTransition,crouchCarry})=>
      ({id,x,y,z,yaw,pitch,lean,alive,deaths,car,seat,motion,wing:wing&&{...wing},deploy,stance,stanceTransition,crouchCarry}))
    this.previous={time:s.time,players,cars:s.cars.map(c=>({...c})),plane:{...s.plane}}
  }
  sample(s:State,remainder:number,local:string):State{
    const before=this.previous
    if(!before||s.time<=before.time||s.time-before.time>1/NETWORK_HZ+1e-5||s.phase!=='playing')return s
    const t=Math.max(0,Math.min(1,remainder*NETWORK_HZ))
    const players=s.players.map((p,i)=>{
      const from=before.players[i]
      if(!from||from.id!==p.id||!from.alive||!p.alive||from.deaths!==p.deaths||
        p.car!==from.car||p.seat!==from.seat||p.car&&p.aim!=='hip'||from.motion==='plane'&&p.motion!=='plane'||
        Math.hypot(from.x-p.x,from.y-p.y,from.z-p.z)>2.7)return p
      const k=p.id===local||from.wing&&!p.wing?1:t
      // Large changes are clearance corrections, so honor them immediately.
      const lean=Math.abs(p.lean-from.lean)>.5?p.lean:mix(from.lean,p.lean,t)
      return {...p,...position(from,p,t),...blendWing(from,p,t),...blendStance(from,p,t),...blendSlide(from,p,t),lean,yaw:turn(from.yaw,p.yaw,k),pitch:mix(from.pitch,p.pitch,k)}
    })
    const cars=s.cars.map((car,i)=>{
      const from=vehicleSample(before.cars,car,i)
      if(!from)return car
      return {...car,...position(from,car,t),yaw:turn(from.yaw,car.yaw,t),
        flip:car.flip?mix(from.flip??0,car.flip,t):0,
        roll:mix(from.roll??0,car.roll??0,t),pitch:mix(from.pitch??0,car.pitch??0,t),
        steer:mix(from.steer??0,car.steer??0,t)}
    })
    return {...s,time:mix(before.time,s.time,t),players,cars,plane:position(before.plane,s.plane,t)}
  }
}
