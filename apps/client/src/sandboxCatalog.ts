import {fleet,items,guns,type SandboxSpawn} from '@rift/game'
import {t} from './i18n.js'

export const sandboxTabs={vehicle:'Vehicles',weapon:'Weapons',item:'Supplies',npc:'NPCs'}
export type SandboxTab=keyof typeof sandboxTabs
export const spawnKind=(tab:SandboxTab)=>tab==='item'?'weapon':tab

// The displayed variants and identifiers always come from the game's catalogs.
// Keep internal IDs out of the labels; search accepts either language or the ID.
export function sandboxOptions(tab:SandboxTab,query:string){
  const matches:{request:SandboxSpawn;label:string;detail:string}[]=[]
  const key=query.trim().normalize('NFKC').toLowerCase()
  const add=(id:string,name:string,subtitle:string,detail=t(subtitle))=>{
    const label=t(name)
    if([id,name,label,subtitle,detail].some(s=>s.normalize('NFKC').toLowerCase().includes(key)))
      matches.push({request:{kind:spawnKind(tab),id},label,detail})
  }
  if(tab==='vehicle'){
    for(const [id,v] of Object.entries(fleet))
      add(id,v.name,'',t(v.seats===1?'1 seat':'{0} seats',v.seats))
  }else if(tab==='npc'){
    for(const id of ['easy','normal','hard'])add(id,id[0].toUpperCase()+id.slice(1),'NPC')
  }else if(tab==='weapon'){
    for(const [id,g] of Object.entries(guns))add(id,g.name,g.category)
  }else{
    const labels={heal:'Medicines',boost:'Boost',throwable:'Throwables',mod:'Attachments',
      ammo:'Ammo',gear:'Gear',fuel:'Fuel',portable:'Portable'}
    for(const [id,item] of Object.entries(items)){
      if(item.kind==='weapon')continue
      const label=labels[item.kind]
      add(id,item.name,label,t(label)+(item.group?' · '+item.group:''))
    }
  }
  return matches
}
