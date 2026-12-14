import {defaultMods,fits,guns,items,validSetup,validTrainingKit,weapon,type TrainingKit} from '@rift/game'

const storageKey='riftfall.training.gear.v1'
export const kitSlots=['primary','secondary','sidearm'] as const
export type KitSlot=typeof kitSlots[number]
export const gearSlots=['helmet','armor','pack'] as const
export const mounts=['optic','tip','grip','stock','mag'] as const
export type Mount=typeof mounts[number]
export function trainingModels(slot:KitSlot){
  return Object.keys(guns).filter(id=>guns[id].slot===(slot==='sidearm'?3:1)&&validSetup(id,[]))
}
export function optionsFor(id:string,mount:Mount){
  if(!validSetup(id,[]))return []
  const base=weapon(id)
  return Object.keys(items).filter(k=>items[k].socket===mount&&fits(base,k))
}

// A complete, game-local starting point. Don't inherit sockets from a previous
// model or change the user's per-model presets in the lobby.
export function suggestedSetup(id:string){
  if(!validSetup(id,[]))return ''
  const defaults=defaultMods(id)
  const mods=mounts.flatMap(mount=>{
    const options=optionsFor(id,mount)
    return options.length?[options.find(m=>defaults.includes(m))??options[0]]:[]
  })
  return [id,...mods].join('.')
}

export function changeMount(value:string,mount:Mount,choice:string){
  const [id,...mods]=value.split('.')
  if(!validSetup(id,mods)||choice&&!optionsFor(id,mount).includes(choice))return value
  const keep=mods.filter(m=>items[m].socket!==mount)
  if(choice)keep.push(choice)
  return [id,...keep].join('.')
}

export function readTrainingSet():TrainingKit|undefined{
  try{
    const raw=localStorage.getItem(storageKey)
    if(!raw)return
    const kit:unknown=JSON.parse(raw)
    if(validTrainingKit(kit))return kit
  }catch{/* Disabled storage and unrecognized saves never block practice. */}
}
export function saveTrainingSet(kit:TrainingKit){
  if(!validTrainingKit(kit))return false
  try{
    localStorage.setItem(storageKey,JSON.stringify(kit))
    return true
  }catch{return false}
}
