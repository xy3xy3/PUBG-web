import type {MonsoonLayout} from './monsoonLayout.js'
import {sanhokSites} from './sanhok.js'

/** Rural eastern terrace: two homes, an open drying shed, and rows of palms.
 * The east field has loose supplies rather than four identical houses. */
function orchard(a:MonsoonLayout,x:number,z:number){
  a.building(x-17,z-16,12,10,1,'lodge')
  a.building(x-18,z+13,10,9,-1,'store')

  // Monsoon's foliage renderer gives this trunk type coastal palm crowns.
  // Leave a walking aisle between rows, and breaks in the perimeter rails.
  function tree(u:number,v:number){
    const w=.54+.08*Math.sin(3*u+v)
    a.box('pine',x+u,z+v,w,w,w*17,-.4)
  }
  for(const v of [-23,-15,-7]){
    for(const u of [6,12,18,24])tree(u+(v===-15?1.1:0),v)
    for(const u of [9,21])a.loot(x+u,z+v+1)
  }
  for(const [u,v] of [[-30,-9],[-27,-20],[-7,-23],[-29,13],[-22,22],[-13,23],
    [-6,27],[6,26],[10,8],[18,8],[26,8],[28,15],[23,24]])tree(u,v)
  for(const [u,v,w,d] of [[10,-27,11,.22],[21,-27,5,.22],[28,-17,.22,9],[28,-7,.22,4],
    [-11,30,12,.22],[-26,15,.22,8],[14,28,11,.22]]){
    a.box('poi-rail',x+u,z+v,w,d,.15,.86)
    a.box('poi-rail',x+u,z+v,w,d,.13,.42)
    const posts=Math.ceil(Math.max(w,d)/4)
    for(let i=0;i<=posts;i++){
      const t=i/posts-.5
      a.box('poi-post',x+u+(w>d?t*w:0),z+v+(d>w?t*d:0),.23,.23,1.1)
    }
  }

  // A split drying bench leaves the centre of the thatched shed traversable.
  for(const u of [11,14,20,23])for(const v of [13,20])
    a.box('poi-post',x+u,z+v,.27,.27,2.9)
  for(let i=0;i<5;i++)a.box('poi-thatch',x+17,z+16.5,13.7,8.8-1.9*i,.26,2.9+.26*i)
  for(const u of [13.5,20.5]){
    a.box('poi-planks',x+u,z+19,4,.93,.86)
    a.box('poi-gold',x+u,z+19,3.55,.72,.16,.86)
    a.loot(x+u,z+17)
  }
  for(const [u,v] of [[-7,11],[-26,-10],[25,18]]){
    a.box('crate',x+u,z+v,1.5,1.3,1.2)
    a.loot(x+u,z+v-1.5)
  }
}

/** Twin open inspection halls flank a raised pedestrian gallery. It sits
 * east of the junction, spanning only the unpaved pedestrian approach.
 * Walking through at street level and taking the upper route both work. */
function eastDepot(a:MonsoonLayout,x:number,z:number){
  a.building(x-16,z-13,14,11,1,'barracks')
  a.building(x-16,z+14,18,11,-1,'works')
  a.building(x-15,z-26,14,8,1,'barracks')
  a.building(x-29,z-10,8,10,1,'station')
  a.box('cargo',x-29,z+12,2.6,7,2.5)
  a.box('cargo',x-23,z+25,7,2.6,2.55)
  a.box('cargo',x-13,z+25,7,2.6,2.55)
  a.box('cargo',x-14,z+25,7,2.6,2.55,2.55)
  const rise=3.25
  a.box('deck',x+14,z,4,16,.25,rise-.25)
  for(const side of [-1,1]){
    a.box('poi-metal',x+14+1.9*side,z,.2,16,.91,rise)
    const v=z+13*side
    // The covered halls have two full-height entrances and paired side
    // windows. They share the same collision geometry as the visible mesh.
    a.box('deck',x+14,v,12,10,.25,rise-.25)
    for(const end of [-1,1]){
      const u=x+14+5.85*end
      for(const corner of [-1,1]){
        a.box('poi-concrete',u,v+corner*3.25,.3,3.5,3)
        a.box('poi-brick',x+14+corner*3.95,v+end*4.85,3.5,.3,3)
      }
      a.box('sill',u,v,.3,3,1.06)
      a.box('poi-concrete',u,v,.3,3,.5,2.5)
      a.box('poi-metal',x+14,v+end*4.85,4.4,.3,.5,2.5)
      a.box('poi-metal',x+8.15,v+end*3,.3,.3,2.8,rise)
      a.box('poi-metal',x+15.85,v+end*3,.3,.3,2.8,rise)
      a.box('poi-concrete',x+19.85,v+end*3.25,.3,3.5,.86,rise)
    }
    a.box('poi-metal',x+12,v,8.7,7.2,.23,rise+2.8)
    a.box('poi-concrete',x+8.15,v,.3,10,.86,rise)
    a.box('poi-concrete',x+14,v+side*4.85,11.4,.3,.86,rise)
    a.box('deck',x+20.75,v,1.5,2.6,.25,rise-.25)
    for(let i=0;i<13;i++)a.box('stair',x+27.75-i*.5,v,.5,2.6,(i+1)*.25)
    a.box('fence',x+16,z+side*24,16,.35,1.6)
    a.box('poi-metal',x+28,z+side*8,6,.5,.88)
    a.box('crate',x+17.5,v+side*2.8,1.5,1.5,1.1)
    for(const [u,w] of [[14,13],[10,15],[17,10],[24,7],[19,21]])a.loot(x+u,z+w*side)
  }
}

export function buildEast(a:MonsoonLayout,siteName:string):boolean{
  if(siteName!=='Arrow Point'&&siteName!=='Tide Gate')return false
  const {x,z}=sanhokSites.find(p=>p.name===siteName)!
  if(siteName==='Arrow Point')orchard(a,x,z)
  else eastDepot(a,x,z)
  a.spawn(x-8,z)
  a.spawn(x+8,z)
  a.vehicle(x+5,z+16)
  return true
}
