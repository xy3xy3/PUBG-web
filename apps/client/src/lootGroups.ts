import {items,packRoom,promptFor,type Command,type Item,type Loot,type Player,type State} from '@rift/game'

const packOrder=['Medicines','Ammo','Throwables','Attachments','Other items'] as const
type PackLabel=typeof packOrder[number]
const packLabel:Record<Item['kind'],PackLabel>={
  heal:'Medicines',boost:'Medicines',ammo:'Ammo',throwable:'Throwables',mod:'Attachments',
  fuel:'Other items',portable:'Other items',gear:'Other items',weapon:'Other items'
}

// Only group the local pack for display. Preserve pickup order within a
// category, and keep the server's bag and nearby loot order untouched.
export function packGroups(bag:Player['bag']){
  const groups=new Map<PackLabel,[string,number][]>(packOrder.map(label=>[label,[]]))
  for(const row of Object.entries(bag)){
    if(row[1]>0)groups.get(packLabel[items[row[0]].kind])!.push(row)
  }
  return [...groups].filter(([,rows])=>rows.length)
}

// The prompt already resolves higher-priority interactions (e.g. rescuing a teammate).
export function opensContainer(s:State,p:Player){
  if(p.task)return false
  const prompt=promptFor(s,p)
  return prompt==='Open cache'||prompt==='Open airdrop'
}

type Source={id:string; label:'Ground'|'Cache'|'Airdrop'; owner?:string; rows:Loot[]}
export function lootGroups(local:Loot[],players:Pick<Player,'id'|'name'>[]){
  const groups=new Map<string,Source>()
  // Keep the first (nearest) source first; never merge distinct server loot IDs.
  for(const row of local){
    const id=row.container??''
    let group=groups.get(id)
    if(!group){
      const label=!id?'Ground':id.startsWith('drop')?'Airdrop':'Cache'
      const owner=id.startsWith('cache-')?players.find(p=>p.id===id.slice(6))?.name:undefined
      group={id,label,owner,rows:[]}
      groups.set(id,group)
    }
    group.rows.push(row)
  }
  return [...groups.values()]
}

// Gear and direct equip can bypass backpack space. The server rechecks actual capacity.
export function fitsInPack(p:Player,l:Loot){
  const kind=items[l.item].kind
  return kind==='weapon'||kind==='gear'||kind==='mod'?l.count:Math.min(l.count,packRoom(p,l.item))
}

export function splitAction(c:Command,total:number,shift:boolean,custom:boolean,altRight=false):Command|'choose'|undefined {
  if(total<2||!['take','use'].includes(c.op))return
  if(custom)return 'choose'
  // Alt + secondary click is retrieve-only, never a shortcut to discard.
  if(shift||altRight&&c.op==='take'&&c.trunk)return {...c,op:c.op==='take'?'take':'drop',count:Math.floor(total/2)}
}
