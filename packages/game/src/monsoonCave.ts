import type {MonsoonLayout} from './monsoonLayout.js'

export const caveLabel={name:'Cave',x:150,z:229}
const {x:cx,z:cz}=caveLabel
const floor=4.8
function smooth(a:number,b:number,t:number){
  const v=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return v*v*(3-2*v)
}
export function insideCave(x:number,z:number){
  return Math.abs(x-cx)<23&&Math.abs(z-cz)<32
}
export function caveGround(x:number,z:number,y:number){
  const u=x-cx,v=z-cz
  if(Math.abs(u)>23||Math.abs(v)>35)return y
  const influence=(1-smooth(11,23,Math.abs(u)))*(1-smooth(17,35,Math.abs(v)))
  const pool=(1-smooth(2.5,5.3,Math.hypot((u-7)*1.15,v+1)))*5.5
  return y+(floor-pool-y)*influence
}
export function buildCave(a:MonsoonLayout){
  const part=(kind:string,u:number,y:number,v:number,w:number,h:number,d:number)=>
    a.part(kind,cx+u,y,cz+v,w,h,d)
  // Two portals join an open central shaft. All rocks are physical geometry.
  for(const s of [-1,1]){
    for(const end of [-1,1]){
      part('poi-limestone',s*10.7,4.35,end*9.8,4.1,6.9,14.4)
      part('poi-rock',s*13.8,6.6,end*10.4,3,5.3,12)
      part('poi-limestone',s*11.05,5.4,end*18.8,4.8,4.7,3.7)
      part('poi-rock',s*8.7,10.5,end*16.8,5.5,3.2,4.1)
    }
    part('poi-rock',s*11.6,5.8,0,4.4,5.4,7.2)
  }
  for(const v of [-13,13]){
    part('poi-limestone',0,10.65,v,22.8,1.25,12.4)
    part('poi-rock',0,11.88,v-.35,20,1.6,10.6)
    part('poi-limestone',-1.1,13.47,v-1,14.5,1.95,8.1)
  }
  // Dry dig platforms near the mouths and shaft. Keep the walk lane and pool open.
  for(const [x,z] of [[-5.9,-16],[-6,-10],[-6,3],[-5.5,11],[-6,16],[4,-16],[4,14],[2,17],[1,-10],[-7,-3],[-7,7],[1,9]]){
    a.loot(cx+x,cz+z)
  }
  a.box('crate',cx-7.8,cz-12.5,1.65,1.45,1.12)
  a.box('crate',cx+7.8,cz+11.8,1.65,1.45,1.08)
}
