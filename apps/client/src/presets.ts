import {defaultKit,guns,items,startingMedicines,validKit,validSetup,type StartingKit} from '@rift/game'

const prefix='riftfall.armory.'

export let limitedMedicineDefaults=false
export function loadStartingKit():Required<StartingKit>{
  limitedMedicineDefaults=false
  const fallback=defaultKit()
  try{
    const raw=localStorage.getItem(prefix+'starting')
    if(raw){
      const saved=JSON.parse(raw)
      if(validKit(saved)&&Object.hasOwn(guns,saved.primary)&&Object.hasOwn(guns,saved.secondary)){
        const medicines=startingMedicines(saved)
        limitedMedicineDefaults=saved.medicines===undefined&&Object.values(medicines).some(n=>n<2)
        return {...saved,medicines}
      }
    }
    const previous=localStorage.getItem('starting-kit')
    if(previous&&Object.hasOwn(guns,previous)&&guns[previous].slot===1&&guns[previous].category!=='Utility')fallback.primary=previous
  }catch{
    // An unreadable profile falls back to a fresh set of items.
  }
  return fallback
}

export function saveStartingKit(value:StartingKit){
  if(!validKit(value))return false
  try{
    localStorage.setItem(prefix+'starting',JSON.stringify({...value,medicines:startingMedicines(value)}))
    limitedMedicineDefaults=false
    return true
  }catch{return false}
}

export function matchKit(value:StartingKit):StartingKit{
  return {...value,primary:tdmKit(value.primary),secondary:tdmKit(value.secondary)}
}

// Only these local presets used to accept the removed sockets. Do not
// silently repair arbitrary server requests or other models' saved data.
const retired=new Set(['dot','holo','scope','suppressor','compensator','brake','shroud','grip','thumb','half','tilted','light'])
function migrateTwoSlotPreset(id:string,mods:unknown){
  if((id!=='storm'&&id!=='atlas')||!Array.isArray(mods)||mods.length>5)return
  const seen=new Set<string>()
  const kept:string[]=[]
  for(const key of mods){
    if(typeof key!=='string'||!Object.hasOwn(items,key))return
    const socket=items[key].socket
    if(!socket||seen.has(socket))return
    seen.add(socket)
    if(key==='stock'||key==='heavy')kept.push(key)
    else if(!retired.has(key))return
  }
  if(!validSetup(id,kept))return
  // A preview must not destroy an old selection. Write only on explicit save.
  return kept
}

export function loadPreset(id:string):string[]|undefined{
  try{
    const raw=localStorage.getItem(prefix+id)
    if(raw===null)return
    const mods:unknown=JSON.parse(raw)
    if(validSetup(id,mods))return mods
    return migrateTwoSlotPreset(id,mods)
  }catch{
    // Storage can be disabled or contain data from an older release.
  }
}

export function savePreset(id:string,mods:string[]){
  if(!validSetup(id,mods))return false
  try{
    localStorage.setItem(prefix+id,JSON.stringify(mods))
    return true
  }catch{
    return false
  }
}

export function tdmKit(id:string):string{
  if(!Object.hasOwn(guns,id)||guns[id].slot!==1||guns[id].category==='Utility')id='pulse'
  const mods=loadPreset(id)
  // Missing presets get the match default. Removing every mod is explicit.
  if(!mods)return id
  return id+'.'+(mods.length?mods.join('.'):'none')
}

export function lastModel(fallback:string){
  try{
    const id=localStorage.getItem(prefix+'model')
    if(id&&validSetup(id,[]))return id
  }catch{
    // Keep the selected TDM model as the fallback.
  }
  return fallback
}

export function rememberModel(id:string){
  if(!validSetup(id,[]))return
  try{
    localStorage.setItem(prefix+'model',id)
  }catch{
    // Browsing the armory still works without a persistent selection.
  }
}
