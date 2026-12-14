import * as T from 'three'
import {hasMotor,hasRoadTires,hubs,hubHeight,tireScale,tireWidthScale} from '@rift/game'
import {mapId,chassis,seatPose,seatMount,fleet as specs,type VehicleType,type State,type Car} from '@rift/game'
import {roverFrame,roverGlass,roverLights,roverDistant} from './utilityBody.js'
import {Paddles,raftCabin} from './raft.js'
import {boatCabin} from './motorboat.js'
import {variantFrame,variantDistant,variantGlass,variantLights} from './vehicleBodies.js'
import {Batch,padded,quad,soft,tube,radial} from './geometry.js'
import {Models} from './pilot.js'
import * as suit from './flightSuit.js'
import {hood,Outfit} from './gear.js'
import {Fleet,black,blue,iron,orange,bone,aluminium,sides,PI,sin,cos} from './fleet.js'
import {MotoRig,motoSaddle} from './mesa.js'
import {sailCockpit,sailRotor} from './skySail.js'
import {cycleBars,CycleRig} from './mountainBike.js'
import {roadWheel} from './roadWheel.js'
import {Transport} from './transport.js'
import {forecast} from './weather.js'

const {damp,clamp}=T.MathUtils
const axle=PI/2
export function cabinView(seat:number,kind?:VehicleType) {
  const {eyeX,eyeY,forward}=seatPose(seat,false,0,kind)
  if(kind==='raft')return seat<2?new T.Vector3(eyeX,eyeY+.129,-forward+.072):new T.Vector3(eyeX*.49,eyeY+.12,-forward)
  if(kind==='bike')return new T.Vector3(eyeX,eyeY-.025,-forward-.062)
  if(kind==='boat')return seat<2?new T.Vector3(eyeX,1.408,-.372):new T.Vector3(eyeX*.49,1.585,.55)
  if(kind==='motorcycle')return new T.Vector3(eyeX,eyeY,-forward+(seat?0:.097))
  if(kind==='glider'||kind==='buggy'&&seat===1)return new T.Vector3(eyeX,eyeY,-forward)
  return seat<2 ? new T.Vector3(eyeX,1.391,-.333)
    : new T.Vector3(eyeX*.59,1.485,.547)
}
export function cabinLook(car:Car,seat:number,yaw:number,pitch:number){
  const {facing}=seatMount(seat,car.kind)
  const offset=yaw-car.yaw-facing
  const relative=Math.atan2(sin(offset),cos(offset))
  const dip=car.kind==='motorcycle'&&!seat?.22:seat<2&&facing===0?.11:0
  return {yaw:facing+clamp(relative,-1.94,1.94),pitch:clamp(pitch-dip,-.76,.67)}
}

// A steep hill can compress the chase camera into a tilted nose or tail
// before the distance-to-pivot fallback kicks in. This is visual only.
export function clipsBuggy(car:Car,point:T.Vector3){
  if(car.kind!=='buggy')return false
  const rotation=new T.Euler(car.pitch??0,-car.yaw,car.roll??0,'YXZ')
  const local=point.clone().sub(car).applyQuaternion(new T.Quaternion().setFromEuler(rotation).invert())
  return Math.abs(local.x)<1.17&&Math.abs(local.z)<2.22&&local.y>-.12&&local.y<2.12
}

