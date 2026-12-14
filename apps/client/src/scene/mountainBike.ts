import * as T from 'three'
import {bikeShape,type Car} from '@rift/game'
import {Batch,padded,soft,tube} from './geometry.js'
import {black,iron,aluminium,bone,orange,sides,type Fleet} from './fleet.js'

const {hub,radius}=bikeShape
const jade=0x15b8a7,pearl=0xc3efe0,seat=0x293237
const axle=Math.PI/2,crank=.145

// A light open frame. Moving wheels are separate only at the close LOD.
export function cycleFrame(distant=false){
  const b=new Batch()
  const bottom=[0,.325,-.01],neck=[0,.836,-.393],post=[0,.751,.116]
  b.beam(jade,bottom,neck,.073).beam(pearl,bottom,post,.051).beam(jade,post,neck,.052)
    .beam(iron,post,[0,.878,.16],.039)
    .part(padded,seat,0,.882,.153,.165,.061,.26)
    .part(tube,black,0,.325,-.01,.128,.121,.128,0,0,axle)
  for(const s of sides){
    const rear=[s*.052,radius,hub],front=[s*.052,radius,-hub]
    b.beam(jade,rear,post,.032).beam(iron,rear,bottom,.037)
      .beam(iron,front,[s*.052,.726,-.451],.041)
      .beam(jade,[s*.052,.668,-.478],neck,.048)
    if(!distant)b.beam(aluminium,[s*.052,.46,-.545],[s*.052,.62,-.488],.042)
  }
  if(distant){
    const ring=new T.TorusGeometry(radius-.031,.031,4,16)
    for(const s of sides)b.part(ring,black,0,radius,s*hub,1,1,1,0,axle)
    ring.dispose()
    b.beam(black,[0,.81,-.397],[0,1.012,-.38],.047)
      .beam(iron,[-.31,1.012,-.38],[.31,1.012,-.38],.042)
  }else{
    b.beam(pearl,[0,.445,-.108],[0,.629,-.258],.078)
      .beam(orange,[0,.594,-.232],[0,.628,-.26],.082)
      .beam(iron,[.059,.269,-.01],[.059,.291,hub],.012)
      .beam(iron,[.059,.38,-.01],[.059,.399,hub],.012)
  }
  return b
}

export function cycleReflectors(){
  return new Batch().part(soft,0xff6b48,0,.832,.193,.065,.041,.032)
    .part(soft,bone,0,.848,-.451,.069,.054,.031)
}
export function cycleBars(){
  const b=new Batch().beam(iron,[0,.788,-.411],[0,.995,-.447],.044)
  for(const s of sides)b.beam(iron,[0,.995,-.447],[s*.202,1.021,-.408],.032)
    .beam(black,[s*.196,1.021,-.408],[s*.317,1.03,-.376],.047)
    .beam(orange,[s*.303,1.029,-.379],[s*.316,1.03,-.376],.049)
    .beam(aluminium,[s*.191,1.018,-.407],[s*.272,.999,-.45],.013)
  return b
}

export function cycleWheel(){
  const b=new Batch()
  const rim=new T.TorusGeometry(radius-.066,.012,5,30)
  const tire=new T.TorusGeometry(radius-.034,.034,7,30)
  b.part(rim,aluminium,0,0,0,1,1,1,0,axle)
    .part(tire,black,0,0,0,1,1,1,0,axle)
    .part(tube,iron,0,0,0,.079,.119,.079,0,0,axle)
  rim.dispose();tire.dispose()
  for(let n=0;n<16;n++){
    const a=n*Math.PI/8,sy=Math.cos(a),sz=Math.sin(a)
    b.beam(aluminium,[n%2 ? .032 : -.032,0,0],[0,sy*.284,sz*.284],.006)
    if(n%8===0)b.part(soft,orange,0,sy*.23,sz*.23,.019,.031,.083)
  }
  return b
}

