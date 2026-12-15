import {exteriorHeight} from './exteriorElevation.js'
import type {BrMap} from './types.js'
import type {CampHallBox,CampHallStair} from './exteriorCampHall.js'

export type Point=Readonly<{x:number;z:number}>
export type Bounds=Point&Readonly<{w:number;d:number}>
type Kind=CampHallBox['kind']
type Side='north'|'south'|'west'|'east'
export type Door=Readonly<{side:Side;entry:Point;inside:Point;width:number}>
export type Opening=readonly [mid:number,width:number,sill?:number,head?:number]

// Camp footprints are local metres. Keep the visible surface and walking
// support identical: a single set of boxes, split openings and ramp runs.
export function campBuilder(centre:Point,map:BrMap='sanhok'){
  const at=(x:number,z:number):Point=>({x:centre.x+x,z:centre.z+z})
  const rect=(l:number,r:number,n:number,s:number):Bounds=>({...at((l+r)/2,(n+s)/2),w:r-l,d:s-n})
  const ground=(x:number,z:number)=>{const p=at(x,z);return exteriorHeight(map,p.x,p.z)}
  function builder(){
    const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[],doors:Door[]=[]
    function solid(kind:Kind,l:number,r:number,n:number,s:number,lo:number,hi:number){
      if(r<=l||s<=n||hi<=lo)return
      const box:CampHallBox={kind,...rect(l,r,n,s),y:(lo+hi)*.5,h:hi-lo}
      const group=kind==='floor'||kind==='foundation'||kind==='roof'?floors:walls
      group.push(box)
      return box
    }
    function run(l:number,r:number,n:number,s:number,lo:number,hi:number,up:CampHallStair['up']){
      stairs.push({...rect(l,r,n,s),low:lo,high:hi,up})
    }
    function face(axis:'x'|'z',at:number,l:number,r:number,y:number,top:number,
        openings:readonly Opening[]=[],kind:Kind='wall',thick=.24){
      const span=(a:number,b:number,lo:number,hi:number,k:Kind)=>{
        if(axis==='x')solid(k,a,b,at-thick/2,at+thick/2,lo,hi)
        else solid(k,at-thick/2,at+thick/2,a,b,lo,hi)
      }
      let last=l
      for(const [mid,w,sill=0,head=sill?2.47:2.55] of openings){
        const a=mid-w/2,b=mid+w/2
        span(last,a,y,top,kind);span(a,b,y,y+sill,'sill');span(a,b,y+head,top,'lintel')
        last=b
      }
      span(last,r,y,top,kind)
    }
    function foundation(l:number,r:number,n:number,s:number){
      let min=Infinity,max=-Infinity
      for(let i=0;i<=24;i++)for(let j=0;j<=24;j++){
        const g=ground(l+(r-l)*i/24,n+(s-n)*j/24)
        min=Math.min(min,g);max=Math.max(max,g)
      }
      const base=max+.15
      solid('foundation',l,r,n,s,min-.14,base)
      return base
    }
    function approach(side:Side,wall:number,mid:number,width:number,base:number){
      const xAxis=side==='east'||side==='west',dir=side==='east'||side==='south'?1:-1
      const pos=(u:number,v:number)=>xAxis?at(u,v):at(v,u)
      const height=(u:number,v:number)=>xAxis?ground(u,v):ground(v,u)
      const span=width+.53,edge=wall+dir*.64
      const strip=(lo:number,hi:number,v:number,q:number)=>{
        const left=Math.min(lo,hi),right=Math.max(lo,hi)
        return xAxis?[left,right,v,q] as const:[v,q,left,right] as const
      }
      const v=mid-span/2,q=mid+span/2
      function bottom(u:number){
        return Math.min(height(u,mid),height(u,v),height(u,q))
      }
      solid('foundation',...strip(wall,edge,v,q),Math.min(base-.1,bottom(edge)-.17),base)
      let distance=1.85
      for(;distance<5.9&&(base-bottom(edge+dir*distance))>.34*distance;distance+=.25){}
      const end=edge+dir*distance
      const low=Math.min(base-.025,bottom(end)+.025)
      run(...strip(edge,end,v,q),low,base,xAxis?(dir>0?'-x':'x'):(dir>0?'-z':'z'))
      doors.push({side,entry:pos(end+dir*.83,mid),inside:pos(wall-dir*1.10,mid),width})
    }
    return {walls,floors,stairs,doors,solid,run,face,foundation,approach}
  }
  return {at,rect,ground,builder}
}
