import type { State, Vec, Effect, Player } from './types.js'

export const point = ({x,y,z}:Vec):Vec => ({x,y,z})
export const distance = (a:Vec,b:Vec) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
export const clamp = (n:number,lo:number,hi:number) => Math.max(lo,Math.min(hi,n))
export const task = (p:Player,kind:string,time:number,target?:string) => { p.task={kind,duration:time,time,target} }

export function effect(s:State,kind:string,owner:string,at:Vec,data:Partial<Effect>={}) {
  const id=(s.events.at(-1)?.id ?? 0)+1
  s.events.push({id,kind,owner,...point(at),time:s.time,...data})
}
