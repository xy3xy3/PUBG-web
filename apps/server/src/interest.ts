import type {Loot,Point,State,makeDelta} from '@rift/game'

type Delta=ReturnType<typeof makeDelta>
export type View='all'|'plane'|Point

// Client draw limit: 34 m from the camera; tactical item pings: 40 m.
// Re-center only after travelling 24 m. Even then at least 104 m is
// covered, including camera offsets, interpolation and local prediction.
// An observer can cycle targets without notifying the server.
export function viewFor(s:State,id?:string,last?:View):View{
  if(s.config.mode!=='br'||!id)return 'all'
  const p=s.players.find(p=>p.id===id)
  if(!p?.alive)return 'all'
  if(p.motion==='plane')return 'plane' // aircraft is at 180 m
  if(typeof last==='object'&&(p.x-last.x)**2+(p.z-last.z)**2<=24**2)return last
  return {x:p.x,z:p.z}
}

function visible(l:Loot,view:View){
  // Airdrops are always shown on the map. Also keep death caches whole.
  return !!l.container||view==='all'||view!=='plane'&&(l.x-view.x)**2+(l.z-view.z)**2<=128**2
}

export function localLoot(s:State,view:View){
  return view==='all'?s.loot:s.loot.filter(l=>visible(l,view))
}

// Project the room's single authoritative diff onto a recipient's two
// consecutive windows. The common stationary case only visits changed IDs.
// Recompute membership on window changes even when the world is static.
export function lootChanges(prev:State,s:State,{add,remove}:Delta){
  let before:Map<string,Loot>|undefined,edited:Set<string>|undefined
  return (from:View,to:View)=>{
    if(from===to){
      if(to==='all'||!add&&!remove)return {add,remove}
      const old=before??=new Map(prev.loot.map(l=>[l.id,l]))
      const wasHere=(id:string)=>{const l=old.get(id);return !!l&&visible(l,from)}
      const gone=remove?.filter(wasHere)??[]
      const put:Loot[]=[]
      for(const l of add??[]){
        if(visible(l,to))put.push(l)
        else if(wasHere(l.id))gone.push(l.id)
      }
      return {add:put.length?put:undefined,remove:gone.length?gone:undefined}
    }
    const changed=edited??=new Set(add?.map(l=>l.id))
    const gone=new Set(localLoot(prev,from).map(l=>l.id))
    const put:Loot[]=[]
    for(const l of s.loot){
      if(!visible(l,to))continue
      if(!gone.delete(l.id)||changed.has(l.id))put.push(l)
    }
    return {add:put.length?put:undefined,remove:gone.size?[...gone]:undefined}
  }
}
