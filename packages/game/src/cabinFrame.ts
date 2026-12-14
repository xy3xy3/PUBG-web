import {Euler,Matrix3,Matrix4,Ray,Vector3} from 'three'
import {OBB} from 'three/examples/jsm/math/OBB.js'

// Model-local proxies for the opaque parts of roverFrame and variantFrame.
// Only the large panels and beams belong here, not glazing, trim or mirrors.
// Keep them static: transforming one query is cheaper than rotating every post.
function box(x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0){
  const rotation=new Matrix4().makeRotationFromEuler(new Euler(rx,ry,0,'YXZ'))
  return new OBB(new Vector3(x,y,z),new Vector3(w/2,h/2,d/2),new Matrix3().setFromMatrix4(rotation))
}
function beam(x:number,y:number,z:number,u:number,v:number,t:number,d:number){
  const dx=u-x,dy=v-y,dz=t-z
  return box(x+dx/2,y+dy/2,z+dz/2,d,Math.hypot(dx,dy,dz),d,Math.atan2(Math.hypot(dx,dz),dy),Math.atan2(dx,dz))
}

const rover=[
  box(0,1.774,.53,1.861,.149,2.718),box(0,1.673,1.799,1.852,.177,.137),
  box(0,1.678,-.757,1.811,.141,.111),box(0,1.193,1.834,1.795,.164,.086),
  box(0,1.058,-1.475,1.366,.164,1.115,-.06)
]
const front=-.631,rear=.865,base=1.354,top=1.698,half=.744
const sedan=[
  box(0,top+.026,(rear+front)/2,half*2+.116,.106,rear-front+.172),
  beam(-half,top,front,half,top,front,.055),beam(-half,top,rear,half,top,rear,.055)
]
for(const s of [-1,1]){
  rover.push(
    box(s*.882,1.38,-.876,.093,.697,.094,.36),box(s*.881,1.413,.079,.108,.637,.087),
    box(s*.881,1.413,1.058,.119,.638,.113),box(s*.893,1.383,1.475,.092,.629,.804),
    box(s*.746,1.389,1.825,.347,.641,.067),box(s*.884,1.692,.522,.104,.121,2.682)
  )
  const x=s*.853,u=s*half
  sedan.push(
    beam(x,1.023,-1.134,u,top+.012,front,.104),beam(x,1.067,base,u,top,rear,.106),
    beam(u,top,front-.053,u,top,rear+.044,.064),beam(x,1.052,-1.121,x,1.079,base,.055),
    beam(s*.85,1.064,-.034,u,top,-.034,.094),beam(x,1.07,.786,u,top,.721,.089)
  )
}

const local=new Ray(),point=new Vector3()
export function cabinContact(kind:'rover'|'sedan',origin:Vector3,direction:Vector3,entry:number){
  const sill=kind==='rover'?1.11:1.07
  if(origin.y+direction.y*entry<=sill)return
  // Keep the existing lower hull. A segment starting inside the hollow
  // upper volume must still find the opposite frame, roof or lower body.
  let nearest=Infinity
  if(direction.y<0){
    const t=(sill-origin.y)/direction.y
    if(Math.abs(origin.x+direction.x*t)<=1&&Math.abs(origin.z+direction.z*t)<=2.1)nearest=t
  }
  local.set(origin,direction)
  for(const part of kind==='rover'?rover:sedan){
    if(part.containsPoint(origin))return 0
    if(part.intersectRay(local,point))nearest=Math.min(nearest,point.distanceTo(origin))
  }
  return nearest
}