export function cabin(kind:VehicleType){
  if(kind==='raft')return raftCabin()
  if(kind==='bike')return cycleBars()
  if(kind==='boat')return boatCabin()
  if(kind==='motorcycle')return motoSaddle()
  if(kind==='glider')return sailCockpit()
  const b=new Batch()
  if(kind!=='buggy')b.part(soft,black,0,.813,-1.09,1.743,.512,.314)
    .part(padded,iron,0,1.017,-1.082,1.62,.127,.356)
    .part(soft,blue,0,.742,.063,.315,.265,1.773)
    .part(soft,black,0,.954,-.864,.398,.287,.117)
    .part(soft,blue,0,.97,-.803,.37,.188,.018)
    .part(soft,black,0,1.618,-.793,.265,.081,.031)
    .part(soft,aluminium,0,1.618,-.781,.246,.065,.023)
    .beam(black,[0,1.618,-.812],[0,1.712,-.714],.023)
  else b.beam(black,[-.757,.982,-.934],[.757,.982,-.934],.11)
    .box(iron,0,.699,-.387,.205,.143,1.31)
  const driver=seatMount(0,kind).x
  b.part(soft,black,driver,1.109,-.949,.495,.21,.154)
    .part(tube,iron,driver,.979,-.871,.148,.221,.148,1.34)
  for(let i=0;i<specs[kind].seats;i++){
    const {x,y,forward,facing}=seatMount(i,kind),z=-forward
    if(facing){
      // Seat two looks out over the rear deck, with the backrest against the cage.
      b.part(padded,black,x,y-.037,z,.567,.153,.475)
        .part(padded,iron,x,y+.198,z-.222,.542,.517,.153,-.13)
        .part(padded,black,x,y+.204,z-.19,.463,.434,.14,-.13)
        .part(soft,black,x,y-.221,z+.437,.457,.059,.298)
      continue
    }
    b.part(padded,iron,x,.725,z,.532,.172,.582)
      .part(padded,black,x,1.015,z+.222,.534,.685,.183,.13)
      .part(padded,iron,x,1.015,z+.196,.466,.589,.175,.13)
      .part(padded,black,x,1.417,z+.243,.345,.24,.166)
  }
  for(const x of [driver-.11,driver+.11]) {
    b.part(tube,aluminium,x,1.117,-.859,.147,.036,.147,axle)
    b.part(tube,black,x,1.117,-.838,.13,.027,.13,axle)
    for(let i=0;i<11;i++) b.box(bone,x+sin(i*.44-2.2)*.051,1.117+cos(i*.44-2.2)*.051,-.823,.006,.016,.005,0,0,2.2-i*.44)
  }
  if(kind!=='buggy')for(let i=0;i<5;i++)b.box(i<3?orange:aluminium,-.138+i*.06,.962,-.788,.035,.048,.006)
  return b
}
function wheel(){
  const b=new Batch()
  b.part(new T.TorusGeometry(.141,.018,8,36),black,0,0,0)
    .part(soft,iron,0,0,0,.129,.076,.062)
    .part(soft,orange,0,.141,0,.041,.037,.039)
    .box(orange,0,0,.033,.066,.018,.009)
  for(const s of sides)b.box(iron,s*.102,0,0,.069,.024,.021)
  b.box(iron,0,-.077,0,.038,.133,.021)
  return b
}
type Rider={
  female?:boolean
  outfit:Outfit
  root:T.Group; torso:T.Group; head:T.Object3D; arms:T.Mesh; legs:T.Mesh; raised:T.Group; held?:T.Mesh
}

