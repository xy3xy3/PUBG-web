import {eye,solids,trace,type Player,type State,type Vec,type StanceWeights} from '@rift/game'
import type {CameraSide} from './controls.js'
import {Box3,MathUtils,Matrix4,Mesh,Vector3,type PerspectiveCamera} from 'three'

const pad=.11

// A standing helper kneels in the animation. Match that pose without changing
// the networked stance or forcing a second crouch on a swimmer or prone helper.
export function cameraEye(p:Player){
  const kneeling=p.motion==='ground'&&p.stance==='stand'&&p.task?.kind==='revive'
  return eye(kneeling?{...p,stance:'crouch'}:p)
}

// Test from the actual eye, not the smoothed pivot: during a drop the pivot
// can still be above a thin ceiling, leaving even a retracted camera outside.
export function fitPivot(s:State,origin:Vec,pivot:Vector3){
  // The rendered eye can also be below the physical eye or partway into
  // a lean. Sweep the full segment, including terrain and overhead steps.
  const distance=pivot.distanceTo(origin)
  if(distance<1e-6)return
  const free=trace(s,origin,pivot,pad)
  if(free<distance)pivot.lerp(origin,1-Math.max(0,free-.01)/distance)
}

export function pivotHeight(s:State,origin:Vec,y:number){
  const pivot=new Vector3(origin.x,y,origin.z)
  fitPivot(s,origin,pivot)
  return pivot.y
}

export type ShoulderHistory={peek:0|1;aim:0|1}
export function rememberShoulder(history:ShoulderHistory,lean:number,thirdPerson:boolean,aim:Player['aim']):ShoulderHistory{
  if(!thirdPerson||aim==='ads'||Math.abs(lean)<.08)return history
  const side=lean<0?1:0
  if(history.peek===side&&(aim!=='shoulder'||history.aim===side))return history
  return {peek:side,aim:aim==='shoulder'?side:history.aim}
}

export function leftShoulderWeight(side:CameraSide,lean:number,history?:ShoulderHistory){
  if(side==='lastPeek')return history?.peek??0
  if(side==='lastAim')return history?.aim??0
  return side==='left'?1:side==='right'?0:MathUtils.clamp(-lean,0,1)
}

// Local-space third-person boom. Frame the back below the horizon while
// walking; a closer shoulder view leaves more space on the open side.
// Narrow windows need both less lateral displacement and more depth: simply
// shrinking X leaves the near shoulder and hood outside the portrait frame.
export function followArm(aspect:number,fov:number,pitch:number,eyeHeight:number,
  shoulder:number,left:number,pace:number,carry=0,lean=0,pose?:StanceWeights){
  const {lerp,smoothstep,degToRad}=MathUtils
  const halfWidth=Math.max(.01,aspect*Math.tan(degToRad(fov)*.5))
  const narrow=1-smoothstep(halfWidth,.25,.85)
  const prone=pose?.prone??1-smoothstep(eyeHeight,.49,1.1)
  const crouch=pose?.crouch??1-smoothstep(eyeHeight,1.1,1.66)-prone
  const down=smoothstep(-pitch,.25,1.16)
  // The hip pose moves between the relaxed carry and the shoulder close-up
  // without changing the lens. The eye pivot already follows the head;
  // use only the magnitude of the lean to tighten the composition.
  const tuck=Math.abs(lean)
  // Move closer to the folded knees, but keep the camera behind the
  // extended legs when prone, including while changing shoulders.
  const walk=2.07+.14*pace-.19*crouch+.31*prone-.15*carry-.14*tuck
  const close=1.22-.06*tuck-.04*crouch+.32*prone
  const rear=lerp(walk,close,shoulder)+narrow*(.27+.2*shoulder)+.15*down
  const back=Math.max(rear,Math.min(4.65,lerp(.82,.90,shoulder)/halfWidth))
  const lateral=lerp(.315+.073*carry+.06*tuck+.047*crouch+.123*prone,.54,shoulder)
  const margin=lerp(.30,.44-.075*narrow,shoulder)
  const side=Math.min(lateral,margin*(back-.09)*halfWidth)
  const shift=1-2*left
  // Pass over, not through, the hood when changing shoulders.
  const upright=.335+.02*crouch+.04*pace-.052*carry-.035*tuck
  const lift=lerp(lerp(upright,.305,prone),.016-.012*tuck+.045*crouch+.135*prone,shoulder)
    +.05*narrow+.09*down+.30*(1-shift*shift)*shoulder
  // Looking up rotates the boom down. On narrow screens a long arm can
  // hit the floor and pull the camera into the prone avatar. Bias it just
  // above a flat floor; the actual terrain and cover sweep still runs next.
  const up=MathUtils.clamp(pitch,0,.4)
  const floor=(back*Math.sin(up)+.18-eyeHeight)/Math.cos(up)
  return new Vector3(side*shift,Math.max(lift,floor*(crouch+prone)),back)
}

