import type {BrMap} from '@rift/game'
import {bakeExteriorGrid} from '@rift/game/exterior-elevation'

self.onmessage=({data:map}:MessageEvent<BrMap>)=>{
  const buffer=bakeExteriorGrid(map)
  self.postMessage({map,buffer},{transfer:[buffer]})
}
