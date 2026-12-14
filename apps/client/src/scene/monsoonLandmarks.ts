import type {Box} from '@rift/game'
import type {DistrictBatch} from './architecture.js'

const colors: Record<string,number>={
  wall:0xafaaa2,roof:0xa8a39a,deck:0xb7a694,stair:0xa9a09a,sill:0xbab5a4,
  'poi-concrete':0x9b978b,'poi-brick':0xb96d56,'poi-metal':0x5d7169,'poi-rock':0x858477,
  'poi-wood':0x93754d,'poi-thatch':0xb79b60,'poi-gold':0xb58b45,'poi-plaster':0xe1b989,'poi-tank':0x335a54,'poi-limestone':0xb4b49b,'poi-tile':0x995d3e,'poi-planks':0x96734a,'poi-post':0x5b4a38,'poi-rail':0x61503c,'poi-cloth':0xb96c54,'poi-awning':0x5d8d82,'poi-salt':0xd7d6ce,'poi-timber':0x775740,'poi-mast-leg':0x635659,'poi-mast-anchor':0x635659
}

/** Structural parts share world collision boxes; thin overhead detailing is visual. */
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
  if(key==='poi-mast-anchor'){
    // Draw the light-gauge lattice once, from the southwest leg. The braces
    // begin overhead so ground-level collision still matches the four legs.
    const span=2.15,midX=x+span/2,midZ=z+span/2
    for(let dy=2.6;dy<h-1.8;dy+=2.15){
      for(const face of [0,span]){
        patch.trim.box(0x635659,midX,y+dy,z+face,span,.09,.09)
        patch.trim.box(0x635659,x+face,y+dy,midZ,.09,.09,span)
        for(const dir of [-1,1]){
          patch.trim.box(0x786264,midX,y+dy+1.075,z+face,3.041,.065,.065,0,0,dir*Math.PI/4)
          patch.trim.box(0x786264,x+face,y+dy+1.075,midZ,.065,.065,3.041,dir*Math.PI/4)
        }
      }
    }
  }
  if(key==='poi-tank'){
    for(const edge of [-.24,.24])patch.trim.box(0x628279,x,y+h*(.5+edge),z,w+.06,.085,d+.06)
  }
  return true
}
