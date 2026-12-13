import shots from './shots.json'

type Cue={offset:number;duration:number}
let cursor=0
function reserve(ms:number):Cue{
  const offset=cursor
  cursor+=ms
  return {offset:offset/1000,duration:ms/1000}
}

// Same order as pack-shots.py: paired takes followed by separate action sounds.
const lengths:Record<string,number>=shots.lengthMs
export const shotCues=new Map<string,Cue[]>()
for(const [id,takes] of Object.entries(shots.clips)){
  shotCues.set(id,takes.map(()=>reserve(lengths[id]??shots.slotMs)))
}
export const cycleCues=new Map(Object.entries(shots.cycles).map(([id,entry])=>[id,reserve(entry[2])]))
export const spriteSeconds=cursor/1000

// The supply series has its own synthesized, alternate-pitch cues instead of
// increasing the size of the downloaded sprite.
export const supplyNotes=new Map<string,number>([['aurora',226],['onyx',132],['ember',202],['iris',311]])
