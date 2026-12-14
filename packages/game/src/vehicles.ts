import type {Car} from './types.js'

// Original Skeld fleet. Shared wheelbase and mounting points keep seat interpolation,
// collision sweeps and the first-person cabin aligned across all four body styles.
// Speeds are metres/second. Off-road traction scales forward drive, not braking.
export const vehicleTypes=['rover','coupe','sedan','buggy'] as const
export type RoadVehicleType=typeof vehicleTypes[number]
export type VehicleType=RoadVehicleType|'boat'|'glider'|'raft'|'bike'|'motorcycle'
export const hasMotor=(car:Pick<Car,'kind'>)=>car.kind!=='raft'&&car.kind!=='bike'
export const watercraft=(car:Pick<Car,'kind'>)=>car.kind==='boat'||car.kind==='raft'
export const hasRoadEngine=(car:Pick<Car,'kind'>)=>hasMotor(car)&&!watercraft(car)&&car.kind!=='glider'
export const hasRoadTires=(car:Pick<Car,'kind'>)=>hasRoadEngine(car)&&car.kind!=='motorcycle'
// Riftfall road speed caps, not a single reference build's measurements.
// Convert normal / boost km/h here; drive and boost remain accelerations.
const roadLimits=(normalKmh:number,boostKmh:number)=>({cruise:normalKmh/3.6,max:boostKmh/3.6})
export const fleet={
  motorcycle:{name:'Motorcycle',seats:2,hp:245,drive:16,boost:24,...roadLimits(115,141),steer:.61,offroad:.8,tip:52},
  rover:{name:'Jeep',         seats:4,hp:420,drive:11,boost:17,...roadLimits(95,107),steer:.64,offroad:1,  tip:33},
  coupe:{name:'Sports coupe', seats:2,hp:315,drive:14,boost:21,...roadLimits(120,150),steer:.59,offroad:.51,tip:39},
  sedan:{name:'Sedan',        seats:4,hp:375,drive:12,boost:18,...roadLimits(105,130),steer:.6, offroad:.74,tip:36},
  buggy:{name:'Buggy',        seats:2,hp:275,drive:13,boost:18,...roadLimits(90,110),steer:.71,offroad:1,  tip:41},
  boat:{name:'Motorboat',     seats:4,hp:360,drive:8,boost:11,cruise:20,max:25,steer:.62,offroad:0,tip:0},
  raft:{name:'Inflatable boat',seats:4,hp:500,drive:3.5,boost:5,cruise:25/3.6,max:60/3.6,steer:1.06,offroad:0,tip:0},
  bike:{name:'Mountain bike',seats:1,hp:100,drive:3.3,boost:4.4,cruise:12,max:62/3.6,steer:1.4,offroad:1,tip:0},
  glider:{name:'Motor glider',seats:2,hp:260,drive:10,boost:12,cruise:21,max:26,steer:.56,offroad:1,tip:40}
} as const satisfies Record<VehicleType,object>

// Old snapshots predate the fleet and always describe the original four-seat rover.
export const vehicleSpec=(car:Pick<Car,'kind'>)=>fleet[car.kind??'rover']

// Cab mounts in vehicle space. Positive forward points toward the front axle.
// The buggy has one central cockpit and a raised, rear-facing pillion.
const rows=[0,1,2,3].map(i=>({x:i%2?.44:-.44,y:.762,forward:i<2?.47:-.62,facing:0}))
export const motoShape={hub:.78,radius:.345,halfWidth:.43,halfLength:1.17,height:1.13} as const
const saddle=[
  {x:0,y:.825,forward:.105,facing:0},
  {x:0,y:.954,forward:-.475,facing:0}
]
const thwarts=rows.map(r=>({...r,y:.571}))
const tandem=[
  {x:0,y:.762,forward:.47,facing:0},
  {x:0,y:1.125,forward:-.805,facing:Math.PI}
]
const cockpit=[
  {x:0,y:.74,forward:.62,facing:0},
  {x:0,y:.86,forward:-.46,facing:0}
]
export function seatMount(seat:number,kind?:VehicleType){
  if(kind==='motorcycle')return saddle[seat]??saddle[0]
  if(kind==='bike')return {x:0,y:.91,forward:-.14,facing:0}
  if(kind==='raft')return thwarts[seat]??thwarts[0]
  return (kind==='glider'?cockpit[seat]:kind==='buggy'?tandem[seat]:rows[seat])??rows[0]
}

// Shared model-space dimensions for the rideable frame and the contact patch.
export const bikeShape={hub:.58,radius:.35,halfWidth:.35,halfLength:.95,height:1.09} as const