// The foot and its pedal share an endpoint. Solve the knee in the local
// Y/Z plane, bending it toward the handlebars as the pedal comes up.
export function cycleLeg(phase:number){
  const y=.325+crank*Math.cos(phase),z=-.01+crank*Math.sin(phase)
  const dy=y+.055-.91,dz=z-.14,d=Math.hypot(dy,dz)
  const h=Math.sqrt(Math.max(0,.42**2-d*d/4))
  return {y,z,kneeY:.91+dy/2-dz*h/d,kneeZ:.14+dz/2+dy*h/d}
}

function segment(mesh:T.Mesh,x:number,y:number,z:number,endY:number,endZ:number){
  mesh.position.set(x,(y+endY)/2,(z+endZ)/2)
  mesh.rotation.x=Math.atan2(endZ-z,endY-y)
  mesh.scale.y=Math.hypot(endY-y,endZ-z)+.047
}

export class CycleRig {
  private spin=0
  private phase=0
  private wheels:T.Mesh[]=[]
  private legs:{thigh:T.Mesh;shin:T.Mesh;boot:T.Mesh;arm:T.Mesh;pedal:T.Mesh}[]=[]
  private limbs=new T.Group()
  constructor(parent:T.Group,fleet:Fleet){
    parent.add(this.limbs)
    for(const s of sides){
      const wheel=fleet.get('cycle:wheel',cycleWheel,fleet.rubber)
      wheel.position.set(0,radius,s*hub)
      parent.add(wheel)
      this.wheels.push(wheel)
      const thigh=fleet.get('cycle:thigh',()=>new Batch().part(padded,iron,0,0,0,.148,1,.146),fleet.rubber)
      const shin=fleet.get('cycle:shin',()=>new Batch().part(padded,seat,0,0,0,.114,1,.117),fleet.rubber)
      const boot=fleet.get('cycle:boot',()=>new Batch().part(soft,black,0,.046,-.05,.112,.098,.216),fleet.rubber)
      const pedal=fleet.get('cycle:pedal',()=>new Batch().box(orange,0,-.009,0,.126,.027,.064),fleet.rubber)
      const arm=fleet.get('cycle:crank',()=>new Batch().box(aluminium,0,crank/2,0,.016,crank,.03))
      this.limbs.add(thigh,shin,boot)
      parent.add(arm,pedal)
      this.legs.push({thigh,shin,boot,arm,pedal})
    }
    const sleeves=fleet.get('cycle:arms',()=>{
      const b=new Batch()
      for(const s of sides){
        const shoulder=[s*.21,1.343,.026],elbow=[s*.303,1.15,-.122],hand=[s*.26,1.04,-.391]
        b.beam(iron,shoulder,elbow,.136).beam(iron,elbow,hand,.112)
          .part(padded,orange,s*.21,1.343,.026,.164,.164,.164)
          .part(padded,black,s*.26,1.041,-.391,.108,.098,.119)
      }
      return b
    },fleet.rubber)
    this.limbs.add(sleeves)
    this.update({speed:0},0,false)
  }
  update(c:Pick<Car,'speed'|'steer'|'pedaling'|'boosting'|'airborne'>,dt:number,riding:boolean){
    this.spin=(this.spin-c.speed*dt/radius)%(Math.PI*2)
    if(!c.airborne&&(c.pedaling||c.boosting))this.phase=(this.phase-c.speed*dt*.79)%(Math.PI*2)
    this.limbs.visible=riding
    this.wheels[0].rotation.set(this.spin,-(c.steer??0)*.68,0,'YXZ')
    this.wheels[1].rotation.x=this.spin
    for(const [n,{thigh,shin,boot,arm,pedal}] of this.legs.entries()){
      const x=sides[n]*.133,angle=this.phase+n*Math.PI
      const {y,z,kneeY,kneeZ}=cycleLeg(angle)
      arm.position.set(x*.7,.325,-.01)
      arm.rotation.x=angle
      segment(thigh,x,.91,.14,kneeY,kneeZ)
      segment(shin,x,kneeY,kneeZ,y+.055,z)
      pedal.position.set(x,y,z)
      boot.position.copy(pedal.position)
    }
  }
}
