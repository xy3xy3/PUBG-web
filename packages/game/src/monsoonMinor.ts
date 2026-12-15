import type {MonsoonLayout} from './monsoonLayout.js'
import {monsoonReference,projectMonsoonReference} from './monsoonReference.js'

const names=['Tat Mok','Lakawi','Tambang','Na Kham','Ban Tai'] as const
export const monsoonMinorSites=names.map(name=>({...projectMonsoonReference(...monsoonReference[name]),name}))
type Local={x:number;z:number;u:number;v:number;w:number;d:number;y:number;fade:number}
const [tat,laka,tam,na,ban]=monsoonMinorSites
const pad=(p:{x:number;z:number},u:number,v:number,w:number,d:number,y:number,fade:number):Local=>
  ({x:p.x,z:p.z,u,v,w,d,y,fade})
const lots=[
  pad(tat,4,0,22,13,9,19),      // off the Khao–Mongnai through road
  pad(laka,-14,0,15,23,2.2,18), // western shore access and sheds
  pad(laka,13,9,11,11,-.52,7),  // shallow pans, separate from the sea
  pad(tam,-14,9,12,11,-.43,7),  // west-facing salt pans below the village
  pad(tam,15,-14,10,18,7,11),   // two lots above and west of the road
  pad(na,0,-4,25,17,6,14),      // mill yard, slightly inland
  pad(na,-29,-10,7,11,6,12),    // compact west cottage above the beach
  pad(na,31,-4,7,15,6,12),      // larger eastern court, north of the inlet
  pad(ban,0,-23,21,24,4,19),    // narrow point on the south shore
]
const smooth=(t:number)=>t*t*(3-2*t)
export function gradeMonsoonMinor(x:number,z:number,y:number,road:number){
  for(const p of lots){
    const dx=Math.abs(x-p.x-p.u),dz=Math.abs(z-p.z-p.v)
    if(dx>=p.w+p.fade||dz>=p.d+p.fade||road<3.25)continue
    const edge=Math.max(0,1-Math.hypot(Math.max(0,dx-p.w),Math.max(0,dz-p.d))/p.fade)
    // Stop short of the neighbouring shopfronts and balcony stairs.
    const clearance=p.x===tat.x?Math.min((x-21)/6,(z+254)/9):
      p.x===tam.x?Math.min((-243-x)/7,(209-z)/6):1
    const verge=Math.max(0,Math.min(1,(road-3.25)/2.75,clearance))
    if(edge===1&&verge===1)y=p.y
    else y+=(p.y-y)*smooth(edge)*smooth(verge)
  }
  return y
}
export function insideMonsoonMinor(x:number,z:number){
  return lots.some(p=>Math.abs(x-p.x-p.u)<p.w+2&&Math.abs(z-p.z-p.v)<p.d+2)
}

function boardwalk(a:MonsoonLayout,x:number,z:number,length:number,y:number,zAxis:boolean,openSide=0) {
  const width=2.2
  a.part('poi-planks',x,y-.2,z,zAxis?width:length,.2,zAxis?length:width)
  for(const s of [-1,1]){
    if(s===openSide||openSide===2)continue
    const dx=zAxis?s*1.04:0,dz=zAxis?0:s*1.04
    a.part('poi-rail',x+dx,y+.73,z+dz,zAxis?.08:length,.08,zAxis?length:.08)
    for(let i=0;i<=Math.ceil(length/4);i++){
      const u=(i/Math.ceil(length/4)-.5)*(length-.45)
      a.part('poi-post',x+dx+(zAxis?0:u),-.85,z+dz+(zAxis?u:0),.15,y+1.73,.15)
    }
  }
}

// The east works have a covered middle walk, reached directly from shore
// or from either outer pier. Stop each span at the adjoining deck to avoid
// overlapping timber surfaces; keep the two cross aisles free of rails.
function saltShelter(a:MonsoonLayout,x:number,z:number,deck:number){
  boardwalk(a,x+5.9,z,28,deck,false,2)
  for(const side of [-1,1]){
    boardwalk(a,x+4,z+side*3.5,4.8,deck,true,2)
    a.part('poi-post',x+4,-.8,z+side*.96,.18,deck+.8-.2,.18)
    for(const u of [9.8,14.6])
      a.part('poi-post',x+u,-.8,z+side*.96,.18,deck+.8+2.75,.18)
    a.part('poi-timber',x+12.2,deck+2.75,z+side*.96,5.5,.16,.2)
  }
  // The shaded bay is open end-to-end. Its stepped roof is solid from above.
  for(let i=0;i<4;i++)
    a.part('poi-wood',x+12.2,deck+2.91+i*.2,z,6,.2,4-i)
}