// Do not toggle between body and first-person every other frame at a wall.
export function compressedView(distance:number,wasCompressed:boolean){
  return distance<(wasCompressed?.77:.68)
}

// Only mark near cover when the offset camera can see beyond the actor's view.
export function coverContact(s:State,origin:Vector3,forward:Vector3,cam:PerspectiveCamera){
  const point=origin.clone().addScaledVector(forward,6)
  const hit:{surface?:string}={}
  const distance=trace(s,origin,point,0,hit)
  if(distance>=5.999)return null
  point.copy(origin).addScaledVector(forward,distance)
  const ray=cam.getWorldDirection(new Vector3())
  const depth=point.clone().sub(cam.position).dot(ray)
  const end=cam.position.clone().addScaledVector(ray,depth+.2)
  if(trace(s,cam.position,end)<=depth+.1)return null
  return {point,surface:hit.surface}
}

// Project the posed hood and equipped helmet after animation, including the
// current lean and camera compression. Margins are in CSS pixels.
export function coverMarker(s:State,cam:PerspectiveCamera,contact:NonNullable<ReturnType<typeof coverContact>>,
  head:Mesh,height:number){
  head.updateWorldMatrix(true,true)
  const view=new Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const bounds=new Box3(),part=new Box3(),matrix=new Matrix4()
  head.traverseVisible(mesh=>{
    if(!(mesh instanceof Mesh))return
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    bounds.union(part.copy(g.boundingBox).applyMatrix4(matrix.multiplyMatrices(view,mesh.matrixWorld)))
  })
  const dx=2/(height*cam.aspect),dy=2/height
  const {min,max}=bounds.expandByVector(new Vector3(9*dx,9*dy,0))
  const pt=contact.point.clone().project(cam)
  if(Math.abs(pt.z)>1)return null
  const position=(x:number,y:number)=>({x:.5+.5*x,z:.5-.5*y})
  if(pt.x<min.x||pt.x>max.x||pt.y<min.y||pt.y>max.y)return position(pt.x,pt.y)
  if(!contact.surface)return null

  // Use the visible side of the same obstacle, then try above the helmet.
  // Hide the marker when the only alternative would float in open space.
  const onCover=(x:number,y:number)=>{
    if(Math.abs(x)>=1||Math.abs(y)>=1||Math.hypot(x/dx,y/dy)<15)return null
    const end=new Vector3(x,y,pt.z).unproject(cam)
    const hit:{surface?:string}={}
    end.lerp(cam.position,-6/end.distanceTo(cam.position))
    trace(s,cam.position,end,0,hit)
    return hit.surface===contact.surface?position(x,y):null
  }
  return onCover(pt.x<0?max.x:min.x,pt.y)??onCover(pt.x,max.y)
}

// A single ray can lose an entire wall on a grazing frame. Give the boom
// a tapered margin, so a corner eases the view in before it blocks the ray.
export function cameraReach(s:State,center:Vector3,offset:Vector3,previous:number,dt:number){
  const end=offset.clone().add(center)
  const length=offset.length()
  const limit=Math.max(0,trace(s,center,end,pad)-.065)
  if(length<.1||limit===0)return limit
  let reach=length
  const margin=pad+length/4
  const nearby=solids(s,(center.x+end.x)/2,(center.z+end.z)/2,
    Math.abs(offset.x)/2+margin,Math.abs(offset.z)/2+margin)
  const steps=Math.ceil(length/.022)
  for(const b of nearby){
    for(let i=1;i<=steps;i++){
      const t=i/steps,d=length*t
      if(d>=reach)break
      const clearance=Math.max(
        Math.abs(center.x+offset.x*t-b.x)-b.w/2,
        Math.abs(center.z+offset.z*t-b.z)-b.d/2,
        Math.abs(center.y+offset.y*t-b.y-b.h/2)-b.h/2
      )-pad
      reach=Math.min(reach,d+Math.max(0,clearance)/t)
    }
  }
  const target=Math.min(limit,reach-.065)
  if(!Number.isFinite(previous))return Math.max(0,target)
  return Math.max(0,Math.min(limit,MathUtils.damp(previous,target,previous>target?19:12,dt)))
}
