import {exteriorAnchors} from './exteriorAnchors.js'
import {exteriorHeight} from './exteriorElevation.js'
import type {CampHall,CampHallBox,CampHallStair} from './exteriorCampHall.js'

type Point=Readonly<{x:number;z:number}>
type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
type Pitch=Readonly<{h:number;a:number;c:number}>
type Side='north'|'south'
type Door=Readonly<{side:Side;entry:Point;inside:Point;width:number}>
type Opening=readonly [mid:number,width:number,sill?:number,head?:number]
export type RozhokBuilding=CampHall&Readonly<{
  id:string;finish:'grey-flat'|'sand-plaster'|'blue-eave';bounds:Bounds;
  base:number;upper?:number;roof:CampHallBox;pitch?:Pitch;doors:readonly Door[]
}>
export type RozhokDistrict=CampHall&Readonly<{
  centre:Point;bounds:Bounds;buildings:readonly RozhokBuilding[];
  courts:readonly Bounds[];clearings:readonly Bounds[];paving:readonly Bounds[];waypoints:readonly Point[]
}>

const marker=exteriorAnchors('br').find(a=>a.name==='Rozhok')!
const centre={x:marker.east,z:marker.south}
const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
const rect=(l:number,r:number,n:number,s:number):Bounds=>({...at((l+r)/2,(n+s)/2),w:r-l,d:s-n})
const ground=(x:number,z:number)=>{const p=at(x,z);return exteriorHeight('br',p.x,p.z)}
export const exteriorRozhokArea:Bounds=rect(-68,65,-68,34)

