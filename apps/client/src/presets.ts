import {defaultKit,guns,validKit,validSetup,type StartingKit} from '@rift/game'

const prefix='riftfall.armory.'

export function loadStartingKit():StartingKit{
  const fallback=defaultKit()
  try{
    const raw=localStorage.getItem(prefix+'starting')
    if(raw){
      const saved=JSON.parse(raw)
      if(validKit(saved)&&Object.hasOwn(guns,saved.primary)&&Object.hasOwn(guns,saved.secondary))return saved
    }
    const previous=localStorage.getItem('starting-kit')
    if(previous&&Object.hasOwn(guns,previous)&&guns[previous].slot===1)fallback.primary=previous
  }catch{
    // An unreadable profile falls back to a fresh set of items.
  }
  return fallback
}

export function saveStartingKit(value:StartingKit){
  if(!validKit(value))return false
  try{
    localStorage.setItem(prefix+'starting',JSON.stringify(value))
    return true
  }catch{return false}
}

export function matchKit(value:StartingKit):StartingKit{
  return {...value,primary:tdmKit(value.primary),secondary:tdmKit(value.secondary)}
}

export function loadPreset(id:string):string[]|undefined{
  try{
    const raw=localStorage.getItem(prefix+id)
    if(raw===null)return
    const mods:unknown=JSON.parse(raw)
    if(validSetup(id,mods))return mods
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
  if(!Object.hasOwn(guns,id)||guns[id].slot!==1)id='pulse'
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