class RoadVehicle {
  private group=new T.Group()
  private close=new T.Group()
  private body=new T.Group()
  private lod:T.Mesh
  private chassis:T.Mesh
  private shell?:T.Mesh
  private lights:T.Mesh
  private steering:T.Mesh
  private needle:T.Mesh
  private wheels:T.Mesh[]=[]
  private fineTire?:T.BufferGeometry
  private coarseTire?:T.BufferGeometry
  private spare?:T.Mesh
  private detailed=true
  private seats=new Map<number,Rider>()
  private previousSpeed=0
  private paddles?:Paddles
  private cycles?:CycleRig
  private moto?:MotoRig
  private rotor?:T.Mesh
  private spin=0
  private contact?:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>
  private wreckPaint?:T.MeshStandardMaterial
  constructor(scene:T.Scene,private fleet:Fleet,private models:Models,private kind:VehicleType){
    scene.add(this.group)
    this.group.add(this.close)
    this.close.add(this.body)
    this.lod=fleet.get('lod:'+kind,()=>kind==='rover'?roverDistant():variantDistant(kind))
    this.group.add(this.lod)
    this.chassis=fleet.get('frame:'+kind,()=>kind==='rover'?roverFrame():variantFrame(kind))
    this.lights=fleet.get('lights:'+kind,()=>kind==='rover'?roverLights():variantLights(kind),fleet.lamps)
    if(kind!=='motorcycle'&&kind!=='buggy'&&kind!=='glider'&&kind!=='boat'&&kind!=='bike'&&kind!=='raft'){
      this.shell=fleet.get('glass:'+kind,()=>kind==='rover'?roverGlass():variantGlass(kind),fleet.glass)
      this.body.add(this.shell)
    }
    this.steering=fleet.get('steering',wheel,fleet.rubber)
    const driver=seatMount(0,kind).x
    this.steering.position.set(driver,1.089,-.76)
    this.needle=fleet.get('needle',()=>new Batch().box(orange,0,.026,0,.005,.063,.003),fleet.lamps)
    this.needle.position.set(driver-.11,1.117,-.812)
    this.body.add(this.chassis,fleet.get('cabin:'+(kind==='buggy'||!hasRoadTires({kind})?kind:specs[kind].seats),()=>cabin(kind),fleet.rubber),this.steering,this.needle,this.lights)
    if(kind==='rover')this.body.add(fleet.get('plate',()=>new Batch()
      .part(quad,bone,0,.882,1.98,.334,.078)
      .part(quad,bone,-.956,.857,-.525,.433,.104,1,0,-axle)
      .part(quad,bone,.956,.857,-.525,.433,.104,1,0,axle),fleet.stencil))
    if(kind==='motorcycle'){
      this.moto=new MotoRig(this.body,fleet)
      this.needle.visible=this.steering.visible=false
    }
    if(kind==='glider'){
      this.rotor=fleet.get('sailRotor',sailRotor,fleet.rubber)
      this.rotor.position.set(0,1.43,1.6)
      this.body.add(this.rotor)
      this.steering.position.set(0,.998,-.97)
      this.needle.visible=false
    }
    if(kind==='raft')this.paddles=new Paddles(this.body,fleet)
    if(!hasMotor({kind}))this.needle.visible=this.steering.visible=false
    if(kind==='bike')this.cycles=new CycleRig(this.body,fleet)
    if(!hasRoadTires({kind}))return
    for(const {x,z} of hubs){
      const m=fleet.get('tire:'+kind,()=>roadWheel(kind),fleet.rubber)
      this.wheels.push(m)
      m.position.set(x,.43,z)
      m.scale.x=Math.sign(x)*tireWidthScale(kind)
      this.close.add(m)
    }
    this.fineTire=this.wheels[0].geometry
    this.coarseTire=fleet.get('rolling:'+kind,()=>roadWheel(kind,true),fleet.rubber).geometry
    if(kind==='rover'){
      const spare=this.spare=fleet.get('tire:'+kind,()=>roadWheel(kind),fleet.rubber)
      spare.position.set(-.375,1.196,1.951)
      spare.rotation.y=-axle
      spare.scale.setScalar(.811)
      this.body.add(spare)
    }
    const contact=this.contact=new T.Mesh(new T.PlaneGeometry(2.95,5.7),
      new T.MeshBasicMaterial({map:radial(),opacity:.61,color:0x18151c,depthWrite:false,transparent:true}))
    contact.position.y=.04
    contact.rotation.x=-axle
    this.close.add(contact)
  }
  private passenger(i:number){
    let rider=this.seats.get(i)
    if(!rider){
      const root=new T.Group(),torso=new T.Group(),raised=new T.Group()
      const head=this.models.get('hood',hood)
      head.userData.garment='hood'
      head.position.y=.71
      const open=this.kind==='buggy'||!hasRoadTires({kind:this.kind})
      const moto=this.kind==='motorcycle'
      const arms=this.fleet.get((i?'folded':'driver')+(moto?':motorcycle':open?':open':''),()=>{
        const b=new Batch()
        for(const s of sides){
          if(moto){
            const grip=i?[s*.222,.096,-.13]:[s*.303,.305,-.341]
            b.part(padded,orange,s*.21,.463,0,.18,.177,.183)
              .beam(iron,[s*.21,.42,0],[s*.288,.234,-.12],.125)
              .beam(iron,[s*.288,.234,-.12],grip,.097)
              .part(padded,black,grip[0],grip[1],grip[2],.087,.097,.106)
            continue
          }
          b.part(padded,orange,s*.21,.463,0,.18,.177,.183)
          b.beam(iron,[s*.212,.413,0],[s*.252,.228,-.146],.132)
          b.beam(iron,[s*.252,.228,-.146],[s*.15,i?.123:.293,-.314],.105)
          b.part(padded,black,s*.15,i?.123:.293,-.314,.087,.098,.104)
        }
        return b
      },this.fleet.rubber)
      // Seated legs stay on the rest when an open-cage passenger turns.
      const legs=moto?this.fleet.get('saddleRider:'+i,()=>{
        const b=new Batch()
        for(const side of sides)b.beam(iron,[side*.118,.045,0],[side*.277,-.16,-.253],.155)
          .beam(iron,[side*.277,-.16,-.253],[side*.255,-.39,i?-.042:.046],.126)
          .part(soft,black,side*.255,-.398,i?-.094:0,.137,.118,.202)
        return b
      },this.fleet.rubber):open?this.fleet.get('tandemLegs',()=>{
        const b=new Batch()
        for(const s of sides)b.beam(iron,[s*.095,.08,0],[s*.11,.096,-.271],.152)
          .beam(iron,[s*.11,.096,-.271],[s*.11,-.126,-.37],.124)
          .part(soft,black,s*.11,-.128,-.437,.144,.11,.206)
        return b
      },this.fleet.rubber):this.fleet.get('windowSeat',()=>{
        const b=new Batch()
        b.part(padded,iron,.04,.068,0,.31,.29,.36)
          .part(padded,iron,.106,.226,0,.285,.29,.32)
          .part(soft,black,.104,.253,0,.3,.072,.34)
          .part(soft,aluminium,.256,.253,0,.018,.053,.087)
        for(const side of sides){
          const z=side*.112
          b.beam(iron,[0,.061,z],[-.34,-.038,z],.151)
          b.part(padded,iron,-.12,.06,z,.39,.165,.18,0,0,.12)
          b.beam(black,[-.34,-.038,z],[-.42,-.43,z],.118)
        }
        return b
      },this.fleet.rubber)
      legs.scale.x=i%2?1:-1
      const reaching=this.fleet.get('windowArms',()=>{
        const b=new Batch()
        for(const side of sides){
          const x=side*.212
          const hand=side===1?-.32:-.58
          b.part(padded,orange,x,0,0,.18,.177,.183)
          b.beam(iron,[x,0,0],[x,-.175,-.216],.132)
          b.beam(iron,[x,-.175,-.216],[.06+side*.045,.015,hand],.108)
          b.part(padded,black,.06+side*.045,.015,hand,.088,.095,.122)
        }
        return b
      },this.fleet.rubber)
      raised.add(reaching)
      raised.position.y=.49
      torso.add(this.models.get('jacket',suit.jacket),head,arms,raised)
      root.add(torso,legs)
      this.seats.set(i,rider={root,torso,head,arms,legs,raised,outfit:new Outfit(this.models)})
      this.body.add(root)
    }
    return rider
  }
  matches(c:Car){return this.kind===(c.kind??'rover')&&(!this.wreckPaint||!c.hp)}
  detach(){
    this.group.removeFromParent()
    // Fleet and Models own all other materials and geometries.
    this.wreckPaint?.dispose()
    this.contact?.material.map?.dispose()
    this.contact?.material.dispose()
    this.contact?.geometry.dispose()
  }
  update(s:State,c:Car,camera:T.Camera,dt:number,id:string,first:boolean) {
    const pitch=c.pitch??0,roll=c.roll??0,steer=c.steer??0
    this.group.position.copy(chassis(c))
    this.group.rotation.set(pitch,-c.yaw,roll+(c.flip??0),'YXZ')
    const range=camera.position.distanceTo(c)
    this.close.visible=range<67
    this.lod.visible=!this.close.visible
    if(!this.close.visible)return
    const inside=first&&s.players.some(p=>p.id===id&&p.car===c.id)
    if(this.shell)this.shell.visible=!inside&&!!c.hp
    if(!c.hp&&!this.wreckPaint){
      this.wreckPaint=this.fleet.metal.clone()
      this.wreckPaint.color.setHex(0x493635)
      this.chassis.material=this.wreckPaint
    }
    this.lights.visible=!!c.hp&&!c.flooded&&!c.flip&&(!!c.speed||this.fleet.metal.roughness<.4)
    this.paddles?.update(s,c,range)
    for(const rider of this.seats.values())rider.root.visible=false
    for(const p of s.players) {
      if(p.car!==c.id||!p.alive||inside&&p.id===id)continue
      const out=p.seat>0&&p.aim!=='hip'&&!c.flip
      if(range>=32&&!out&&!this.cycles)continue
      const rider=this.passenger(p.seat)
      const {root,torso,head,arms,legs,raised}=rider
      // Seats are pooled by index, not player. Refit only if the occupant's
      // cut changes, retaining the light seated meshes and all seat offsets.
      const female=p.appearance==='female'
      if(rider.female!==female){
        this.models.tailor(torso,false,female)
        rider.female=female
      }
      rider.outfit.update(p,head,torso)
      const {hipX,hipY,eyeX,eyeY,forward}=seatPose(p.seat,out,p.yaw-c.yaw,c.kind)
      const {facing}=seatMount(p.seat,c.kind)
      const turn=c.yaw+facing-p.yaw
      root.visible=true
      root.rotation.y=-facing
      root.position.set(hipX,hipY,-forward)
      torso.position.set((eyeX-hipX)*.67,eyeY-hipY-.725,0)
      torso.rotation.y=out?turn:0
      legs.visible=out||c.kind==='buggy'||!hasRoadTires(c)
      if(this.cycles){
        torso.rotation.x=-.25
        legs.visible=false
      }
      raised.visible=out
      arms.visible=!out&&!this.cycles&&(!this.paddles||!!p.task||p.down)
      head.rotation.y=out?0:clamp(facing?Math.atan2(sin(turn),cos(turn)):turn,-.83,.83)
      head.rotation.x=out?p.pitch*.54:this.cycles ? .25 : 0
      raised.rotation.x=p.pitch+p.recoil
      const held=p.slots[p.slot]
      const key=held?.id+':'+held?.mods.join(',')
      if(out&&held&&rider.held?.name!==key){
        rider.held?.removeFromParent()
        rider.held=this.models.tool(held)
        rider.held.name=key
        rider.held.position.set(.09,.09,-.36)
        raised.add(rider.held)
      }
    }
    if(this.cycles){
      this.cycles.update(c,dt,inside||!!this.seats.get(0)?.root.visible)
      return
    }
    if(this.moto){this.moto.update(c,dt);return}
    if(this.rotor){
      this.rotor.rotation.z=(this.rotor.rotation.z+dt*((c.power??0)*38+c.speed*.12))%(2*PI)
      this.steering.rotation.z=roll-steer
      return
    }
    // Don't draw the full rim profiles or tiny cockpit controls at range.
    // Hysteresis prevents LOD churn when a vehicle idles on the boundary.
    const detailed=inside||range<(this.detailed?25:21)
    if(detailed!==this.detailed&&this.fineTire&&this.coarseTire){
      this.detailed=detailed
      this.steering.visible=this.needle.visible=detailed
      const wheel=detailed?this.fineTire:this.coarseTire
      for(const tire of this.wheels)tire.geometry=wheel
      if(this.spare)this.spare.geometry=wheel
    }
    const accel=(c.speed-this.previousSpeed)/Math.max(dt,.01)
    this.previousSpeed=c.speed
    this.spin=(this.spin-c.speed*dt/.43)%(2*PI)
    const speed=Math.abs(c.speed)
    this.steering.rotation.set(-.19,0,-steer*3.7)
    this.needle.rotation.z=2.17-speed*.146
    this.body.rotation.x=damp(this.body.rotation.x,inside?0:clamp(accel*.0019,-.049,.038),8,dt)
    this.body.rotation.z=damp(this.body.rotation.z,inside?0:clamp(speed*steer*.007,-.096,.096),8,dt)
    this.body.position.y=inside?0:sin(this.spin*2.6)*Math.min(.012,speed*.001)
    // Sample the ground under each hub, independent of the sprung chassis.
    for(const [i,wheel] of this.wheels.entries()){
      wheel.visible=!((c.missingTires??0)&(1<<i))
      wheel.scale.y=wheel.scale.z=tireScale(c,i)
      wheel.position.y=damp(wheel.position.y,hubHeight(s,c,i),21,dt)
      wheel.rotation.set(this.spin,i<2?-steer:0,0,'YXZ')
    }
  }
}

