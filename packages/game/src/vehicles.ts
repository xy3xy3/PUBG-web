import type {Car} from './types.js'

// Original Skeld fleet. Shared wheelbase and mounting points keep seat interpolation,
// collision sweeps and the first-person cabin aligned across all four body styles.
// Speeds are metres/second. Off-road traction scales forward drive, not braking.
export const vehicleTypes=['rover','coupe','sedan','buggy'] as const
export type VehicleType=typeof vehicleTypes[number]
export const fleet={
  rover:{name:'Jeep',         seats:4,hp:420,drive:11,boost:17,cruise:28,max:120/3.6,steer:.64,offroad:1,  tip:33},
  coupe:{name:'Sports coupe', seats:2,hp:315,drive:14,boost:21,cruise:34,max:150/3.6,steer:.59,offroad:.51,tip:39},
  sedan:{name:'Sedan',        seats:4,hp:375,drive:12,boost:18,cruise:31,max:135/3.6,steer:.6, offroad:.74,tip:36},
  buggy:{name:'Buggy',        seats:2,hp:275,drive:13,boost:18,cruise:100/3.6,max:125/3.6,steer:.71,offroad:1,  tip:41}
} as const satisfies Record<VehicleType,object>

// Old snapshots predate the fleet and always describe the original four-seat rover.
export const vehicleSpec=(car:Pick<Car,'kind'>)=>fleet[car.kind??'rover']
