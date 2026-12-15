import type {BrMap} from './types.js'

// Only the authored playable footprint and match pacing belong here. Distances
// are real simulation metres; no global transform is applied to buildings,
// characters, roads, vehicle speeds or local interaction distances.
type Phase=Readonly<{radius:number;wait:number;shrink:number;dps:number}>
type IslandSpec=Readonly<{
  radius:number
  flight:Readonly<{halfLength:number;offset:number;duration:number;reach:number}>
  reveal:number
  phases:readonly Phase[]
  drops:readonly [number,number,number]
}>

function schedule(spec:IslandSpec){
  let close=spec.reveal
  const ends=spec.phases.map(({wait,shrink})=>close+=wait+shrink)
  return {...spec,ends,close} as const
}

// Both islands currently fit a 900 m square. An expanded world needs its
// own dry flight endpoints and travel budget, not a different map label.
const compact:IslandSpec={
  radius:450,
  flight:{halfLength:326,offset:50,duration:18,reach:238},
  reveal:16,
  phases:[
    {radius:300,wait:41,shrink:47,dps:.75},
    {radius:205,wait:14,shrink:17,dps:1.25},
    {radius:138,wait:14,shrink:17,dps:2.5},
    {radius:90,wait:14,shrink:18,dps:4},
    {radius:57,wait:14,shrink:13,dps:6},
    {radius:33,wait:11,shrink:10,dps:8},
    {radius:17,wait:7,shrink:11,dps:11},
    {radius:7,wait:5,shrink:10,dps:15},
    {radius:0,wait:5,shrink:16,dps:18},
  ],
  drops:[60,135,200]
}

const islands={br:schedule(compact),sanhok:schedule(compact)}
// Older sessions omit the layout key.
export const islandScale=(map?:BrMap)=>map==='sanhok'?islands.sanhok:islands.br
