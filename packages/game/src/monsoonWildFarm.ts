import type {MonsoonLayout} from './monsoonLayout.js'

// A small farm beyond the east side of the camp. The island's eastbound
// street, not a new spur or district, supplies the approach between trees.
export const wildFarm=[
  {id:'camp-east-farm',x:81,z:-26,y:8,halfX:8.8,halfZ:10,fromX:81,fromZ:0}
] as const

export function buildWildFarm(a:MonsoonLayout){
  const [{x,z}]=wildFarm
  for(const [u,v,width,side] of [[x-4,z-4,7,-1],[x+4.75,z,7.5,1]]){
    a.building(u,v,width,7,1,'lodge')
    // Timber porch ends clear both the window openings and door path.
    for(const end of [-1,1])a.box('poi-post',u+(width/2-.23)*end,v+4.1,.2,.2,3.14)
    a.box('poi-timber',u,v+4.1,width-.2,.2,.23,3.14)
    a.box('poi-tank',u+2.35*side,v+4.55,.72,.72,.93)
  }
  // Parked threshing cart in the outer yard, facing the road. Its low
  // intake, hopper and canopy use the island's existing solid parts.
  const u=x-4,v=z+6.5
  for(const side of [-1,1])a.box('poi-metal',u+side*.96,v,.42,2.47,.76)
  a.box('poi-awning',u,v,1.8,2.6,1.15,.43)
  a.box('poi-awning',u,v-.66,2,1.38,.55,1.58)
  a.box('poi-metal',u,v+1.69,2.86,.83,.6)
  for(const side of [-1,1])a.box('poi-post',u+side*.78,v+.37,.09,.1,.94,1.58)
  a.box('poi-awning',u,v+.65,1.88,1.42,.13,2.52)
}
