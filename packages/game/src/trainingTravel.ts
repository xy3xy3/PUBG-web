import {stageCircuit} from './trainingTour.js'
import {resetStride} from './sprintCarry.js'
import {clear} from './collision.js'
import {updatePickups} from './pickup.js'
import {terrainHeight} from './terrain.js'
import type {Input,Player,State} from './types.js'
import {world} from './world.js'

const prefix='station:'
const approaches=new Map([['drop-course',0],['drop-course:24',24],['drop-course:42',42]])
const landing='drop-zone'
export const stationId=(name:string)=>name.toLowerCase().replace(/ +/g,'-')
const arrivalOffsets=[[0,0],[2,0],[-2,0],[0,2],[0,-2],[2,2],[-2,2],[2,-2],[-2,-2]]

export const canTravelTraining=(p:Player)=>!p.bot&&p.alive&&!p.down&&!p.car&&!p.launched&&!p.burn&&!p.task&&
  (p.motion==='ground'||p.motion==='swim')

export function travelTraining(s:State,p:Player,i:Input){
  if(s.config.mode!=='training')return false
  const request=i.commands.find(c=>c.op==='practice'&&(c.id==='circuit-start'||c.id==='lagoon-start'||approaches.has(c.id)||c.id.startsWith(prefix)))?.id
  if(!request)return false
  if(request==='circuit-start')return stageCircuit(s,p)
  if(request==='lagoon-start')return stageCircuit(s,p,true)
  if(!canTravelTraining(p))return false
  const offset=approaches.get(request)
  const drop=offset!==undefined
  const key=drop?landing:request.slice(prefix.length)
  const map=world('training')
  const station=map.places.find(place=>stationId(place.name)===key)
  if(!station)return false
  for(const [dx,dz] of arrivalOffsets){
    const x=station.x+dx,z=station.z+dz+(offset??0)
    if(Math.max(Math.abs(x),Math.abs(z))>map.radius-2)continue
    const ground=terrainHeight(s,x,z)
    if(ground<.3||!clear(s,x,ground,z,1.85,.48))continue
    if(s.players.some(other=>other!==p&&other.alive&&Math.abs(other.y-ground)<2&&Math.hypot(other.x-x,other.z-z)<1.25))continue
    updatePickups(s,p,true)
    Object.assign(p,{x,y:ground+(drop?76:0),z,vx:0,vy:0,vz:0,stance:'stand',sprint:false,
      motion:drop?'fall':'ground',lean:0,aim:'hip',trigger:false,burst:0})
    if(drop)p.trainingTour={kind:'drop',offset}
    else delete p.trainingTour
    delete p.wallPose
    delete p.focus
    delete p.stanceTransition
    resetStride(p)
    delete p.jumping
    delete p.wing
    delete p.deploy
    delete p.chuteReleased
    delete p.scopeHold
    delete p.melee
    return true
  }
  return false
}
