import * as T from 'three'
import type {VehicleType} from '@rift/game'
import {Batch,tube} from './geometry.js'
import {iron,PI,sin,cos} from './fleet.js'

// A turned carcass, dished rim and inset face. Each ring shares its vertices;
// unlike nested cylinders there are no hidden end caps between successive bands.
// +X is outboard; the vehicle mirrors the complete wheel for the opposite side.
export function roadWheel(kind:VehicleType,coarse=false) {
  const b=new Batch(),rough=kind==='rover'||kind==='buggy',sport=kind==='coupe'
  const rim=kind==='rover'?0x605f54:kind==='buggy'?0x765e40:0x737876
  const lip=sport?.281:rough?.225:.239, t=rough?.159:.147
  const turn=(paint:number,profile:number[][],segments=20)=>{
    const g=new T.LatheGeometry(profile.map(([r,x])=>new T.Vector2(r,x)),segments)
    b.part(g,paint,0,0,0,1,1,1,0,0,-PI/2)
    g.dispose()
  }
  if(coarse){
    // The wheel stays independent for suspension, steering, loss and flats.
    turn(0x202121,[[.005,-t],[.401,-t],[.428,-t+.028],[.428,t-.029],[.396,t],[lip,t]],14)
    turn(rim,[[lip,t],[lip-.04,t+.008],[.006,t-.019]],14)
    return b
  }
  const r=rough?.411:.428
  turn(0x212220,[[.003,-t],[.371,-t],[r-.01,-t+.023],[r,-t+.045],
    [r,t-.04],[r-.009,t-.02],[.391,t],[.338,t+.011],[lip-.005,t]])
  // Shallow raised sidewall bands and moulded tyre shoulders, not extra
  // materials. Discontinuous tread belongs only to the all-terrain pair.
  turn(0x302f2d,[[.377,t+.005],[.355,t+.012]])
  if(rough)for(let i=0;i<24;i++){
    const a=i*PI/12
    b.box(0x2b2a27,0,.413*sin(a),.413*cos(a),.285,.078,.036,-a,i%2?.169:-.169)
  }else for(const s of [-1,1]){
    const x=s*.056
    turn(0x111314,[[r+.001,x-.006],[r+.001,x+.006]])
  }
  turn(rim,[[lip+.01,t-.008],[lip+.002,t+.017],[lip-.022,t+.021],[lip-.036,t+.007]])
  turn(0x292c2b,[[lip-.036,t+.007],[lip-.049,t-.019],[.015,t-.019]])
  const spokes=sport?5:rough?6:10
  for(let i=0;i<spokes;i++){
    const a=2*i*PI/spokes
    const distance=lip*.53
    b.box(sport?0x6b6f6f:rough?0x4f493e:0x595e5d,t+.001,distance*sin(a),distance*cos(a),.031,sport?.045:.05,lip*.77,-a,.066)
    if(sport)b.box(iron,t+.007,distance*sin(a+.195),distance*cos(a+.195),.018,.017,lip*.774,-a-.195,.04)
  }
  turn(rim,[[.111,t-.012],[.101,t+.009],[.077,t+.023],[.043,t+.023]],16)
  b.part(tube,iron,t+.023,0,0,.093,.027,.093,0,0,PI/2)
  // Dark inset details emphasize the rim depth without another material.
  const lug=new T.CylinderGeometry(.012,.012,.021,6,1,false)
  for(let i=0;i<5;i++){
    const a=i*2*PI/5
    b.part(lug,0x565550,t+.021,.066*sin(a),.066*cos(a),1,1,1,0,0,PI/2)
  }
  lug.dispose()
  return b
}
