import type {Weapon} from './types.js'

// The original 'scope' ID is kept in saved kits, pickups and network commands.
// The installed lens, not the current in-between zoom, chooses the HUD design.
export const optics={
  scope2:{min:2,max:2},scope3:{min:3,max:3},scope4:{min:4,max:4},
  scope:{min:3,max:6},scope8:{min:4,max:8}
} as const
export const isScope=(id:string):id is keyof typeof optics=>Object.hasOwn(optics,id)
export function zoomRange(w?:Weapon|null){
  const id=w?.mods.find(isScope)
  return id?optics[id]:undefined
}
