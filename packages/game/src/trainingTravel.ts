import {resetStride} from './sprintCarry.js'
import {clear} from './collision.js'
import {updatePickups} from './pickup.js'
import {terrainHeight} from './terrain.js'
import type {Input,Player,State} from './types.js'
import {world} from './world.js'

const prefix='station:'
const dropId='drop-course'
const landing='drop-zone'
export const stationId=(name:string)=>name.toLowerCase().replace(/ +/g,'-')
const arrivalOffsets=[[0,0],[2,0],[-2,0],[0,2],[0,-2],[2,2],[-2,2],[2,-2],[-2,-2]]

export const canTravelTraining=(p:Player)=>!p.bot&&p.alive&&!p.down&&!p.car&&!p.launched&&!p.burn&&!p.task&&
  (p.motion==='ground'||p.motion==='swim')

export function travelTraining(s:State,p:Player,i:Input){
  if(s.config.mode!=='training'||!canTravelTraining(p))return false
  const request=i.commands.find(c=>c.op==='practice'&&(c.id===dropId||c.id.startsWith(prefix)))?.id
  if(!request)return false
  const drop=request===dropId
  const key=drop?landing:request.slice(prefix.length)
  const map=world('training')
  const station=map.places.find(place=>stationId(place.name)===key)
  if(!station)return false
  for(const [dx,dz] of arrivalOffsets){
    const x=station.x+dx,z=station.z+dz
    if(Math.max(Math.abs(x),Math.abs(z))>map.radius-2)continue
    const ground=terrainHeight(s,x,z)
    if(ground<.3||!clear(s,x,ground,z,1.85,.48))continue
    if(s.players.some(other=>other!==p&&other.alive&&Math.abs(other.y-ground)<2&&Math.hypot(other.x-x,other.z-z)<1.25))continue
    updatePickups(s,p,true)
    Object.assign(p,{x,y:ground+(drop?76:0),z,vx:0,vy:0,vz:0,stance:'stand',sprint:false,
      motion:drop?'fall':'ground',lean:0,aim:'hip',trigger:false,burst:0})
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
