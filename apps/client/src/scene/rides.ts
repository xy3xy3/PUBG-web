import * as T from 'three'
import {mapId,terrainRoadHeight,chassis,seatPose,fleet as specs,type VehicleType,type State,type Car} from '@rift/game'
import {variantFrame,variantDistant,variantGlass,variantLights} from './vehicleBodies.js'
import {Batch,hoop,padded,quad,soft,tube,radial} from './geometry.js'
import {Models} from './pilot.js'
import * as suit from './flightSuit.js'
import {hood,Outfit} from './gear.js'
import {Fleet,pane,black,blue,iron,orange,bone,aluminium,sides,PI,sin,cos} from './fleet.js'
import {Transport} from './transport.js'
import {forecast} from './weather.js'

const {damp,clamp}=T.MathUtils
const axle=PI/2
const seatX=(i:number)=>i%2?.44:-.44
const seatZ=(i:number)=>i<2?-.47:.62
export function cabinView(seat:number) {
  return seat<2 ? new T.Vector3(seatX(seat),1.391,-.333)
    : new T.Vector3(seatX(seat)*.59,1.485,.547)
}

function frame() {
  const b=new Batch()
  // Structural keel, fenders and clamshell bonnet. The cabin is hollow.
  b.part(soft,black,0,.521,0,1.293,.372,3.912)
    .part(soft,blue,0,.528,0,1.825,.31,1.581)
    .part(soft,orange,0,.919,-1.53,1.832,.296,1.019,.086)
    .part(padded,orange,0,1.019,-1.524,1.756,.191,1.082,.086)
    .part(soft,black,0,1.104,-1.538,.841,.033,.68,.086)
    .part(soft,black,0,.692,-1.961,1.86,.313,.271)
    .part(soft,iron,0,.531,-1.887,1.373,.218,.299)
    .part(soft,blue,0,.637,1.895,1.927,.341,.324)
    .part(soft,orange,0,.926,1.792,1.856,.384,.309)
    .part(soft,iron,0,.498,1.842,1.93,.127,.268)
    .part(soft,black,0,.877,-2.012,1.542,.268,.144)
    .part(soft,black,0,.879,1.944,1.332,.111,.049)
    .part(soft,iron,0,1.769,.51,1.89,.117,2.522)
    .part(soft,bone,0,1.795,.521,1.842,.105,2.492)
    .part(soft,iron,0,1.683,1.719,1.742,.089,.113)
    .part(soft,orange,0,1.651,1.742,1.48,.047,.051)
    .part(soft,blue,0,.797,1.791,1.513,.113,.18)
  for(let i=0;i<6;i++)b.box(iron,0,.791+i*.034,-2.097,.966,.014,.034)
  b.part(soft,aluminium,0,.875,-2.121,.174,.092,.033)
    .part(soft,black,0,.875,-2.142,.153,.077,.018)
  for(const s of sides) {
    b.part(soft,black,s*.887,.454,0,.153,.111,1.811)
      .part(soft,iron,s*.882,.683,0,.193,.367,1.44)
      .part(soft,orange,s*.845,.995,.319,.184,.262,3.067)
      .part(soft,black,s*.921,1.096,.348,.064,.069,3.054)
      .part(soft,blue,s*.867,.87,1.866,.136,.362,.149)
      .part(soft,iron,s*.855,1.414,-.91,.131,.839,.106,.59)
      .part(soft,orange,s*.887,1.415,-.924,.089,.838,.069,.59)
      .part(soft,black,s*.885,1.408,.122,.118,.665,.144)
      .part(soft,orange,s*.887,1.422,1.283,.106,.682,.134,-.19)
      .part(soft,iron,s*.875,1.417,1.749,.124,.706,.157,-.2)
      .part(soft,iron,s*.899,1.656,.535,.101,.118,2.417)
      .part(padded,black,s*1.021,1.26,-.783,.208,.172,.117)
      .part(padded,aluminium,s*1.029,1.265,-.738,.147,.104,.041)
      .beam(black,[s*.914,1.149,-.793],[s*1.041,1.229,-.793],.039)
      .part(soft,black,s*.633,.915,-2.049,.324,.187,.098)
      .part(soft,black,s*.727,.918,1.954,.216,.267,.067)
      .part(hoop,orange,s*.478,.536,-2.057,.135,.135,.135)
      .part(hoop,orange,s*.478,.473,2.04,.12,.12,.12)
    for(const z of [-.472,.643]){
      b.part(soft,orange,s*.906,.839,z,.079,.475,1.094)
        .part(soft,black,s*.935,.972,z+.224,.054,.046,.203)
        .box(bone,s*.951,.772,z,.012,.068,1.087)
        .box(iron,s*.95,.683,z,.012,.045,1.087)
        .part(soft,aluminium,s*.966,.98,z+.222,.023,.02,.154)
    }
    for(const z of [-1.31,1.31]){
      b.part(tube,black,s*.743,.451,z,.937,.181,.937,0,0,axle)
      for(let i=0;i<13;i++){
        const t=(i+.5)*PI/13
        b.box(black,s*.911,.443+sin(t)*.508,z+cos(t)*.508,.237,.099,.139,-t)
        b.box(iron,s*1.021,.442+sin(t)*.523,z+cos(t)*.523,.039,.069,.14,-t)
      }
      b.part(tube,iron,0,.445,z,.143,1.826,.143,0,0,axle)
    }
    // Roof rail, removable cargo pod and strapped expedition cases.
    for(const z of [-.46,1.421])b.part(soft,black,s*.657,1.865,z,.099,.13,.217)
    b.beam(iron,[s*.66,1.938,-.599],[s*.66,1.938,1.575],.06)
    b.part(soft,blue,s*.329,1.978,.677,.584,.229,1.253)
    for(const z of [.25,1.064])b.part(soft,black,s*.329,1.986,z,.59,.238,.065)
    b.box(orange,s*.329,1.984,1.309,.316,.077,.03)
  }
  b.part(soft,black,0,1.936,-.49,1.211,.109,.105)
  b.part(tube,iron,.716,2.168,1.346,.017,.771,.017,.17)
  return b
}

