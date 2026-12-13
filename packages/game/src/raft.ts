import type {Car,Input,Player,State,Vec} from './types.js'
import {clamp} from './events.js'
import {boatDraft,sweepKeel} from './motorboat.js'
import {terrainHeight} from './terrain.js'
import {fleet} from './vehicles.js'
import {sink} from './waterVehicles.js'

// Only the helmsman can choose a heading or request power. Each other
// seat contributes for one stroke per press, not one stroke per packet.
// See update 32.2 for the control scheme; 35.2 sets the two speed caps.
// The in-between tuning and stroke duration belong to this game.
export const STROKE_SECONDS=.6
export interface Stroke {id:string;seat:number;held:boolean;left:number}
export function sampleCrew(s:State,c:Car,inputs:Record<string,Input>){
  const crew:Stroke[]=[]
  for(const p of s.players){
    if(p.car!==c.id||!p.alive||p.down||!p.seat||p.aim!=='hip'||p.task)continue
    const input=inputs[p.id]
    const previous=c.strokes?.find(row=>row.id===p.id&&row.seat===p.seat)
    if(input?.movementGap){
      // Keep the latch; advanceRaft still expires the active stroke.
      if(previous)crew.push(previous)
      continue
    }
    if(!input||input.fire)continue
    const held=input.moveZ>.42
    const left=held&&!previous?.held?STROKE_SECONDS:previous?.left??0
    if(held||left>0)crew.push({id:p.id,seat:p.seat,held,left})
  }
  if(crew.length)c.strokes=crew
  else delete c.strokes
}

export function advanceRaft(s:State,c:Car,i:Input|undefined,dt:number){
  const spec=fleet.raft,thrust=i?.moveZ??0,turn=i?.moveX??0
  const assists=Math.min(3,c.strokes?.filter(row=>row.left>0).length??0)
  const cap=spec.cruise+(spec.max-spec.cruise)*assists/3
  const brake=i?.brake||thrust*c.speed<0
  const target=brake?0:thrust*(thrust<0?3.2:cap)
  const accel=brake?9:thrust?spec.drive+spec.boost*assists/3:1.15+.033*c.speed**2
  c.speed+=clamp(target-c.speed,-accel*dt,accel*dt)
  c.steer=turn*spec.steer/(1+.035*Math.abs(c.speed))
  c.rowing=brake?0:Math.sign(thrust)||Math.abs(Math.sign(turn))
  if(c.strokes){
    const next=c.strokes.map(row=>({...row,left:Math.max(0,row.left-dt)})).filter(row=>row.left>0||row.held)
    if(next.length)c.strokes=next
    else delete c.strokes
  }
  // Rotation in place still tests the full beam against piers and shores.
  if(c.speed||c.steer)sweepKeel(s,c,dt,c.steer*(c.speed<0?-1:1)*dt)
}

// A puncture is not an engine explosion. Evacuate each rider using the
// existing collision-tested exits. With every route blocked, the crew falls
// from the top instead of being moved through a pier or another boat.
export function settleRaftWrecks(s:State,dt:number,exit:(s:State,p:Player,c:Car)=>Vec|undefined){
  for(const c of s.cars){
    if(c.kind!=='raft'||c.hp>0)continue
    c.speed=0
    c.rowing=0
    delete c.strokes
    for(const p of s.players){
      if(p.car!==c.id)continue
      const at=exit(s,p,c)
      p.car=''
      p.seat=0
      p.burst=0
      p.aim='hip'
      p.task=null
      p.vx=p.vy=p.vz=0
      if(at){
        Object.assign(p,at)
        p.motion=at.y<=-1.22&&terrainHeight(s,at.x,at.z)<-1.25?'swim':'ground'
      }else{
        p.y=c.y+1.9
        p.motion='air'
      }
    }
    if(c.y<=-boatDraft)sink(s,c,dt)
  }
}
