import type {Box} from '@rift/game'
import type {DistrictBatch} from './architecture.js'

const colors: Record<string,number>={
  wall:0xafaaa2,roof:0xa8a39a,deck:0xb7a694,stair:0xa9a09a,sill:0xbab5a4,
  'poi-concrete':0x9b978b,'poi-brick':0xb96d56,'poi-metal':0x5d7169,'poi-rock':0x858477,
  'poi-wood':0x93754d,'poi-thatch':0xb79b60,'poi-gold':0xb58b45,'poi-plaster':0xe1b989,'poi-tank':0x335a54,'poi-limestone':0xb4b49b,'poi-tile':0x995d3e,'poi-planks':0x96734a,'poi-post':0x5b4a38,'poi-rail':0x61503c,'poi-cloth':0xb96c54,'poi-awning':0x5d8d82,'poi-salt':0xd7d6ce,'poi-timber':0x775740
}

/** All visible structural parts use the exact world-space collision boxes. */
export function monsoonLandmark(b:Box,patch:DistrictBatch){
  const key=b.kind
  if(!Object.hasOwn(colors,key)&&!key.startsWith('poi-'))return false
  const {x,y,z,w,d,h}=b
  const shade=colors[key]??(key.includes('wood')?0x93754d:key.includes('roof')?0x784f3c:0x9d988b)
  const batch=key.includes('metal')?patch.trim:patch.walls
  batch.box(shade,x,y+h/2,z,w,h,d)
  if(key==='roof'&&w*d>30){
    // A thin capped edge keeps the flat roof legible from the plane.
    const edge=.06, cap=y+h+.012
    for(const sign of [-1,1]){
      patch.trim.box(0xd1c9b6,x+sign*(w/2-edge/2),cap,z,edge,.024,d)
      patch.trim.box(0xd1c9b6,x,cap,z+sign*(d/2-edge/2),w,.024,edge)
    }
  }
  if(key==='poi-tank'){
    for(const edge of [-.24,.24])patch.trim.box(0x628279,x,y+h*(.5+edge),z,w+.06,.085,d+.06)
  }
  return true
}
