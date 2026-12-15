import {exteriorNetwork} from './exteriorElevation.js'
import type {ExteriorMap} from './exteriorInfrastructure.js'

export {exteriorBridgeHeight} from './exteriorInfrastructure.js'
export type {ExteriorRoad,ExteriorBridge} from './exteriorInfrastructure.js'

/** Dry carriageways and their approaches. Bridge decks are separate so
 * renderers never project a duplicate road onto the bottom of a river. */
export function exteriorRoads(map:ExteriorMap){return exteriorNetwork(map).roads}
export function exteriorBridges(map:ExteriorMap){return exteriorNetwork(map).bridges}
export function exteriorDeckHeight(map:ExteriorMap,x:number,z:number){
  return exteriorNetwork(map).deck(x,z)
}
/** Distance in metres to the nearest centreline, including decks.
 * Outside the 64 m shoulder search radius, returns Infinity. */
export function exteriorRoadDistance(map:ExteriorMap,x:number,z:number){
  return exteriorNetwork(map).roadDistance(x,z)
}