// Original low-rise rooms on three existing grade bands. A bending single
// pedestrian street connects to both old approaches without new earthwork.
// The northern grass verge, river, roads and existing spans stay as they are.
function buildDistrict():RozhokDistrict{
  function builder(){
    const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:Door[]=[]
    function solid(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
      if(r<=l||s<=n||hi<=lo)return
      const result:CampHallBox={kind,...rect(l,r,n,s),y:(lo+hi)/2,h:hi-lo}
      const group=kind==='floor'||kind==='foundation'||kind==='roof'?floors:walls
      group.push(result)
      return result
    }
    function run(l:number,r:number,n:number,s:number,lo:number,hi:number,up:CampHallStair['up']){
      stairs.push({...rect(l,r,n,s),low:lo,high:hi,up})
    }
    function face(axis:'x'|'z',at:number,l:number,r:number,y:number,top:number,
        holes:readonly Opening[]=[],kind:Kind='wall',thick=.25){
      const span=(a:number,b:number,lo:number,hi:number,k:Kind)=>{
        if(axis==='x')solid(k,a,b,at-thick/2,at+thick/2,lo,hi)
        else solid(k,at-thick/2,at+thick/2,a,b,lo,hi)
      }
      let cursor=l
      for(const [mid,w,sill=0,head=sill?2.40:2.54] of holes){
        const a=mid-w/2,b=mid+w/2
        span(cursor,a,y,top,kind);span(a,b,y,y+sill,'sill');span(a,b,y+head,top,'lintel')
        cursor=b
      }
      span(cursor,r,y,top,kind)
    }
    function foundation(l:number,r:number,n:number,s:number){
      let lo=Infinity,hi=-Infinity
      for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
        const h=ground(l+(r-l)*i/24,n+(s-n)*j/24)
        lo=Math.min(lo,h);hi=Math.max(hi,h)
      }
      const base=hi+.155
      solid('foundation',l,r,n,s,lo-.18,base)
      return base
    }
    function door(side:Side,z:number,x:number,w:number,base:number,landing=.72){
      const sign=side==='north'?-1:1,edge=z+sign*landing,half=w/2+.26
      const lo=x-half,hi=x+half
      const lowEdge=(q:number)=>Math.min(ground(lo,q),ground(x,q),ground(hi,q))
      const strip=(a:number,b:number)=>[lo,hi,Math.min(a,b),Math.max(a,b)] as const
      solid('foundation',...strip(z,edge),Math.min(base-.09,lowEdge(edge)-.18),base)
      let length=1.55
      for(;length<6&&(base-lowEdge(edge+sign*length))>length*.34;length+=.24){}
      const end=edge+sign*length,low=Math.min(base-.024,lowEdge(end)+.027)
      run(...strip(edge,end),low,base,sign<0?'z':'-z')
      doors.push({side,width:w,entry:at(x,end+sign*.72),inside:at(x,z-sign*1.14)})
    }
    const shell=()=>({walls,floors,stairs,doors,entry:doors[0].entry})
    return {solid,face,foundation,run,door,shell}
  }

  const flats=(():RozhokBuilding=>{
    const g=builder(),l=8,r=30,n=-35,s=-18
    const base=g.foundation(l,r,n,s),upper=base+3.37,cap=upper+3.14,slab=.23
    g.door('south',s,16.8,2.78,base,1.03)
    g.door('north',n,16.1,2.63,base)
    const a=24.0,b=27.3,lowerZ=-22.8,upperZ=-30.25
    // True opening around the straight internal flight, not a stair in
    // the same solid slab. Landmark and exterior surfaces share this cut.
    for(const [x,X,z,Z] of [[l,a,n,s],[b,r,n,s],[a,b,n,upperZ],[a,b,lowerZ,s]])
      g.solid('floor',x,X,z,Z,upper-slab,upper)
    g.run(a,b,upperZ,lowerZ,base,upper,'-z')
    const roof=g.solid('roof',l-.23,r+.22,n-.24,s+.25,cap-slab,cap)!
    for(const floor of [base,upper]){
      const top=(floor===base?upper:cap)-slab,above=floor===upper
      g.face('x',n+.125,l,r,floor,top,[
        [11.78,2.55,1.07],[16.1,2.63,above?1.04:0],[21.78,2.83,1.09],[26.34,2.36,1.13],
      ])
      g.face('x',s-.125,l,r,floor,top,[
        [11.8,2.56,1.10],[16.8,2.78,above?1.02:0],[20.99,2.51,1.12],[26.31,2.49,1.10],
      ])
      g.face('z',l+.125,n+.25,s-.25,floor,top,[[-30.1,2.62,1.05],[-22.9,2.39,1.12]])
      g.face('z',r-.125,n+.25,s-.25,floor,top,[[-31.66,2.48,1.10],[-25.1,2.46,above?0:1.06],[-20.21,1.96,1.12]])
      g.face('z',20.3,n+.25,s-.25,floor,top,[[above?-31.65:-26.1,2.66]],'partition',.19)
    }
    g.solid('sill',9.3,12.1,-34.12,-32.75,base,base+.68)
    g.solid('sill',9.18,11.67,-21.32,-19.68,upper,upper+.71)
    for(const [axis,coord,q,Q] of [['z',a-.085,upperZ+.045,lowerZ+.15],
      ['z',b+.085,upperZ+.045,lowerZ+.15],['x',lowerZ+.15,a-.025,b+.025]] as const)
      g.face(axis,coord,q,Q,upper,upper+.93,[],'rail',.14)
    // Sightline from the small open-air upper landing looks down the east
    // approach; the lower side still has normal open height underneath.
    g.solid('floor',r,32.58,-27.41,-22.3,upper-slab,upper)
    for(const [axis,coord,q,Q] of [['x',-27.32,30.02,32.52],['x',-22.39,30.02,32.52],
      ['z',32.49,-27.38,-22.33]] as const)
      g.face(axis,coord,q,Q,upper,upper+.96,[],'rail',.14)
    return {...g.shell(),id:'bent-street-flats',finish:'grey-flat',bounds:rect(l,r,n,s),base,upper,roof}
  })()

  const cottage=(():RozhokBuilding=>{
    const g=builder(),l=-15,r=3,n=-22,s=-6
    const base=g.foundation(l,r,n,s),cap=base+3.06,top=cap-.22
    g.door('south',s,-6.55,2.58,base,1.12)
    g.door('north',n,-6.25,2.59,base)
    g.face('x',n+.125,l,r,base,top,[[-11.5,2.28,1.03],[-6.25,2.59],[-.46,2.42,1.12]])
    g.face('x',s-.125,l,r,base,top,[[-11.21,2.59,1.08],[-6.55,2.58],[-.14,2.25,1.03]])
    g.face('z',l+.125,n+.25,s-.25,base,top,[[-17.8,2.19,1.09],[-11.0,2.28,1.14]])
    g.face('z',r-.125,n+.25,s-.25,base,top,[[-18.1,2.41,1.00],[-10.71,2.54,1.08]])
    g.face('z',-2.85,n+.25,s-.25,base,top,[[-15.45,2.19]],'partition',.20)
    g.solid('sill',-14.42,-11.88,-20.87,-18.81,base,base+.68)
    g.solid('sill',-.89,1.86,-8.52,-6.74,base,base+.69)
    const roof=g.solid('roof',l-.35,r+.35,n-.35,s+.35,top,cap)!
    return {...g.shell(),id:'plaster-porch',finish:'sand-plaster',bounds:rect(l,r,n,s),base,roof,
      pitch:{h:1.84,a:3.95,c:0}}
  })()

  const west=(():RozhokBuilding=>{
    const g=builder(),l=-60,r=-43,n=-20,s=-8
    const base=g.foundation(l,r,n,s),cap=base+2.92,top=cap-.22
    g.door('south',s,-51.6,2.55,base,.83)
    g.door('north',n,-50.7,2.49,base,.71)
    g.face('x',n+.125,l,r,base,top,[[-56.73,2.27,1.15],[-50.7,2.49],[-45.7,2.37,1.14]])
    g.face('x',s-.125,l,r,base,top,[[-56.5,2.34,1.06],[-51.6,2.55],[-45.85,2.35,1.05]])
    g.face('z',l+.125,n+.25,s-.25,base,top,[[-15.14,2.77,1.03]])
    g.face('z',r-.125,n+.25,s-.25,base,top,[[-13.65,2.45,1.07]])
    g.face('z',-47.29,n+.25,-12.55,base,top,[[-16.05,2.10]],'partition',.19)
    g.solid('sill',-59.28,-56.94,-11.02,-8.63,base,base+.71)
    const roof=g.solid('roof',l-.3,r+.3,n-.27,s+.65,top,cap)!
    // Uneven low borders follow the natural lawn. The return passage does
    // not need to jump a shared foundation or cut back toward the cliffs.
    function lowBorder(along:'x'|'z',edge:number,start:number,end:number,stop:number){
      const count=Math.ceil((end-start)/2.4)
      for(let i=0;i<count;i++){
        const a=start+(end-start)*i/count,b=start+(end-start)*(i+1)/count
        const p=(v:number)=>along==='x'?ground(v,edge):ground(edge,v)
        const lo=Math.min(p(a),p(b))-.14,hi=Math.max(p(a),p(b))+stop
        g.face(along,edge,a,b,lo,hi,[],'sill',.23)
      }
    }
    lowBorder('x',3.7,-62.6,-54.7,.50)
    lowBorder('x',3.7,-48.51,-42.8,.47)
    lowBorder('z',-62.48,-8.4,3.72,.52)
    lowBorder('z',-42.92,-3.3,3.72,.48)
    return {...g.shell(),id:'blue-verge',finish:'blue-eave',bounds:rect(l,r,n,s),base,roof}
  })()

  const buildings=[flats,cottage,west]
  const courts=[rect(-62.9,-42.64,-8.4,3.94),rect(-18.8,4.34,-6.2,4.6),rect(33,48,-32.5,-19.3)]
  const paving=[
    rect(32.94,62.53,-36.5,-32.75),rect(33.1,37.3,-32.75,19),
    rect(8.7,34.2,-42.25,-38.04),rect(13.7,19.7,-16.9,-11.8),
    rect(-19.5,34.45,0.5,4.8),rect(-30.5,-17.8,-.7,3.6),
    rect(-53.54,-49.54,-7.1,4.46),rect(-56.9,-45.7,-26.4,-22.8),
  ]
  const clearings=[...paving,...courts,
    rect(7.08,33.6,-37.7,-14.5),rect(-16,3.7,-24.8,-3.0),rect(-62.8,-42.2,-25.4,-7),
  ]
  const waypoints=[
    [61,-34],[48,-32],[36,-31],[36,-41],[16.1,-41],[3,-39],[-6.25,-28],
    [-26,-25],[-40,-24],[-50.7,-26],[-51.6,5.5],[-41.2,9],[-21,8],[7,10],[38,22],
  ].map(([x,z])=>at(x,z))
  return {centre,bounds:exteriorRozhokArea,buildings,paving,courts,clearings,waypoints,
    entry:at(61,-34),walls:buildings.flatMap(b=>b.walls),floors:buildings.flatMap(b=>b.floors),
    stairs:buildings.flatMap(b=>b.stairs)}
}

let district:RozhokDistrict|undefined
export function exteriorRozhok():RozhokDistrict{return district??=buildDistrict()}
export function exteriorRozhokArrival(){return {...exteriorRozhok().entry,yaw:Math.atan2(-32,-1.5)}}
export function exteriorRozhokRoofHeight(b:CampHallBox,x:number,z:number){
  const roof=exteriorRozhok().buildings.find(s=>s.roof===b)
  if(!roof?.pitch)return
  const {h,a,c}=roof.pitch,w=b.w/2,d=b.d/2
  return b.y+b.h/2+h*Math.max(0,Math.min(1,(w-Math.abs(x-b.x))/(w-a),(d-Math.abs(z-b.z))/(d-c)))
}
