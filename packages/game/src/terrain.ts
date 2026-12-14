import {mapId,type MapId,type State,type TerrainCut,type Vec} from './types.js'
import {ground,roadHeight,mountainSite,world} from './world.js'

const radius=3.2, maxDepth=.72, limit=48
type Landscape=Pick<State,'terrainCuts'|'config'>

// A cut is a smooth, compact bowl. Disjoint footprints make each height
// independent of insertion order and keep the untouched rim continuous.
export function terrainOffset(s:Landscape,x:number,z:number){
  if(!s.terrainCuts||s.config.mode!=='br')return 0
  for(const cut of s.terrainCuts){
    const dx=x-cut.x,dz=z-cut.z
    if(Math.abs(dx)>=cut.radius||Math.abs(dz)>=cut.radius)continue
    const weight=1-(dx*dx+dz*dz)/(cut.radius*cut.radius)
    if(weight>0)return -cut.depth*weight*weight
  }
  return 0
}

export function terrainHeight(s:Landscape,x:number,z:number){
  return ground(mapId(s.config),x,z)+terrainOffset(s,x,z)
}

export function terrainRoadHeight(s:Landscape,x:number,z:number){
  return roadHeight(mapId(s.config),x,z)+terrainOffset(s,x,z)
}

function openMountain(map:MapId,x:number,z:number){
  if(!mountainSite(x,z,radius,map))return false
  // Include closed and open doors, foundations, rocks and trees. Never
  // alter the cached map, which is shared by every room and the lobby.
  for(const b of world(map).boxes)
    if(Math.abs(b.x-x)<radius+.5+b.w/2&&Math.abs(b.z-z)<radius+.5+b.d/2)return false
  const base=ground(map,x,z)
  for(let i=0;i<8;i++){
    const angle=i*Math.PI/4
    const y=ground(map,x+Math.cos(angle)*radius,z+Math.sin(angle)*radius)
    if(map==='sanhok'&&y<6)return false
    if(Math.abs(base-y)>radius*.6)return false
  }
  return true
}

// Called only by confirmed simulation contacts, never a client command or
// trajectory preview. Replace, don't mutate: previous snapshots stay valid.
export function carveTerrain(s:State,at:Vec,tool:'pickaxe'|'frag'){
  if(s.config.mode!=='br'||s.phase!=='playing'||!Number.isFinite(at.x)||!Number.isFinite(at.y)||!Number.isFinite(at.z))return false
  if(tool!=='pickaxe'&&tool!=='frag')return false
  const layout=mapId(s.config)
  const gap=at.y-terrainHeight(s,at.x,at.z)
  if(gap<-.12||gap>(tool==='pickaxe'?.12:.85))return false
  const cuts=s.terrainCuts??[]
  const prior=cuts.find(c=>(at.x-c.x)**2+(at.z-c.z)**2<=1.15**2)
  const {x,z}=prior??at
  if(prior){
    if(prior.depth>=maxDepth)return false
  }else if(cuts.length>=limit||cuts.some(c=>(x-c.x)**2+(z-c.z)**2<(radius+c.radius)**2)||!openMountain(layout,x,z))return false
  if(s.cars.some(c=>(x-c.x)**2+(z-c.z)**2<(radius+3)**2))return false
  const depth=Math.min(maxDepth,(prior?.depth??0)+(tool==='pickaxe'?.24:.48))
  const cut:TerrainCut={x,z,radius,depth}
  s.terrainCuts=prior?cuts.map(c=>c===prior?cut:c):[...cuts,cut]
  // Loose items and already landed boxes must stay on the new surface.
  for(const l of s.loot){
    if((l.x-x)**2+(l.z-z)**2>=radius**2)continue
    if(l.y<=ground(layout,l.x,l.z)+.25)l.y=terrainHeight(s,l.x,l.z)
  }
  return true
}
