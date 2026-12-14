import {obstructed} from './collision.js'
import {afloat,boatDraft} from './motorboat.js'
import {updatePickups} from './pickup.js'
import {ride} from './movement.js'
import {terrainRoadHeight} from './terrain.js'
import {newTires} from './tires.js'
import {hasRoadEngine,hasRoadTires,vehicleSpec} from './vehicles.js'
import {world} from './world.js'
import type {Car,Player,State} from './types.js'

// Existing checkered line, west and north bends, east rollers, then the
// runway turn into the lagoon. A gate is a finite line, not a proximity
// radius: a driver must pass through it in the indicated direction.
export const circuitGates=[
  {x:-96,z:22,dx:0,dz:-1,label:'Start'},
  {x:-96,z:-74,dx:0,dz:-1,label:'West bend'},
  {x:-70,z:-96,dx:1,dz:0,label:'North straight'},
  {x:74,z:-96,dx:1,dz:0,label:'East bend'},
  {x:96,z:-71,dx:0,dz:1,label:'Rollers'},
  {x:96,z:15,dx:0,dz:1,label:'Turn right'},
  {x:80,z:31,dx:-1,dz:0,label:'Airstrip'},
  {x:18,z:31,dx:-1,dz:0,label:'Turn left'},
  {x:9,z:45,dx:0,dz:1,label:'Lagoon'}
]
export const lagoonGates=[
  {x:17,z:59,dx:1,dz:0,label:'Start'},
  {x:29,z:68,dx:0,dz:1,label:'East bend'},
  {x:20,z:77,dx:-1,dz:0,label:'South straight'},
  {x:-20,z:77,dx:-1,dz:0,label:'West bend'},
  {x:-29,z:68,dx:0,dz:-1,label:'Turn right'},
  {x:-20,z:59,dx:1,dz:0,label:'North straight'},
  {x:6,z:59,dx:1,dz:0,label:'Lagoon'}
]
export type TrainingTour=
  |{kind:'drive';car:string;water:boolean;prevX:number;prevZ:number;start?:number;splits:number[];at?:number}
  |{kind:'drop';offset:number;error?:number;at?:number}
const grid={x:-96,z:31},mooring={x:9,z:59}

// Never relocate another driver's vehicle. On foot, only offer a vacant
// stock vehicle at its bay or grid. Preserve cargo and vehicle identity.
export function trialCar(s:State,p:Player,water=false){
  if(s.config.mode!=='training'||s.phase!=='playing'||!p.alive||p.down||p.bot||p.task||p.burn||p.launched)return
  const free=(c:Car)=>c.hp>0&&(water?c.kind==='boat':hasRoadEngine(c))&&!c.airborne&&Math.abs(c.speed)<.6&&
    !s.players.some(q=>q.id!==p.id&&q.alive&&q.car===c.id)
  if(p.car)return p.motion==='drive'&&!p.seat?s.cars.find(c=>c.id===p.car&&free(c)):undefined
  if(p.motion!=='ground'&&!(water&&p.motion==='swim'))return
  const origin=water?mooring:grid
  const parked=s.cars.find(c=>free(c)&&!c.trunk?.length&&Math.hypot(c.x-origin.x,c.z-origin.z)<.8)
  if(parked||water)return parked
  const bays=world('training').vehicles
  return s.cars.find(c=>free(c)&&!c.trunk?.length&&bays.some((pos,i)=>
    c.id==='car'+i&&Math.hypot(c.x-pos.x,c.z-pos.z)<.8))
}

export function stageCircuit(s:State,p:Player,water=false){
  const c=trialCar(s,p,water)
  if(!c)return false
  const origin=water?mooring:grid
  const next:Car={...origin,id:c.id,kind:c.kind,y:water?-boatDraft:terrainRoadHeight(s,origin.x,origin.z),
    speed:0,yaw:water?Math.PI/2:0,hp:vehicleSpec(c).hp,fuel:100,trunk:c.trunk,trunkSequence:c.trunkSequence}
  if(hasRoadTires(c))next.tires=newTires(c)
  if(water?!afloat(s,next):obstructed(s,next))return false
  if(s.players.some(q=>q!==p&&q.alive&&Math.hypot(q.x-origin.x,q.z-origin.z)<4))return false
  if(!ride(s,p,next,0))return false
  updatePickups(s,p,true)
  delete p.melee
  delete p.scopeHold
  s.cars[s.cars.indexOf(c)]=next
  p.trainingTour={kind:'drive',car:next.id,water,prevX:origin.x,prevZ:origin.z,splits:[]}
  return true
}

// Only the authoritative simulation records timing and the actual touchdown.
// No client coordinates, times or points are accepted or used for standings.
export function tickTrainingTour(s:State,p:Player,dt:number){
  const run=p.trainingTour
  if(!run)return
  if(!p.alive||p.down||run.at!==undefined&&s.time-run.at>12){delete p.trainingTour;return}
  if(run.at!==undefined)return
  if(run.kind==='drop'){
    if(p.motion==='chute'||p.motion==='fall'||p.chuteReleased)return
    if(p.motion!=='ground'&&p.motion!=='swim'){delete p.trainingTour;return}
    const ring=world('training').places.find(q=>q.name==='Drop Zone')!
    run.error=Math.hypot(p.x-ring.x,p.z-ring.z)
    run.at=s.time
    return
  }
  const c=s.cars.find(v=>v.id===p.car)
  if(!c||c.id!==run.car||c.hp<=0||c.flooded||p.seat!==0){delete p.trainingTour;return}
  const gates=run.water?lagoonGates:circuitGates
  const g=gates[run.start===undefined?0:1+run.splits.length]
  const before=(run.prevX-g.x)*g.dx+(run.prevZ-g.z)*g.dz
  const after=(c.x-g.x)*g.dx+(c.z-g.z)*g.dz
  if(before<0&&after>=0){
    const t=-before/(after-before)
    const lateral=(run.prevX+(c.x-run.prevX)*t-g.x)*g.dz-(run.prevZ+(c.z-run.prevZ)*t-g.z)*g.dx
    if(Math.abs(lateral)<=(run.water?4:6)){
      const crossing=s.time-(1-t)*dt
      if(run.start===undefined)run.start=crossing
      else{
        run.splits.push(crossing-run.start)
        if(run.splits.length===gates.length-1)run.at=s.time
      }
    }
  }
  run.prevX=c.x;run.prevZ=c.z
}