function glass() {
  const b=new Batch()
  b.part(pane([-.869,1.098,-1.11],[.869,1.098,-1.11],[.869,1.72,-.695],[-.869,1.72,-.695]),blue,0,0,0)
  b.part(pane([-.87,1.096,1.823],[.87,1.096,1.823],[.87,1.643,1.718],[-.87,1.643,1.718]),blue,0,0,0)
  for(const s of sides){
    const x=s*.883
    b.part(pane([x,1.094,-1.119],[x,1.094,1.799],[x,1.683,1.694],[x,1.683,-.729]),blue,0,0,0)
  }
  return b
}
function tire() {
  const b=new Batch()
  b.part(new T.CylinderGeometry(.409,.409,.297,34),black,0,0,0,1,1,1,0,0,axle)
  b.part(new T.TorusGeometry(.344,.073,8,32),black,.093,0,0,1,1,1,0,axle)
  b.part(tube,aluminium,.154,0,0,.537,.047,.537,0,0,axle)
    .part(tube,iron,.178,0,0,.476,.037,.476,0,0,axle)
    .part(tube,black,.197,0,0,.388,.015,.388,0,0,axle)
    .part(tube,orange,.214,0,0,.157,.056,.157,0,0,axle)
    .part(tube,iron,.244,0,0,.109,.018,.109,0,0,axle)
  for(let i=0;i<32;i++) {
    const a=i*PI/16
    b.box(black,0,.415*sin(a),.415*cos(a),.275,.061,.032,-a,i%2?.09:-.09)
    if(i%4===0){
      b.box(iron,.205,.143*sin(a),.143*cos(a),.054,.044,.184,-a)
      b.part(tube,aluminium,.221,.098*sin(a),.098*cos(a),.021,.044,.021,0,0,axle)
    }
  }
  return b
}

