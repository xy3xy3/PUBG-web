import {exteriorAnchors} from './exteriorAnchors.js'
import {campBuilder,type Bounds,type Door,type Point} from './exteriorCampBuilder.js'
import type {CampHall,CampHallBox} from './exteriorCampHall.js'

export type ShelterHut=CampHall&Readonly<{
  id:'slate-trail-hut';finish:'ridge-stone-timber';base:number;bounds:Bounds
  roof:CampHallBox;pitch:Readonly<{rise:number;axis:'x';high:'east'}>;doors:readonly Door[]
}>
export type ShelterRock=Readonly<{shell:CampHallBox;shape:'ledge'|'marker';seed:number}>
export type ShelterSite=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly ShelterHut[];rocks:readonly ShelterRock[]
  overlook:Point;trail:readonly Point[];courts:readonly Bounds[];paving:readonly Bounds[]
  clearings:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Shelter')!
const centre={x:marker.east,z:marker.south}
const {at,rect,ground,builder}=campBuilder(centre,'br')
export const exteriorShelterArea=rect(36,97,15.8,55)
export const exteriorShelterFocus=at(62,32)

// Original daylight shelter and a grass hillside trail. The old road,
// valley floor and open panorama all remain existing terrain.
function buildSite():ShelterSite{
  const hut=(():ShelterHut=>{
    const g=builder(),l=42,r=58,n=26,s=39
    const base=g.foundation(l,r,n,s),cap=base+2.89,ceil=cap-.21
    g.approach('south',s,51,2.98,base)
    g.approach('east',r,31.5,2.73,base)
    g.face('x',n+.12,l,r,base,ceil,[
      [45.18,2.56,1.09,2.37],[50.76,2.63,1.10,2.36],[55.09,2.30,1.11,2.38],
    ])
    g.face('x',s-.12,l,r,base,ceil,[[45.77,2.63,1.11,2.37],[51,2.98],[55.74,2.30,1.10,2.41]])
    g.face('z',l+.12,n+.24,s-.24,base,ceil,[[29.18,2.42,1.20,2.40],[35.52,2.60,1.16,2.45]])
    g.face('z',r-.12,n+.24,s-.24,base,ceil,[
      [27.88,2.05,1.17,2.38],[31.5,2.73,0,2.49],[36.55,2.59,1.13,2.42],
    ])
    g.face('z',46.86,n+.24,s-.24,base,ceil,[[29.87,2.25],[35.78,2.39]],'partition',.18)
    g.solid('sill',42.44,44.95,36.17,38.37,base,base+.56)
    g.solid('sill',54.74,57.43,36.39,38.45,base,base+.59)

    // A low side canopy remains open on three edges, making the west
    // silhouette deliberately asymmetric against the much higher east roof.
    const soffit=base+2.32,outer=38.20
    g.solid('roof',outer,l,26.62,33.61,soffit,soffit+.17)
    for(const z of [27.02,33.21]){
      const x=outer+.32
      g.solid('column',x-.11,x+.11,z-.112,z+.112,ground(x,z)-.10,soffit)
    }
    const seatGround=Math.min(ground(39.92,29.12),ground(41.66,31.82))
    g.solid('sill',39.92,41.66,29.12,31.82,seatGround-.07,seatGround+.52)
    const roof=g.solid('roof',l-.38,r+.48,n-.34,s+.36,ceil,cap)!
    return {id:'slate-trail-hut',finish:'ridge-stone-timber',base,bounds:rect(l,r,n,s),roof,pitch:{rise:1.22,axis:'x',high:'east'},
      entry:g.doors[0].entry,doors:g.doors,walls:g.walls,floors:g.floors,stairs:g.stairs}
  })()

  const props=builder()
  function rock(shape:ShelterRock['shape'],x:number,z:number,w:number,d:number,height:number,seed:number):ShelterRock{
    const [l,r,n,s]=[x-w/2,x+w/2,z-d/2,z+d/2]
    let low=Infinity,high=-Infinity
    for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
      const y=ground(l+(r-l)*i/24,n+(s-n)*j/24);low=Math.min(low,y);high=Math.max(high,y)
    }
    return {shell:props.solid('column',l,r,n,s,low-.11,high+height)!,shape,seed}
  }
  const rocks=[rock('ledge',86.55,17.92,3.23,2.62,1.03,317),rock('marker',91.35,24.85,2.12,1.86,.82,392)]
  const courts=[rect(42.21,60.22,40.84,48.75)]
  const paving=[...courts,rect(48.36,53.50,38.88,47.19),rect(57.72,62.30,29.29,33.83),
    rect(37.80,42.18,26.17,34.15),rect(59.29,63.24,41.97,45.45)]
  const clearings=[...paving,rect(37.45,59.34,24.85,40.34),rect(84.35,88.79,16.27,19.63),rect(89.78,92.96,23.47,26.19)]
  const trail=[[51,46],[61,44],[67,37],[74,31],[81,27],[86,23]].map(([x,z])=>at(x,z)),overlook=trail.at(-1)!
  const waypoints=[[51,46],[51,31.5],[61.7,31.5],[65,38],[67,37],[74,31],[81,27],[86,23],
    [81,27],[74,31],[67,37],[61,44],[51,46]].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorShelterArea,buildings:[hut],rocks,overlook,trail,courts,paving,clearings,waypoints,entry:waypoints[0],
    walls:[...hut.walls,...props.walls],floors:hut.floors,stairs:hut.stairs}
}

let site:ShelterSite|undefined
export function exteriorShelter():ShelterSite{return site??=buildSite()}
export function exteriorShelterArrival(){
  const {entry,buildings}=exteriorShelter(),aim=buildings[0].doors[0].inside
  return {...entry,yaw:Math.atan2(aim.x-entry.x,entry.z-aim.z)}
}
export function exteriorShelterRoofHeight(b:CampHallBox,x:number,_z:number){
  const {roof,pitch}=exteriorShelter().buildings[0]
  if(b!==roof)return
  return b.y+b.h*.5+pitch.rise*Math.max(0,Math.min(1,(x-b.x+b.w*.5)/b.w))
}
