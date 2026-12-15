import {monsoonReference} from './monsoonReference.js'
import type {BrMap} from './types.js'

export const exteriorReferenceSize={br:{grid:8160,nominal:8000},sanhok:{grid:4080,nominal:4000}} as const
// Approximate reference marker centroids. Erangel correspondences identify the
// role of the existing location, not a claim that its architecture matches.
// The numbers are geographic review inputs, not downloaded map/image assets.
const erangelReference:ReadonlyArray<readonly [string,number,number,string?]>=[
  ['Georgopol',1764,2562,'Freight Bay'],
  ['Pochinki',3607,4043,'Relay City'],
  ['Stalber',5733,1277,'North Array'],
  ['School',4268,3297,'Academy'],
  ['Sosnovka Military Base',4494,6492,'Airfield'],
  ['Mylta Power',7186,4393,'Dynamo Works'],
  ['Novorepnoye',6248,6099,'East Wharf'],
  ['Primorsk',1628,6140,'West Yard'],
  ['Rozhok',3913,2934],['Yasnaya Polyana',5418,2437],['Severny',3750,1282],
  ['Zharki',1201,1261],['Kameshki',6667,1121],['Lipovka',7046,3289],['Mylta',5978,4807],
  ['Gatka',2189,3913],['Hospital',1790,3094],['Ruins',3058,3236],['Quarry',1706,5222],
  ['Ferry Pier',2882,5618],['Mansion',6243,2993],['Prison',6277,3749],
  ['Shelter',5694,3860],['Farm',5443,4584],['Shooting Range',3346,1587],['Boatyard',3495,3155],
]


export type ExteriorAnchor=Readonly<{
  name:string; east:number; south:number; role?:string
}>
/**
 * Centroids, not spawn placements. Erangel role identifies the nearest
 * existing Riftfall concept requiring migration. No room layout is implied.
 */
export function exteriorAnchors(map:BrMap):ExteriorAnchor[]{
  const {grid,nominal}=exteriorReferenceSize[map]
  const targets=map==='br'?erangelReference:Object.entries(monsoonReference).map(([n,[x,z]])=>[n,x,z,n] as const)
  return targets.map(([name,x,z,role])=>({
    name,role,east:(x/grid-.5)*nominal,south:(z/grid-.5)*nominal,
  }))
}

/**
 * Resolve a labelled marker into a dry survey candidate. Harbour markers
 * intentionally sit near water, and the overview is not survey-grade.
 * Record the shift; don't silently move the original reference centroid.
 */
export function dryExteriorAnchor(
  anchor:ExteriorAnchor, height:(east:number,south:number)=>number, maxShift=180,
){
  const y=height(anchor.east,anchor.south)
  if(y>=1.25)return {east:anchor.east,south:anchor.south,y,shift:0}
  for(let shift=8;shift<=maxShift;shift+=8){
    const samples=Math.max(16,Math.ceil(shift*Math.PI/6))
    for(let i=0;i<samples;i++){
      const angle=i*2*Math.PI/samples
      const east=anchor.east+Math.cos(angle)*shift,south=anchor.south+Math.sin(angle)*shift
      const y=height(east,south)
      if(y>=1.25)return {east,south,y,shift}
    }
  }
  return null
}