export class Rides {
  private plane?:Transport
  private fleet=new Fleet()
  private cars=new Map<string,RoadVehicle>()
  private time=0
  constructor(private scene:T.Scene,private lib:Models) {}
  dispose(release:(mesh:T.Mesh)=>void){
    // Previously displayed wheel LODs and removed vehicles are no longer
    // reachable from the scene graph, but may still own GPU buffers.
    this.fleet.dispose(release)
    this.cars.clear()
  }
  update(s:State,camera:T.Camera,dt:number,id:string,first:boolean) {
    if(s.config.mode==='br'){
      this.plane??=new Transport(this.scene,this.fleet)
      this.plane.update(s)
    }
    this.fleet.weather(forecast(mapId(s.config),s.config.seed,s.time).wet,!!this.scene.environment)
    const elapsed=s.time===this.time?0:dt
    this.time=s.time
    for(const c of s.cars) {
      let car=this.cars.get(c.id)
      if(!car?.matches(c)){
        car?.detach()
        car=new RoadVehicle(this.scene,this.fleet,this.lib,c.kind??'rover')
        this.cars.set(c.id,car)
      }
      car.update(s,c,camera,elapsed,id,first)
    }
    if(this.cars.size>s.cars.length){
      const active=new Set(s.cars.map(c=>c.id))
      for(const [key,car] of this.cars)if(!active.has(key)){
        car.detach()
        this.cars.delete(key)
      }
    }
  }
}