function cabin(count:number){
  const b=new Batch()
  b.part(soft,black,0,.813,-1.09,1.743,.512,.314)
    .part(padded,iron,0,1.017,-1.082,1.62,.127,.356)
    .part(soft,blue,0,.742,.063,.315,.265,1.773)
    .part(soft,black,0,.954,-.864,.398,.287,.117)
    .part(soft,blue,0,.97,-.803,.37,.188,.018)
    .part(soft,black,-.44,1.109,-.949,.495,.21,.154)
    .part(tube,iron,-.44,.979,-.871,.148,.221,.148,1.34)
    .part(soft,black,0,1.618,-.793,.265,.081,.031)
    .part(soft,aluminium,0,1.618,-.781,.246,.065,.023)
    .beam(black,[0,1.618,-.812],[0,1.712,-.714],.023)
  for(let i=0;i<count;i++){
    const x=seatX(i),z=seatZ(i)
    b.part(padded,iron,x,.725,z,.532,.172,.582)
      .part(padded,black,x,1.015,z+.222,.534,.685,.183,.13)
      .part(padded,iron,x,1.015,z+.196,.466,.589,.175,.13)
      .part(padded,black,x,1.417,z+.243,.345,.24,.166)
  }
  for(const x of [-.55,-.33]) {
    b.part(tube,aluminium,x,1.117,-.859,.147,.036,.147,axle)
    b.part(tube,black,x,1.117,-.838,.13,.027,.13,axle)
    for(let i=0;i<11;i++) b.box(bone,x+sin(i*.44-2.2)*.051,1.117+cos(i*.44-2.2)*.051,-.823,.006,.016,.005,0,0,2.2-i*.44)
  }
  for(let i=0;i<5;i++)b.box(i<3?orange:aluminium,-.138+i*.06,.962,-.788,.035,.048,.006)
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
function lights(){
  const b=new Batch()
  for(const s of sides) {
    b.part(soft,0xff3a1a,s*.736,.937,1.992,.159,.064,.027)
      .part(soft,0xff3a1a,s*.736,.854,1.992,.159,.062,.027)
      .part(soft,0xfff5da,s*.636,.921,-2.099,.257,.068,.019)
  }
  for(let i=0;i<15;i++)b.box(0xffedce,-.544+i*.078,1.936,-.545,.059,.047,.014)
  return b
}
function distant(){
  const b=new Batch()
  b.box(orange,0,.817,0,1.86,.616,4.16)
    .box(blue,0,1.397,.443,1.728,.668,2.613)
    .box(bone,0,1.757,.443,1.863,.126,2.613)
  for(const s of sides)for(const z of [-1.31,1.31])b.part(tube,black,.838*s,.442,z,.864,.341,.864,0,0,axle)
  return b
}

type Rider={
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
  private seats=new Map<number,Rider>()
  private previousSpeed=0
  private spin=0
  private destroyed=false
  constructor(scene:T.Scene,private fleet:Fleet,private models:Models,kind:VehicleType){
    scene.add(this.group)
    this.group.add(this.close)
    this.close.add(this.body)
    this.lod=fleet.get('lod:'+kind,()=>kind==='rover'?distant():variantDistant(kind))
    this.group.add(this.lod)
    this.chassis=fleet.get('frame:'+kind,()=>kind==='rover'?frame():variantFrame(kind))
    this.lights=fleet.get('lights:'+kind,()=>kind==='rover'?lights():variantLights(kind),fleet.lamps)
    if(kind!=='buggy'){
      this.shell=fleet.get('glass:'+kind,()=>kind==='rover'?glass():variantGlass(kind),fleet.glass)
      this.body.add(this.shell)
    }
    this.steering=fleet.get('steering',wheel,fleet.rubber)
    this.steering.position.set(-.44,1.089,-.76)
    this.needle=fleet.get('needle',()=>new Batch().box(orange,0,.026,0,.005,.063,.003),fleet.lamps)
    this.needle.position.set(-.55,1.117,-.812)
    this.body.add(this.chassis,fleet.get('cabin:'+specs[kind].seats,()=>cabin(specs[kind].seats),fleet.rubber),this.steering,this.needle,this.lights)
    if(kind==='rover')this.body.add(fleet.get('plate',()=>new Batch()
      .part(quad,bone,0,.879,1.972,.337,.089)
      .part(quad,bone,-.956,.906,-.525,.433,.104,1,0,-axle)
      .part(quad,bone,.956,.906,-.525,.433,.104,1,0,axle),fleet.stencil))
    for(const z of [-1.31,1.31])for(const s of sides){
      const m=fleet.get('tire',tire,fleet.rubber)
      this.wheels.push(m)
      m.position.set(s*.85,.43,z)
      m.scale.x=s
      this.close.add(m)
    }
    if(kind==='rover'){
      const spare=fleet.get('tire',tire,fleet.rubber)
      spare.position.set(-.375,1.196,1.951)
      spare.rotation.y=-axle
      spare.scale.setScalar(.811)
      this.body.add(spare)
    }
    const contact=new T.Mesh(new T.PlaneGeometry(2.95,5.7),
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
      head.position.y=.71
      const arms=this.fleet.get(i?'folded':'driver',()=>{
        const b=new Batch()
        for(const s of sides){
          b.part(padded,orange,s*.21,.463,0,.18,.177,.183)
          b.beam(iron,[s*.212,.413,0],[s*.252,.228,-.146],.132)
          b.beam(iron,[s*.252,.228,-.146],[s*.15,i?.123:.293,-.314],.105)
          b.part(padded,black,s*.15,i?.123:.293,-.314,.087,.098,.104)
        }
        return b
      },this.fleet.rubber)
      const legs=this.fleet.get('windowSeat',()=>{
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
    if(!c.hp&&!this.destroyed){
      const paint=this.fleet.metal.clone()
      paint.color.setHex(0x493635)
      this.chassis.material=paint
      this.destroyed=true
    }
    this.lights.visible=!!c.hp&&!c.flip&&(!!c.speed||this.fleet.metal.roughness<.4)
    for(const rider of this.seats.values())rider.root.visible=false
    for(const p of s.players) {
      if(p.car!==c.id||!p.alive||inside&&p.id===id)continue
      const out=p.seat>0&&p.aim!=='hip'&&!c.flip
      if(range>=32&&!out)continue
      const rider=this.passenger(p.seat)
      const {root,torso,head,arms,legs,raised}=rider
      rider.outfit.update(p,head,torso)
      const {hipX,hipY,eyeX,eyeY,forward}=seatPose(p.seat,out,p.yaw-c.yaw)
      root.visible=true
      root.position.set(hipX,hipY,-forward)
      torso.position.set((eyeX-hipX)*.67,eyeY-hipY-.725,0)
      torso.rotation.y=out?c.yaw-p.yaw:0
      legs.visible=raised.visible=out
      arms.visible=!out
      head.rotation.y=out?0:clamp(c.yaw-p.yaw,-.83,.83)
      head.rotation.x=out?p.pitch*.54:0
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
    for(const wheel of this.wheels){
      const {x,z}=wheel.position
      const local=new T.Vector3(x,0,z).applyQuaternion(this.group.quaternion)
      const h=terrainRoadHeight(s,c.x+local.x,c.z+local.z)
      const target=c.flip?.43:clamp(.43+(h-c.y-local.y),.334,.514)
      wheel.position.y=damp(wheel.position.y,target,21,dt)
      wheel.rotation.set(this.spin,z<0?-steer:0,0,'YXZ')
    }
  }
}

export class Rides {
  private plane?:Transport
  private fleet=new Fleet()
  private cars=new Map<string,RoadVehicle>()
  private time=0
  constructor(private scene:T.Scene,private lib:Models) {}
  update(s:State,camera:T.Camera,dt:number,id:string,first:boolean) {
    if(s.config.mode==='br'){
      this.plane??=new Transport(this.scene,this.fleet)
      this.plane.update(s)
    }
    this.fleet.weather(forecast(mapId(s.config),s.config.seed,s.time).wet)
    const elapsed=s.time===this.time?0:dt
    this.time=s.time
    for(const c of s.cars) {
      let car=this.cars.get(c.id)
      if(!car){
        car=new RoadVehicle(this.scene,this.fleet,this.lib,c.kind??'rover')
        this.cars.set(c.id,car)
      }
      car.update(s,c,camera,elapsed,id,first)
    }
  }
}

