import {height,clear} from './collision.js'
import {terrainHeight} from './terrain.js'
import type {Player,State} from './types.js'

// The same .32 m radius as the walker/world sweep. These upright supports
// are for movement only: not hit zones, cover, or a new floor to stand on.
const diameter=.32*2
const solid=(p:Player)=>p.alive&&!p.car&&!p.launched&&
  (p.motion==='ground'||p.motion==='air'&&!p.chuteReleased&&!p.emergencyChute)

// Earliest horizontal disc contact on a finite segment. Starting inside is
// possible on spawn, exit and snapshot correction: forbid only motion deeper
// in, never snap either avatar away. A coincident pair can separate freely.
function contact(s:State,p:Player,x:number,z:number,dx:number,dz:number){
  const length2=dx*dx+dz*dz
  if(length2<1e-18)return
  const rangeX=diameter+Math.abs(dx),rangeZ=diameter+Math.abs(dz)
  let t=1,other:Player|undefined
  for(const q of s.players){
    const rx=x-q.x,rz=z-q.z
    if(Math.abs(rx)>rangeX||Math.abs(rz)>rangeZ||p.id===q.id||!solid(q))continue
    if(p.y>=q.y+height(q)||q.y>=p.y+height(p))continue
    const inward=-(rx*dx+rz*dz)
    if(inward<=1e-12)continue
    const gap=rx*rx+rz*rz-diameter*diameter
    const disc=inward*inward-length2*gap
    if(disc<=0)continue
    const hit=gap<=0?0:gap/(inward+Math.sqrt(disc))
    if(hit<t||hit===t&&other&&q.id<other.id){t=hit;other=q}
  }
  if(other)return {t,other}
}

// Resolve only the moving avatar. A predicted copy has the same ID but not
// the same reference as the server player. The world sweep already accounts
// for walls; recheck redirected travel so sliding cannot cut a corner.
export function blockWalkers(s:State,p:Player,x:number,z:number,bound:number){
  if(!solid(p)||s.players.length<2)return
  let dx=p.x-x,dz=p.z-z
  const first=contact(s,p,x,z,dx,dz)
  if(!first)return
  const step=p.motion==='ground'?.34:0
  const canTravel=(ax:number,az:number)=>{
    const n=Math.ceil(Math.max(Math.abs(ax),Math.abs(az))/.28)
    for(let i=1;i<=n;i++){
      const X=x+ax*i/n,Z=z+az*i/n,y=Math.max(p.y,terrainHeight(s,X,Z))
      if(Math.abs(X)>bound||Math.abs(Z)>bound||y-p.y>.48||!clear(s,X,y+step,Z,height(p)-step))return false
    }
    return true
  }
  const {t,other}=first
  if(!canTravel(dx*t,dz*t)){p.x=x;p.z=z;p.vx=p.vz=0;return}
  x+=dx*t
  z+=dz*t
  const nx=x-other.x,nz=z-other.z
  const norm2=nx*nx+nz*nz
  const into=(dx*nx+dz*nz)/norm2
  dx=(dx-into*nx)*(1-t)
  dz=(dz-into*nz)*(1-t)
  const speed=Math.min(0,p.vx*nx+p.vz*nz)/norm2
  p.vx-=speed*nx
  p.vz-=speed*nz
  const next=contact(s,p,x,z,dx,dz)
  if(next){dx*=next.t;dz*=next.t;p.vx=p.vz=0}
  if(!canTravel(dx,dz)){dx=dz=0;p.vx=p.vz=0}
  p.x=x+dx
  p.z=z+dz
}
