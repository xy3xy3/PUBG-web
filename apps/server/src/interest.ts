import type {Loot,Point,State,makeDelta} from '@rift/game'

type Delta=ReturnType<typeof makeDelta>
export type View='all'|'plane'|Point
export type LootWindow={view:View;seen?:Set<string>}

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

// A full frame replaces, rather than extends, a client's cache. 'all' needs
// no ID table and 'plane' can't see loose items at all.
export function keyframe(s:State,next:LootWindow){
  const loot=localLoot(s,next.view)
  if(typeof next.view==='object')next.seen=new Set(loot.map(l=>l.id))
  return {loot}
}

// Keep static rows already delivered: crossing back into a visited area
// should not retransmit them. On any change, either send the current row
// or evict it, so no stale item can survive a pickup, move or edit.
// The cache holds only live IDs, not extra item copies or motion history.
export function lootChanges(prev:State,s:State,{add,remove}:Delta){
  let edited:Set<string>|undefined,containers:Set<string>|undefined
  return (prior:LootWindow,next:LootWindow)=>{
    const {view}=next
    if(prior.view===view&&view==='all')return {add,remove}
    const known=prior.seen??(prior.view==='plane'?
      containers??=new Set(prev.loot.filter(l=>l.container).map(l=>l.id)):new Set(prev.loot.map(l=>l.id)))
    const recenter=prior.view!==view
    const changed=recenter?(edited??=new Set(add?.map(l=>l.id))):undefined
    const gone=remove?.filter(id=>known.has(id))??[]
    const put:Loot[]=[]
    for(const l of recenter?s.loot:add??[]){
      if(changed&&known.has(l.id)&&!changed.has(l.id)){
        // A role change must not inherit an unrestricted spectator cache.
        if((prior.view==='all'||view==='plane')&&!visible(l,view))gone.push(l.id)
        continue
      }
      if(visible(l,view))put.push(l)
      else if(known.has(l.id))gone.push(l.id)
    }
    if(typeof view==='object'){
      next.seen=known
      if(gone.length||put.length){
        next.seen=new Set(known)
        for(const id of gone)next.seen.delete(id)
        for(const l of put)next.seen.add(l.id)
      }
    }
    return {add:put.length?put:undefined,remove:gone.length?gone:undefined}
  }
}
