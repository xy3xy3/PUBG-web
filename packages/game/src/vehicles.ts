import type {Car} from './types.js'

// Original Skeld fleet. Shared wheelbase and mounting points keep seat interpolation,
// collision sweeps and the first-person cabin aligned across all four body styles.
// Speeds are metres/second. Off-road traction scales forward drive, not braking.
export const vehicleTypes=['rover','coupe','sedan','buggy'] as const
export type RoadVehicleType=typeof vehicleTypes[number]
export type VehicleType=RoadVehicleType|'boat'|'glider'
export const hasRoadTires=(car:Pick<Car,'kind'>)=>car.kind!=='boat'&&car.kind!=='glider'
export const fleet={
  rover:{name:'Jeep',         seats:4,hp:420,drive:11,boost:17,cruise:28,max:120/3.6,steer:.64,offroad:1,  tip:33},
  coupe:{name:'Sports coupe', seats:2,hp:315,drive:14,boost:21,cruise:34,max:150/3.6,steer:.59,offroad:.51,tip:39},
  sedan:{name:'Sedan',        seats:4,hp:375,drive:12,boost:18,cruise:31,max:135/3.6,steer:.6, offroad:.74,tip:36},
  buggy:{name:'Buggy',        seats:2,hp:275,drive:13,boost:18,cruise:100/3.6,max:125/3.6,steer:.71,offroad:1,  tip:41},
  boat:{name:'Motorboat',     seats:4,hp:360,drive:8,boost:11,cruise:20,max:25,steer:.62,offroad:0,tip:0},
  glider:{name:'Motor glider',seats:2,hp:260,drive:10,boost:12,cruise:21,max:26,steer:.56,offroad:1,tip:40}
} as const satisfies Record<VehicleType,object>

// Old snapshots predate the fleet and always describe the original four-seat rover.
export const vehicleSpec=(car:Pick<Car,'kind'>)=>fleet[car.kind??'rover']

// Cab mounts in vehicle space. Positive forward points toward the front axle.
// The buggy has one central cockpit and a raised, rear-facing pillion.
const rows=[0,1,2,3].map(i=>({x:i%2?.44:-.44,y:.762,forward:i<2?.47:-.62,facing:0}))
const tandem=[
  {x:0,y:.762,forward:.47,facing:0},
  {x:0,y:1.125,forward:-.805,facing:Math.PI}
]
const cockpit=[
  {x:0,y:.74,forward:.62,facing:0},
  {x:0,y:.86,forward:-.46,facing:0}
]
export function seatMount(seat:number,kind?:VehicleType){
  return (kind==='glider'?cockpit[seat]:kind==='buggy'?tandem[seat]:rows[seat])??rows[0]
}
