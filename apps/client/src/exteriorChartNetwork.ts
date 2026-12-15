import {exteriorBlueprint,exteriorActiveBridges,exteriorActiveRoads,type BrMap} from '@rift/game'

// Draw the drivable network, not the authoring guide lines: those span
// dry approaches as well as water. Positive Z is south on the north-up chart.
export function exteriorChartNetwork(map:BrMap,pixels:number){
  const scale=pixels/exteriorBlueprint[map].extent
  const project=(x:number,z:number)=>[pixels*.5+x*scale,pixels*.5+z*scale] as const
  const roads=exteriorActiveRoads(map).map(road=>road.points.map(p=>project(p.x,p.z)))
  const bridges=exteriorActiveBridges(map).map(b=>{
    const dx=b.dx*b.length*.5,dz=b.dz*b.length*.5
    return [project(b.x-dx,b.z-dz),project(b.x+dx,b.z+dz)] as const
  })
  return {roads,bridges}
}
