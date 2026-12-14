import * as T from 'three'
import {motoShape,seatMount,type Car} from '@rift/game'
import {Batch,soft,padded,tube} from './geometry.js'
import {crown} from './coachwork.js'
import {loft,Fleet,black,iron,bone,aluminium,sides,PI} from './fleet.js'

const crimson=0x733930,ember=0x994930,brass=0x987444
const {hub,radius}=motoShape
const axis=PI/2

// Original Mesa scrambler. Both LODs share the stepped saddle, tank profile,
// wheels and bright fork. The two moving wheels use a single cached mesh.
export function motoFrame(far=false){
  const b=new Batch()
  b.box(iron,0,.43,0,.364,.36,.606)
    .box(crimson,0,.741,.33,.24,.109,1.06,.12)
    .box(ember,0,.834,.73,.27,.072,.41,.13)
    .box(black,0,.89,.909,.214,.089,.063)
    .box(iron,0,.974,-.68,.178,.17,.161,.15)
  for(const sign of sides){
    const x=.128*sign
    b.beam(brass,[x,.342,-hub],[x,1.025,-.572],.056)
      .beam(black,[x,radius,hub],[x,.366,-.092],.084)
    if(!far)b.beam(iron,[x,.36,.038],[x,.827,.664],.056)
  }
  if(far){
    b.box(crimson,0,.778,-.35,.47,.376,.596,.26)
      .box(black,0,.846,.274,.345,.113,1.09,.19)
      .box(black,0,1.092,-.485,.79,.061,.057)
    for(const sign of sides)b.part(tube,black,0,radius,sign*hub,radius*2,.175,radius*2,0,0,axis)
    return b
  }
  // The front mudguard follows the tyre instead of floating as a flat plank.
  const guard=crown([[-1.086,.078,.633],[-.975,.102,.714],[-.787,.102,.756],[-.636,.094,.727],[-.542,.08,.657]],.049)
  b.part(guard,ember,0,0,0)
  guard.dispose()
  b.part(loft([[-.651,.06,.083,.781],[-.524,.22,.19,.792],[-.331,.239,.18,.772],[-.206,.194,.098,.716],[-.13,.1,.061,.69]],14),crimson,0,0,0)
    .box(bone,0,.956,-.433,.065,.022,.272,-.025)
    .part(tube,black,0,.965,-.391,.074,.02,.074)
    .part(tube,aluminium,0,.967,-.736,.2,.095,.2,axis)
    .part(tube,bone,0,.967,-.785,.15,.023,.15,axis)
    .part(soft,iron,0,.423,.017,.423,.313,.366)
    .part(soft,aluminium,0,.241,-.032,.325,.053,.507)
    .beam(black,[0,.325,.13],[0,.851,-.582],.098)
    .beam(iron,[0,.311,-.307],[0,.736,-.082],.095)
  for(const sign of sides){
    const x=.184*sign
    b.part(tube,aluminium,.216*sign,.414,.047,.215,.052,.215,0,0,axis)
      .part(tube,iron,.241*sign,.414,.047,.113,.012,.113,0,0,axis)
      .beam(brass,[x,.395,.604],[x,.817,.418],.055)
      .beam(iron,[x,.514,-.28],[x,.266,-.319],.053)
      .part(soft,ember,x,.672,.27,.082,.231,.54,.239)
      .box(bone,x*1.224,.732,.304,.015,.045,.212,.239)
      .beam(iron,[x,.721,.382],[x,.8,.704],.032)
      .part(soft,brass,x,.942,-.683,.053,.059,.049)
      .box(black,x,.356,-.113,.24,.048,.062)
      .box(black,x,.473,.395,.218,.051,.058)
    for(let n=0;n<4;n++)b.box(aluminium,x,.47+.038*n,-.171,.061,.02,.19)
  }
  return b.part(tube,iron,.218,.59,.651,.128,.674,.128,axis-.281)
    .part(tube,aluminium,.218,.62,.742,.139,.31,.139,axis-.281)
}

export function motoSaddle(){
  const b=new Batch()
  for(const i of [0,1]){
    const {forward,y}=seatMount(i,'motorcycle')
    b.part(padded,black,0,y-.055,-forward,.345,.139,i?.575:.497)
      .part(soft,iron,0,y-.022,-forward,.331,.061,i?.531:.475)
  }
  b.beam(iron,[0,.916,-.566],[0,1.066,-.494],.063)
    .part(tube,black,0,1.042,-.569,.124,.052,.124,.59)
    .part(tube,aluminium,0,1.069,-.55,.095,.021,.095,.59)
    .box(crimson,0,1.084,-.548,.012,.012,.072,.59)
  for(const sign of sides)b.beam(aluminium,[0,1.063,-.49],[sign*.264,1.132,-.457],.033)
    .beam(black,[sign*.221,1.132,-.461],[sign*.413,1.132,-.424],.051)
  return b
}

export function motoLamp(){
  return new Batch().part(tube,0xffedb8,0,.967,-.802,.139,.016,.139,axis)
    .box(0xff4531,0,.889,.945,.163,.051,.017)
}

export function motoWheel(){
  const b=new Batch().part(new T.TorusGeometry(radius-.078,.078,7,24),black,0,0,0,1,1,1,0,axis)
    .part(new T.TorusGeometry(.203,.017,5,18),aluminium,0,0,0,1,1,1,0,axis)
    .part(tube,iron,0,0,0,.147,.196,.147,0,0,axis)
  for(let k=0;k<7;k++){
    const a=k*2*PI/7
    b.beam(k?iron:brass,[0,0,0],[0,.206*Math.sin(a),.206*Math.cos(a)],.03)
  }
  return b
}

export class MotoRig{
  private front:T.Mesh
  private rear:T.Mesh
  private spin=0
  constructor(body:T.Group,fleet:Fleet){
    this.front=fleet.get('motoWheel',motoWheel,fleet.rubber)
    this.rear=this.front.clone()
    this.front.position.set(0,radius,-hub)
    this.rear.position.set(0,radius,hub)
    body.add(this.front,this.rear)
  }
  update(c:Car,dt:number){
    this.spin=(this.spin-c.speed*dt/radius)%(2*PI)
    this.front.rotation.set(this.spin,-(c.steer??0),0,'YXZ')
    this.rear.rotation.x=this.spin
  }
}