function salt(a:MonsoonLayout,x:number,z:number,east:boolean){
  const dir=east?1:-1
  const out=east?14:15
  const reach=east?38:20
  const deck=east?2.2:2.9
  for(const v of [-6,8]){
    boardwalk(a,x+dir*out-(east?4.5:0),z+v,reach,deck,false,v<0?1:-1)
    for(const u of [8,16,23]){
      if(!east&&u===23)continue
      const bank=x+dir*u
      // Expose the pale piles above the water surface, not just above the brine bed.
      for(const [px,pz,w,d,top] of [[bank,z+v+3,1.9,1.5,.44],[bank+.8,z+v+4.6,1.35,1.35,.30]]){
        a.part('poi-salt',px,-.78,pz,w,.88,d)
        a.part('poi-salt',px,.1,pz,w*.62,top-.1,d*.62)
      }
    }
  }
  boardwalk(a,x+dir*(east?21:19),z+1,14,deck,true,2)
  if(east){
    saltShelter(a,x,z+1,deck)
    for(const v of [-6,8])a.loot(x-13,z+v)
  }else{
    // The west-coast brine area has its own public path up to the ridge.
    for(const v of [-6,8])for(let i=0;i<15;i++)
      a.part('poi-planks',x-5+i*.45,deck-i*.22-.24,z+v,.47,.24,1.82)
  }
}

export function buildMonsoonMinor(a:MonsoonLayout) {
  const [t,l,m,n,b]=monsoonMinorSites
  const building=(p:{x:number;z:number},u:number,v:number,w:number,d:number,front:number,style:'store'|'lodge'|'works'='lodge',levels=1)=>
    a.building(p.x+u,p.z+v,w,d,front,style,levels)
  const stash=(p:{x:number;z:number},points:number[][])=>{ for(const [x,z] of points)a.loot(p.x+x,p.z+z) }
  // Tat Mok: a small hillside settlement, not another military compound.
  building(t,-10,-3,10,8,1,'lodge',2)
  building(t,10,-3,11,8,1,'store')
  building(t,4,8,8,6,-1)
  stash(t,[[-3,3],[12,5],[-13,4]])
  // Lakawi: tidal salt pans with lightweight wood walkways and edge sheds.
  building(l,-14,-12,11,8,1,'store')
  building(l,-14,17,11,8,-1,'store')
  salt(a,l.x,l.z,true)
  // Tambang: salt pans to the west, raised road and houses up to the east.
  building(m,15,-22,11,8,1)
  building(m,15,-6,9,7,-1,'store')
  salt(a,m.x-9,m.z+9,false)
  stash(m,[[10,-15],[21,-14]])
  // Na Kham: two mill ranges facing a yard and stacked timber.
  building(n,-12,-11,17,9,1,'works')
  building(n,11,-11,17,9,1,'works')
  for(const u of [-17,0,17])for(const v of [4,11]){
    const x=n.x+u,z=n.z+v
    a.box('poi-timber',x,z,6,2.15,.70)
    a.box('poi-timber',x,z,5.9,1.52,.46,.70)
    a.box('poi-timber',x,z,5.8,.8,.33,1.16)
  }
  for(const u of [-15,15])a.box('poi-concrete',n.x+u,n.z+15,16,.3,1.15)
  stash(n,[[-8,1],[8,1],[-8,10],[8,10]])
  // The mill sits between two residential pockets, not on its own.
  // Stagger the east doors and leave a single walk across both gates,
  // clear of the warehouse entrances and the first row of log piles.
  building(n,-29.5,-12,9,8,1)
  building(n,29,-11,9,8,1,'store')
  building(n,32,5.5,9,7.5,-1)
  for(const side of [-1,1]){
    const x=n.x+side*22.5
    a.box('poi-concrete',x,n.z-11,.32,11,1.75)
    a.box('poi-concrete',x,n.z+6,.32,12,1.75)
    for(const v of [-5.5,0])a.box('poi-concrete',x,n.z+v,.58,.58,2.06)
  }
  // Ban Tai: compact fishing village reached from the north, not a freight port.
  building(b,-12,-25,12,8,1)
  building(b,12,-24,13,9,1,'store')
  building(b,-13,-11,10,8,1)
  building(b,13,-9,10,8,1)
  boardwalk(a,b.x+4,b.z+9,28,4,true)
  stash(b,[[-2,-17],[4,-10],[9,-16],[-3,-5]])
}
