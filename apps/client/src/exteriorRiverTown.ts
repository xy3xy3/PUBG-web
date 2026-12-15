import {exteriorPaiNan} from '@rift/game'
import {hallBounds,surveySite} from './exteriorHall.js'

/** Measured grading and building collision come from the game package.
 * Keep the water clear: only tint small footpath landings and dry bases. */
export function riverTownSite(buildings=exteriorPaiNan()){
  if(!buildings.length)return
  const parts=buildings.map(model=>({model,finish:model.finish}))
  const footprint=buildings.map(hallBounds)
  const paving=buildings.flatMap((b,i)=>{
    const doors=b.doors.map(({width,entry,inside})=>({
      x:entry.x,z:entry.z,w:Math.abs(entry.x-inside.x)>.01?3.8:width+.85,
      d:Math.abs(entry.z-inside.z)>.01?3.8:width+.85,
    }))
    // Timber houses may project out over the river, so do not draw a land
    // pad under their whole silhouette. The terrain shader guards wet sand.
    if(b.finish==='timber')return doors
    const base=footprint[i]
    return [{...base,w:base.w+1.25,d:base.d+1.25},...doors]
  })
  return surveySite(parts,paving,footprint,true)
}
