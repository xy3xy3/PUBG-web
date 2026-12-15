import {exteriorNetwork} from './exteriorElevation.js'
import {exteriorBootcampActiveRoads} from './exteriorBootcampRoads.js'
import {exteriorParadiseActiveRoads} from './exteriorParadiseRoads.js'
import type {ExteriorBridge,ExteriorMap} from './exteriorInfrastructure.js'
import {exteriorPaiNanWalkCrossings,paiNanLegacyBridgeId} from './exteriorPaiNanProfile.js'

export {exteriorBridgeHeight} from './exteriorInfrastructure.js'
export type {ExteriorRoad,ExteriorBridge} from './exteriorInfrastructure.js'
export {exteriorActiveDeckHeight} from './exteriorElevation.js'

/** Dry carriageways and their approaches. Bridge decks are separate so
 * renderers never project a duplicate road onto the bottom of a river. */
export function exteriorRoads(map:ExteriorMap){return exteriorNetwork(map).roads}
/** Exploration rendering and charting use the same local replacements.
 * The originally authored network is still available independently. */
export function exteriorActiveRoads(map:ExteriorMap){
  const n=exteriorNetwork(map)
  if(map!=='sanhok')return n.roads
  return exteriorParadiseActiveRoads(n.roads,exteriorBootcampActiveRoads(n.roads,n.height),n.height)
}
export function exteriorBridges(map:ExteriorMap){return exteriorNetwork(map).bridges}
let activeSanhok:readonly ExteriorBridge[]|undefined
/** Render/map bridge list for the exploration viewer. The authored island
 * infrastructure and all original highway records remain independently
 * available through exteriorBridges; this swaps only the old local walk. */
export function exteriorActiveBridges(map:ExteriorMap){
  if(map!=='sanhok')return exteriorBridges(map)
  return activeSanhok??=[...exteriorBridges(map).filter(b=>b.id!==paiNanLegacyBridgeId),...exteriorPaiNanWalkCrossings()]
}
export function exteriorDeckHeight(map:ExteriorMap,x:number,z:number){
  return exteriorNetwork(map).deck(x,z)
}
/** Distance in metres to the nearest centreline, including decks.
 * Outside the 64 m shoulder search radius, returns Infinity. */
export function exteriorRoadDistance(map:ExteriorMap,x:number,z:number){
  return exteriorNetwork(map).roadDistance(x,z)
}
