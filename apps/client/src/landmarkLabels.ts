import type {Point} from '@rift/game'
export type MapPlace = Point & {name:string}
type Label = MapPlace & {width:number}
const classic=new Set(['Bootcamp','Pai Nan','Quarry','Paradise Resort','Academy','Airfield','Dynamo Works','Relay City'])

/** Prefer the classic sites and shift neighbouring small labels away from them. */
export function landmarkLabels(places:readonly MapPlace[],center:Point,extent:number,font:number,
                               measure:(name:string)=>number):Label[]{
  const occupied:Label[]=[]
  const visible=places.filter(p=>Math.abs(p.x-center.x)<=extent&&Math.abs(p.z-center.z)<=extent)
  const sorted=[...visible].sort((a,b)=>Number(classic.has(b.name))-Number(classic.has(a.name)))
  for(const p of sorted){
    const width=measure(p.name)/2+font*.30
    if(width>=extent)continue
    const x=center.x+Math.max(width-extent,Math.min(extent-width,p.x-center.x))
    for(const dy of [1.23,-.66,2.5,-1.9,3.75,-3.1]){
      const z=center.z+Math.max(font-extent,Math.min(extent-font*.4,p.z-center.z+font*dy))
      if(occupied.some(l=>Math.abs(l.x-x)<l.width+width&&Math.abs(l.z-z)<font*1.12))continue
      occupied.push({x,z,name:p.name,width})
      break
    }
  }
  return occupied
}
