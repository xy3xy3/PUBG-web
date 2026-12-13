import type {Player} from '@rift/game'

// One offline render of our Pilot, with depth-masked Outfit meshes in a 5x2
// atlas: base, pack 1–3, armor 1–3, helmet 1–3. No second WebGL renderer.
type Worn=Pick<Player,'pack'|'armor'|'helmet'>
const poses=new Map<number,string>()
function tier(value:number){
  return Number.isInteger(value)&&value>=1&&value<=3?value:0
}
function layer(index:number){
  return `<span class="pilot-layer" style="background-position:${index%5*25}% ${index<5?0:100}%"></span>`
}
export function inventoryCharacter(p:Worn):string {
  const bag=tier(p.pack),vest=tier(p.armor.level),cap=tier(p.helmet.level)
  const key=bag+4*vest+16*cap
  let pose=poses.get(key)
  if(!pose){
    // The interactive slots beside the portrait already describe the items.
    const layers=layer(0)+(bag?layer(bag):'')+(vest?layer(3+vest):'')+(cap?layer(6+cap):'')
    pose=`<span class="pilot-sheet" aria-hidden="true"><span class="pilot-pose">${layers}</span></span>`
    poses.set(key,pose)
  }
  return pose
}
