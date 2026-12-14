import * as T from 'three'
import {breastStroke,swimCadence} from './swimPose.js'
import * as suit from './flightSuit.js'
import {gearModel,hood,Outfit} from './gear.js'
import {textile} from './tailoring.js'
import {detail} from './expedition.js'
import {portrait} from './portrait.js'
import {refit} from './fieldWear.js'
import {BodyMotion,actionTime,armBeat,cyclePose,envelope,pickupPose,strideLength,transformPoint} from './bodyMotion.js'
import {Parafoil,fabric,placePilot} from './parafoil.js'
import {ChuteAttitude} from '../chuteAttitude.js'
import {isScope,surfaceSidearm,type Player,type Weapon,type MapId,throwables,modType,tuning,leanPose,wallPitch} from '@rift/game'
import {Batch,hoop,padded,tube,wear} from './geometry.js'
import {kitModel,kitCell} from './kitModels.js'
import {handProp} from './handProps.js'
import {PropFinish} from './propFinish.js'
import type {State} from '@rift/game'
import {throwPose,foregroundGrip} from './throwVisual.js'
import {meleePose} from './meleePose.js'
import {canSprintFire,handPose,panCover,stanceBlend,clearanceStance,jumpingUnarmed} from '@rift/game'
import {foregroundPan} from './panView.js'
import {FreeArms} from './freeArms.js'
import {PilotGroup} from './pilotVisibility.js'
import {slideStep} from '../slideStep.js'

const lining=0x181e22, edge=0x555b5b, steel=0x818889
const {sin,cos,min,PI}=Math, {damp,lerp}=T.MathUtils
// Ease the prop out of the diagonal carry, not the avatar out of its stride.
const sprintLift=(p:Player)=>p.trigger&&canSprintFire(p)?.78:0
export const podColors:Record<string,number>={frag:0xfb8231,flash:0xffeaa8,smoke:0xe2dcc6,fire:0xff3309,rift:0x34bfff}

function item(id:string,mods:string[],separate=false) {
  const a=new Batch()
  if(throwables.includes(id)) {
    a.part(padded,edge,0,0,0,.094,.144,.094)
    a.part(tube,podColors[id],0,.03,0,.105,.046,.105)
    a.part(tube,lining,0,.079,0,.07,.03,.07)
    a.part(hoop,steel,.028,.086,0,.047,.047,.047)
    for(let i=-1;i<2;i++) a.box(lining,i*.02,-.022,0,.011,.048,.098)
    return a
  }
  return handProp(id)??kitModel(id,mods,separate)
}

export class Models {
  private near=textile()
  private weave=wear(true)
  private material=new T.MeshStandardMaterial({map:this.weave,vertexColors:true,roughness:.64,metalness:.14})
  private textile=new T.MeshStandardMaterial({map:this.weave,vertexColors:true,bumpMap:this.weave,bumpScale:.00079,roughness:.89})
  private meshes=new Map<string,T.Mesh>()
  private props?:PropFinish
  get(key:string,make:()=>Batch,equipment=false) {
    if(!this.meshes.has(key)){
      const cloth=['jacket','hood','neck','pack','thigh','lowerLeg','boot','arm','sleeve','glove'].includes(key)
      const pickup=key.startsWith('pickup:')&&key!=='pickup:canopy'
      const batch=make()
      this.meshes.set(key,equipment||pickup?(this.props??=new PropFinish()).mesh(batch):batch.mesh(cloth?this.textile:this.material))
    }
    const mesh=this.meshes.get(key)!.clone()
    if(Object.hasOwn(detail,key))mesh.userData.garment=key
    return mesh
  }
  wing(){
    if(!this.meshes.has('chute')){
      const material=this.textile.clone()
      material.side=T.DoubleSide
      const sail=new T.Mesh(fabric(),material)
      sail.castShadow=sail.receiveShadow=true
      this.meshes.set('chute',sail)
    }
    return this.meshes.get('chute')!.clone()
  }
  tailor(root:T.Object3D,near:boolean,female=false){
    root.traverse(obj=>{
      const key:string=obj.userData.garment
      if(!key || !(obj instanceof T.Mesh))return
      // Refit once per cut and LOD, not per instance. Only the render mesh
      // changes; the skeleton, carried equipment and collision stay put.
      const base=near?'near:'+key:key
      const name=female&&key!=='pack'?'f:'+base:base
      if(!this.meshes.has(name)){
        if(key==='hood')this.meshes.set(name,portrait(female,near).mesh(this.textile))
        else{
          if(!this.meshes.has(base))this.meshes.set(base,detail[key]().mesh(this.near))
          if(name!==base)this.meshes.set(name,refit(this.meshes.get(base)!,key))
        }
      }
      const model=this.meshes.get(name)!
      obj.geometry=model.geometry
      obj.material=model.material
    })
  }
  gear(id:string){
    const key='gear:'+id
    if(!this.meshes.has(key)){
      const mesh=(this.props??=new PropFinish()).mesh(gearModel(id),!id.startsWith('helmet'))
      const g=mesh.geometry
      g.computeBoundingBox()
      g.userData.anchor=g.boundingBox!.getCenter(new T.Vector3())
      g.center()
      this.meshes.set(key,mesh)
    }
    return this.meshes.get(key)!.clone()
  }
  tool(w:Weapon|string,separate=false) {
    const id=typeof w==='string'?w:w.id, mods=typeof w==='string'?[]:w.mods.map(modType)
    return this.get(id+mods.join(',')+(separate?'FPP':''),()=>item(id,mods,separate),true)
  }
  cell(w:Weapon):T.Mesh|null {
    const mods=w.mods.map(modType)
    const key='cell:'+w.id+(mods.some(m=>m==='extended'||m==='combo')?':extended':'')
    if(!this.meshes.has(key)){
      const batch=kitCell(w.id,mods)
      if(!batch)return null
      return this.get(key,()=>batch,true)
    }
    return this.meshes.get(key)!.clone()
  }
  dispose(){
    for(const mesh of this.meshes.values()) mesh.geometry.dispose()
    this.props?.dispose()
    this.weave.dispose()
    this.near.map?.dispose()
    this.near.dispose()
    this.textile.dispose()
    this.material.dispose()
  }
}
class Hand {
  group=new T.Group()
  sway=1
  cell:T.Mesh|null=null
  center=new T.Vector3()
  private id=''
  constructor(private library:Models,private separate=false) {}
  update(p:Player,slot:number) {
    const w=slot===5?p.throwable:p.slots[slot],id=typeof w==='string'?w:w?w.id+w.mods.join('-'):''
    this.group.visible=!!w
    if(this.id!==id){
      this.id=id
      this.sway=w&&typeof w!=='string'?(w.id==='orb'?.22:tuning(w).sway):1
      this.group.clear()
      if(w)this.group.add(this.library.tool(w,this.separate))
      this.cell=this.separate&&w&&typeof w!=='string'?this.library.cell(w):null
      if(this.cell){
        this.cell.geometry.computeBoundingBox()
        this.cell.geometry.boundingBox!.getCenter(this.center)
        this.group.add(this.cell)
      }
    }
  }
}
class Supply {
  root=new T.Group()
  med:T.Mesh
  drink:T.Mesh
  constructor(lib:Models) {
    this.med=lib.get('firstAid',()=>suit.consumable('heal'),true)
    this.drink=lib.get('can',()=>suit.consumable('boost'),true)
    this.root.add(this.med,this.drink)
  }
  update(p:Player) {
    const {task}=p
    this.root.visible=task?.kind==='heal'||task?.kind==='boost'||task?.kind==='revive'
    this.med.visible=task?.kind!=='boost'
    this.drink.visible=!this.med.visible
    return this.root.visible?envelope(actionTime(p)):0
  }
}

// The sandbox can replace an entire set of NPCs between two frames, even
// when the count stays the same. Never evict pilots for being off camera.
export function retireSandboxPilots(people:Map<string,Pilot>,roster:string[],players:readonly Pick<Player,'id'>[]){
  if(roster.length===players.length&&players.every((p,i)=>p.id===roster[i]))return
  roster.length=0
  for(const p of players)roster.push(p.id)
  for(const [id,pilot] of people)if(!roster.includes(id)){
    pilot.detach()
    people.delete(id)
  }
}

export class Pilot {
  private near=false
  private female=false
  root=new PilotGroup()
  private upper=new PilotGroup()
  private chest:T.Mesh
  readonly helmet:T.Mesh
  private backpack=new T.Group()
  private parachutePack:T.Mesh
  private outfit:Outfit
  private canopy?:Parafoil
  private deployAt?:number
  private attitude=new ChuteAttitude()
  private body:BodyMotion
  private tool:Hand
  private carried:Hand[]
  private stowedPan?:T.Mesh
  private aid:Supply
  private reload=0
  private toss=0
  private hold=0
  private lifted=0
  private runLift=0
  constructor(private lib:Models,mode:MapId='training') {
    this.chest=lib.get('jacket',suit.jacket)
    this.helmet=lib.get('hood',hood)
    this.helmet.userData.garment='hood'
    this.outfit=new Outfit(lib)
    this.parachutePack=lib.get('pack',suit.pack)
    this.backpack.add(this.parachutePack)
    this.chest.add(this.helmet,this.backpack)
    this.helmet.position.set(0,.731,-.034)
    this.tool=new Hand(lib)
    this.carried=[new Hand(lib),new Hand(lib)]
    this.chest.add(...this.carried.map(h=>h.group))
    this.aid=new Supply(lib)
    this.body=new BodyMotion(lib,this.root,mode,this.upper)
    this.upper.add(this.chest,this.tool.group,this.aid.root)
    this.root.add(this.upper)
  }
  detach(){
    this.root.removeFromParent()
    this.canopy?.dispose()
  }
  update(p:Player,dt:number,time:number,distance=0,state?:State,legsOnly=false) {
    const near=distance<(this.near?16:13)
    const female=p.appearance==='female'
    if(near!==this.near||female!==this.female) {
      this.near=near
      this.female=female
      this.lib.tailor(this.root,near,female)
    }
    const {task,motion}=p
    const fly=motion==='chute',dive=motion==='fall'
    const {slot,travel:swap}=handPose(p)
    const loaded=slot===5||!!p.slots[slot]
    this.upper.visible=!legsOnly
    const body=this.body
    const cast=!legsOnly&&state?throwPose(state,p):undefined
    body.update(p,dt,time,this.chest,this.helmet,loaded,state,legsOnly,slot===5?cast?.weight:0)
    if(!fly)this.deployAt=undefined
    else if(p.deploy!==undefined&&p.deploy<1)this.deployAt=time-.8*p.deploy
    const pose=this.attitude.sample(fly,p.wing?.turn??0,p.wing?.bank??0,dt,false,p.deploy)
    placePilot(this.root,p,pose,body.approach,this.deployAt===undefined?Infinity:time-this.deployAt)
    if(legsOnly)return
    for(const [n,hand] of this.carried.entries()){
      const side=n?-1:1
      hand.group.visible=!fly&&!dive&&slot!==n+1&&distance<45&&!!p.slots[n+1]
      if(!hand.group.visible)continue
      hand.update(p,n+1)
      hand.group.position.set(side*(p.pack?.275:.21),n?.305:.32,p.pack?.35:.2)
      hand.group.rotation.set(n?-1.49:1.48,0,-.155,'ZXY')
    }
    this.parachutePack.visible=fly||dive
    this.outfit.update(p,this.helmet,this.chest,this.backpack)
    const spring=body.walk*sin(4*PI*body.phase-.52)
    this.backpack.position.y=.01*spring
    this.backpack.rotation.x=.023*spring-.025*body.landing
    this.backpack.rotation.z=body.walk*cos(2*PI*body.phase)*.027
    const use=this.aid.update(p)
    const boost=task?.kind==='boost'?use:0
    const aid=this.aid.root
    aid.position.copy(transformPoint(this.chest,.016,.21+boost*.43,-.38+.14*boost))
    aid.rotation.set(-boost*1.16,.21,.13*sin(time*6))
    aid.scale.setScalar(use)
    this.tool.update(p,slot)
    const tool=this.tool.group
    const {armed,lean,walk,sprint,prone,shoulder,phase,launched}=body
    tool.visible=tool.visible&&armed>.27&&!p.down&&(motion!=='swim'||slot===3&&surfaceSidearm(p))
    const progress=actionTime(p)
    const reloading=task?.kind==='reload'
    const cycle=reloading&&task.rounds?(progress*task.rounds)%1:progress
    this.reload=damp(this.reload,reloading?envelope(progress)*(.55+.45*envelope(cycle,.4)):0,20,dt)
    this.lifted=damp(this.lifted,p.recoil>.0006||p.aim!=='hip'||p.slot===5?1:0,12,dt)
    this.runLift=damp(this.runLift,sprintLift(p),16,dt)
    this.toss=damp(this.toss,task?.kind==='throw'?sin(progress*Math.PI):0,36,dt)
    this.hold=damp(this.hold,task?.kind==='cook'?1:0,17,dt)
    const {toss,reload}=this
    const hold=this.hold*(p.lowToss?-.38:1)
    const roll=(.052+.081*sprint)*walk*sin(phase*Math.PI*2)*(1-.8*shoulder)*this.tool.sway
    const reach=.269+.029*shoulder-.056*reload+.186*toss-.188*hold
    const lowered=sprint*(1-this.runLift)
    const height=.369+.073*this.lifted+.107*shoulder-.136*reload-.11*lowered-.18*swap+.32*hold+.16*toss
    const pitch=p.pitch*(1-body.healing)-.096+.113*this.lifted-.32*lowered+.23*reload+.78*hold+.22*toss+min(.14,p.recoil)
    // Hold the active item in actor space; the shoulder solver takes up the difference.
    const shoulderJoint=transformPoint(this.chest,.127,.489,0)
    tool.position.set(.016-.059*shoulder+.093*hold+roll*.36,height-.489-.18*(1-armed),-reach)
      .applyAxisAngle(X,pitch*.72).add(shoulderJoint)
    tool.position.z-=.046*prone
    tool.position.y+=.143*prone
    tool.rotation.set(pitch,.18*reload+.68*lowered+.12*swap,roll+leanPose(lean).roll-.91*reload)
    if(slot===1||slot===2){
      // Both hands stay on the same moving prop; easing out for deliberate actions
      // leaves aiming, reload and the near-wall pose on their existing tracks.
      const drift=walk*(1-shoulder)*(1-swap)*(1-reload)*(1-prone)*(1-use)
      const rock=drift*armBeat(phase*2*PI,body.run,sprint)
      tool.position.z-=.035*rock
      tool.position.y+=.016*drift*sin(4*PI*phase-.68)
      tool.rotation.y-=.066*rock
    }
    const cycling=cyclePose(p)
    tool.rotation.z-=.29*cycling
    tool.position.y-=.04*cycling
    if(swap){
      const high=slot===1
      tool.position.lerp(transformPoint(this.chest,high?.3:-.28,high?.62:.09,.17),swap)
      tool.rotation.x=lerp(tool.rotation.x,high?1.32:-1.25,swap)
    }
    if(p.wallPose){
      tool.position.set(shoulderJoint.x+.04,shoulderJoint.y-.05,-.068)
      tool.rotation.set(p.wallPose*wallPitch,0,-.14*p.wallPose)
    }
    tool.visible=tool.visible&&launched<.22
    if(cast){
      tool.position.copy(cast.origin).sub(this.root.position).applyQuaternion(this.root.quaternion.clone().invert())
      tool.quaternion.copy(cast.rotation)
      tool.visible=cast.ready
    }
    const pan=panCover(p,state)
    if(pan&&!pan.held){
      if(!this.stowedPan){
        this.stowedPan=this.lib.tool('pan')
        this.upper.add(this.stowedPan)
      }
      this.stowedPan.position.copy(pan.grip)
      this.stowedPan.quaternion.copy(pan.rotation)
    }
    if(this.stowedPan)this.stowedPan.visible=!!pan&&!pan.held
    if(slot===4&&p.slots[4]?.id==='pan')tool.visible=!!pan?.held
    if(pan?.held){
      tool.position.copy(pan.grip)
      tool.quaternion.copy(pan.rotation)
    }
    this.body.reach(p,this.chest,tool,aid,loaded,reload,slot,swap,pan?.held?1:cast?.weight)
    if(fly&&!this.canopy){
      this.canopy=new Parafoil(this.lib,body.risers)
      this.upper.add(this.canopy.root)
    }
    this.canopy?.update(p,this.root.rotation.x)
    body.rollOnLanding(p,this.root,this.chest,this.helmet)
  }
}

const X=new T.Vector3(1,0,0)
const down=new T.Vector3(0,-1,0)

class Sleeve {
  wrist:T.Mesh
  arm:T.Mesh
  constructor(lib:Models,scene:T.Scene,private side:number) {
    this.wrist=lib.get('glove',suit.glove)
    this.arm=lib.get('arm',suit.forearm)
    this.wrist.scale.x=-side
    lib.tailor(this.arm,true)
    lib.tailor(this.wrist,true)
    scene.add(this.wrist,this.arm)
  }
  pose(goal:T.Vector3,rotation:T.Quaternion,visible:boolean,aspect:number,tuck:number,elbow?:T.Vector3) {
    this.arm.visible=this.wrist.visible=visible
    if(!visible)return
    const span=lerp(.33,this.side<0?.132:.26,tuck)
    const origin=this.arm.position.set(this.side*min(span,aspect*.42),-.339-.115*tuck,.034)
    if(elbow)origin.copy(elbow)
    const arm=goal.clone().sub(origin)
    this.wrist.position.copy(goal)
    this.wrist.quaternion.copy(rotation)
    this.arm.scale.set(1.12,arm.length()/lerp(.38,.354,tuck),1.12)
    this.arm.quaternion.setFromUnitVectors(down,arm.normalize())
  }
}

const edgeSky=new T.Color(0xcadffe),edgePulse=new T.Color(0xffb467)

function dimsReflection(id:string){
  const type=modType(id)
  return type==='suppressor'||type==='shroud'
}

export class ViewModel {
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(62,1,.012,8)
  private sky=new T.HemisphereLight(0xd6e7fa,0xb99d86,1.58)
  private key=new T.DirectionalLight(0xffedce,3.14)
  private edge=new T.DirectionalLight(edgeSky,.57)
  private grip:Hand
  private left:Sleeve
  private right:Sleeve
  private boot:T.Mesh
  private shin:T.Mesh
  private supply:Supply
  private shoulder=0
  private freeArms=new FreeArms()
  private elbows=[new T.Vector3(),new T.Vector3()]
  private gait=0
  private carry=0
  private runLift=0
  private slideBrace=0
  private step=0
  private reload=0
  private throwWind=0
  private observer?:string
  private previousTime=-1
  private turn=0
  private heading=0

  private female=false
  constructor(private lib:Models) {
    this.grip=new Hand(lib,true)
    this.left=new Sleeve(lib,this.scene,-1)
    this.right=new Sleeve(lib,this.scene,1)
    this.boot=lib.get('boot',suit.boot)
    this.shin=lib.get('lowerLeg',suit.shin)
    this.boot.visible=this.shin.visible=false
    this.scene.add(this.boot,this.shin)
    this.supply=new Supply(lib)
    this.key.position.set(-2,3,-1)
    this.edge.position.set(1,.55,.55)
    this.scene.add(this.grip.group,this.supply.root,this.sky,this.key,this.edge)
  }

  // The foreground has its own camera. Express the existing sky and sun in
  // that camera's frame so a turn changes the light on cloth and hard edges.
  // Reuse the world's prefiltered sky; low quality needs no extra texture.
  private daylight(camera?:T.PerspectiveCamera,world?:T.Scene,sun?:T.DirectionalLight){
    if(!camera||!world||!sun)return
    this.key.position.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
    this.key.color.copy(sun.color)
    this.key.intensity=sun.intensity*.89
    this.sky.position.set(0,1,0).transformDirection(camera.matrixWorldInverse)
    this.sky.intensity=(world.environment?1.06:1.43)+.065*sun.intensity
    if(world.environment){
      this.scene.environmentIntensity=world.environmentIntensity*.76
      // Three's PMREM shader negates each Euler angle for its lookup.
      const {x,y,z,order}=camera.rotation
      this.scene.environmentRotation.set(-x,-y,-z,order)
    }
  }

  render(renderer:Pick<T.WebGLRenderer,'clearDepth'|'render'>,p:Player,aspect:number,ads:number,elapsed:number,time:number,
    state?:State,worldCamera?:T.PerspectiveCamera,world?:T.Scene,sun?:T.DirectionalLight) {
    if(p.down||p.zoom>1.7&&ads>.8){this.observer=undefined;return}
    const female=p.appearance==='female'
    if(this.female!==female){
      this.female=female
      for(const sleeve of [this.left,this.right]){
        this.lib.tailor(sleeve.arm,true,female)
        this.lib.tailor(sleeve.wrist,true,female)
      }
    }
    // TPP skips this render pass. Don't carry a stale pose across a long gap,
    // a new spectator target, or the simulation clock restarting.
    const resumed=this.observer!==p.id||time<this.previousTime||time-this.previousTime>.25
    const dt=resumed||time===this.previousTime?0:elapsed
    if(resumed){
      this.observer=p.id
      this.gait=0
      this.heading=p.yaw
    }
    this.previousTime=time
    const settle=(value:number,target:number,rate:number)=>resumed?target:damp(value,target,rate,dt)
    const {slot,travel:swap}=handPose(p)
    this.grip.update(p,slot)
    const model=this.grip.group
    model.matrixAutoUpdate=true
    const {task,motion}=p
    const progress=actionTime(p)
    const vault=motion==='vault'
    const swim=motion==='swim' && (slot!==3 || !surfaceSidearm(p))
    this.reload=settle(this.reload,task?.kind==='reload'?envelope(progress):0,20)
    const speed=Math.hypot(p.vx,p.vz)
    const stepping=motion==='ground'
    this.carry=settle(this.carry,stepping?T.MathUtils.smoothstep(speed,3.8,6.3):0,12)
    this.runLift=settle(this.runLift,sprintLift(p),16)
    this.step=settle(this.step,stepping?min(1,speed*.48):0,17)
    this.throwWind=settle(this.throwWind,task?.kind==='cook'?1:0,17)
    const turn=Math.atan2(sin(p.yaw-this.heading),cos(p.yaw-this.heading))
    this.turn=settle(this.turn,T.MathUtils.clamp(turn,-.07,.07),14)
    this.heading=p.yaw
    const side=(p.vx*cos(p.yaw)+p.vz*sin(p.yaw))/Math.max(.01,speed)
    const {crouch,prone}=state?clearanceStance(state,p):stanceBlend(p)
    const pace=strideLength(speed,side,crouch)
    this.gait+=dt*(swim?2*PI*swimCadence(p):stepping?2*PI*speed/pace:0)
    const sway=this.grip.sway
    const walk=this.step*(1-ads*.89)*sin(this.gait)
    const toss=task?.kind==='throw'?sin(progress*Math.PI):0
    const optic=p.slots[slot]?.mods.some(id=>id==='dot'||id==='holo'||isScope(id))
    // The tall base silhouette of storm also needs the extra overlay clearance.
    const centerY=optic||p.slots[slot]?.id==='storm'?-.136:-.107
    const use=this.supply.update(p)
    const boost=this.supply.drink.visible?use:0
    const z=slot===5?-.41:-.49
    const {reload,throwWind}=this
    const framed=slot>=1&&slot<=3&&!vault&&!swim
    // Aim from the shoulder is distinct from both the relaxed carry and the
    // centered overlay. Transition on the same clock as the other foreground poses.
    this.shoulder=framed?settle(this.shoulder,p.aim==='shoulder'?1:0,16):0
    const shoulder=this.shoulder*(1-ads)*(1-reload)
    const carry=this.carry*(1-ads)
    const width=framed?T.MathUtils.clamp(aspect*.65,.26,1):1
    const framedWeight=framed?1-Math.max(use,swap):0
    const narrow=Math.min(1,aspect*1.23)
    const bob=(.007*sin(time*2.4)+(.015+.014*carry)*walk**2)*sway
    const landing=task?.kind==='land'?sin(progress*Math.PI):0
    const air=motion==='air'?T.MathUtils.clamp(p.vy*.006,-.055,.041):0
    model.visible=model.visible&&!swim&&!vault&&use<.57
    // The world camera already carries the full climb. Keep the sight window
    // around the center dot and give the foreground only a brief pulse in ADS.
    const pulse=p.chain?ads*(1-T.MathUtils.smoothstep(p.sinceShot,0,.095)):0
    const kickBack=min(.084,p.recoil*.7)*(1-ads)+.016*pulse
    const kickPitch=min(.16,p.recoil*.8)*(1-ads)
    // The foreground uses its own projection; the world FOV and HUD don't
    // change on narrow screens. Keep the support sleeve below the center.
    const lateral=framed?width:narrow
    // The lifted pose stays to the right of the central HUD mark even in portrait.
    const lift=framedWeight*reload
    // Use the lower-right corner in landscape; keep the narrow-screen
    // silhouette and the centered ADS endpoint independent of this offset.
    const corner=framedWeight*(1-this.shoulder)*(1-reload)*T.MathUtils.smoothstep(aspect,1,1.65)
    // Keep the lower horizon readable as the body folds towards the ground.
    // Use the shared pose, not elapsed render frames or the final stance.
    const low=stepping?(.39*crouch+prone)*framedWeight*(1-reload):0
    const restX=lerp(.213,.168,framedWeight)-.045*shoulder+.034*corner+.022*low
    const restY=lerp(-.189,-.247-.02*(1-width),framedWeight)+.043*shoulder+.012*corner-.027*low
    const restZ=z-.025*framedWeight+.05*shoulder+.017*corner-.013*low
    model.position.set(((restX+(.016*walk-this.turn*.64)*sway+.049*throwWind-.073*toss)*lateral)*(1-ads)+lift*(.067-.047*width),
      lerp(restY,centerY,ads)-.49*use-(bob+.09*landing+air)*(1-ads)+.083*reload+.128*toss+.11*throwWind-.172*swap+.003*pulse,
      lerp(restZ,z+.046,ads)+.066*use-.23*toss+.13*throwWind+.018*walk*sway+kickBack)
    const lowered=carry*(1-this.runLift)
    model.rotation.set(.036*(1-ads)+.34*reload-.13*lowered+kickPitch+.18*throwWind-.33*swap,
      (.205-.031*framedWeight-.042*shoulder)*width*(1-ads)-.036*lift*width+.64*lowered,-.038*(1-ads)-.72*reload-.084*lowered)
    // The lower carry follows the chest half a beat behind the hands.
    // Keep this small and local to sprinting; never offset the sight plane.
    if(framed&&stepping&&p.aim==='hip'&&!task&&!p.wallPose){
      const load=carry*this.step*(1-ads)*(1-this.shoulder)
      model.position.z+=.012*load*cos(this.gait-.21)
      model.position.y+=.006*load*sin(2*this.gait-.36)
      model.rotation.z+=.017*load*cos(this.gait-.31)
    }
    // A brief low carry lets the sleeves brace during the C–W–C
    // transition. The overlay never shifts a sight picture or a reload.
    const pulseBrace=slideStep(p)
    this.slideBrace=settle(this.slideBrace,pulseBrace,pulseBrace>this.slideBrace?21:12)
    if(framed&&p.aim==='hip'&&!task&&!p.wallPose){
      const brace=this.slideBrace*(1-ads)*(1-this.shoulder)
      model.position.y-=.055*brace
      model.position.z+=.035*brace
      model.rotation.x-=.14*brace
    }
    const cycling=cyclePose(p)
    model.rotation.z-=.34*cycling
    model.position.z+=.055*cycling
    if(swap){
      model.position.x+=swap*(slot===1?.49:-.42)*narrow
      model.position.y+=swap*(slot===1?.14:-.26)
      model.rotation.x+=swap*(slot===1?1.19:-.22)
    }
    // One-handed items move with the wrist, not with the two-hand camera rig.
    // Keep the return arc low, and let the other sleeve swing into the frame.
    const handWidth=min(1,.78*aspect)
    const held=slot===4&&model.visible&&!p.wallPose
    const gesture=meleePose(p)
    // A jump can outlast the punch. Let the wrists ease down during that
    // gap without freezing a full running stride in midair.
    const free=slot===0&&(stepping||jumpingUnarmed(p)&&gesture?.id!=='kick')&&!p.wallPose&&!p.down&&!task
    const unarmed=free&&(!gesture||gesture.id==='punch')
    this.freeArms.update(stepping?speed:0,side,p.melee?.id==='punch'&&p.melee.time>0,resumed||!unarmed,dt)
    const run=T.MathUtils.smoothstep(speed,1.6,3.6)
    const swing=armBeat(this.gait,run,carry)*this.step*(1-swap)
    if(held){
      model.position.set((.219-.047*swing-.38*this.turn+.23*swap)*handWidth,
        -.175+.046*swing+.014*carry-.32*swap-.46*use-.067*landing-air-bob*.46,
        -.5-(.055+.021*carry)*swing+.116*swap)
      model.rotation.set(-.69+.18*swing-.69*swap,.42+.085*swing,(-.18+.14*swing)*handWidth)
      // Turn the wider silhouettes partially edge-on in portrait without
      // changing the world projection or detaching them from the glove.
      const id=p.slots[slot]?.id
      if(id==='pan'||id==='pickaxe')model.rotateY(.98*(1-handWidth))
      if(gesture){
        const {x,y,z,tilt,roll,weight}=gesture
        const lateral=id==='pan'?.68:.93
        model.position.lerp(new T.Vector3(x*handWidth*lateral,-.145+.43*y,-.35+.59*z),weight)
        model.quaternion.slerp(new T.Quaternion().setFromEuler(
          new T.Euler(tilt,.36+.77*(1-handWidth),roll*handWidth*(id==='pan'?.72:1))),weight)
      }
    }
    if(p.wallPose){
      model.position.set(.21*narrow,-.084-p.wallPose*.088,-.51)
      model.rotation.set(p.wallPose*wallPitch,0,-.12*p.wallPose)
    }
    const aid=this.supply.root
    aid.position.set(.014,-.41+.269*use+.048*boost,-.39+.132*boost)
    aid.rotation.set(-.96*boost,.26+.17*sin(time*5),.11*sin(time*8))
    const cell=this.grip.cell
    const reloading=task?.kind==='reload'
    const cycle=reloading&&task.rounds?(progress*task.rounds)%1:progress
    const shift=reloading?envelope(T.MathUtils.clamp((cycle-.08)*(task.empty&&!task.rounds?1.52:1.22),0,1),.45):0
    if(cell)cell.position.set(-.055*shift,-.247*shift,.067*shift)
    const left=transformPoint(model,-.039,-.051,-.243)
    const right=transformPoint(model,.018,-.085,.034)
    if(cycling)right.lerp(transformPoint(model,.071,.018,.048+.075*cycling),cycling)
    let showLeft=(slot<3||reloading)&&model.visible,showRight=model.visible
    if(held)right.copy(model.position)
    if(held||free&&gesture?.id==='kick'){
      // Raise the resting wrists early, even at walking pace; speed still
      // controls arc length, not whether the return stroke leaves the frame.
      const rise=T.MathUtils.smoothstep(this.step,.02,.49)*(1-swap)
      const stride=(target:T.Vector3,side:number)=>{
        const arc=swing*side
        target.set(side*(.224-.043*arc)*handWidth,
          lerp(-.415,-.193,rise)+.043*arc-.24*swap,-.492-.07*arc)
      }
      stride(left,-1)
      showLeft=rise>.004
      if(free){
        stride(right,1)
        showRight=showLeft
      }
    }
    if(reloading){
      const offset=cell?this.grip.center.clone().add(cell.position):new T.Vector3(-.035,-.05-.21*shift,-.125)
      if(task.empty&&!task.rounds&&progress>.74){
        const finish=envelope((progress-.74)/.26,.45)
        offset.lerp(new T.Vector3(-.05,.045,.014),finish)
      }
      left.lerp(transformPoint(model,offset.x-.031,offset.y,offset.z),reload)
    }
    const rot=model.quaternion.clone()
    if(free)rot.setFromEuler(new T.Euler(-.45+.21*swing,.44,-.22))
    if(aid.visible){
      left.lerp(transformPoint(aid,-.084,0,0),use)
      right.lerp(transformPoint(aid,.068,0,0),use)
      rot.slerp(aid.quaternion,use)
      showLeft=showRight=true
    }
    if(vault||swim){
      const {reach,out,recovery}=breastStroke(this.gait)
      // Preserve room for the two glove meshes at full extension. Pull the
      // foreground rig back in portrait rather than crossing the wrists.
      const lane=min(1,aspect*.92),depth=1+.48*(1-lane)
      const spacing=.077+(.013+.18*out+.048*(1-reach))*lane*lane
      const pose=(target:T.Vector3,side:number)=>{
        if(vault)target.set(side*.198*narrow,-.417+.282*sin(PI*progress),-.55+.21*progress)
        else target.set(side*spacing,(-.166-.056*recovery+.049*out)*depth,(-.439-.244*reach)*depth)
      }
      pose(left,-1)
      pose(right,1)
      rot.setFromAxisAngle(X,1.15)
      showLeft=showRight=true
    }
    // Reach in from the lower left even when empty-handed. Keep the other
    // hand, held object and camera on their original tracks.
    const pickup=pickupPose(p,time)*(1-ads)
    let leftRotation=(held||free)&&!aid.visible
      ?new T.Quaternion().setFromEuler(new T.Euler(-.45-.21*swing,-.44,.22)):rot
    this.boot.visible=this.shin.visible=gesture?.id==='kick'
    if(unarmed){
      const t=p.melee?1-p.melee.time/p.melee.duration:0
      showLeft=this.freeArms.pose(left,leftRotation,this.elbows[0],-1,aspect,this.gait,gesture,t)
      showRight=this.freeArms.pose(right,rot,this.elbows[1],1,aspect,this.gait,gesture,t)
    }else if(gesture){
      const {id,weight,press,hand}=gesture
      // Each wrist already owns its mirrored glove (thumb on local +X).
      // Mirror yaw and roll, not pitch or mesh scale, when switching hands.
      const poseHand=(target:T.Vector3,rotation:T.Quaternion,side:number,visible:boolean)=>{
        if(!visible)target.set(side*.224*handWidth,-.45,-.4)
        const lead=side===hand
        const goal=lead
          ?new T.Vector3(side*gesture.x*handWidth,-.142+.06*press,gesture.z-.176)
          :new T.Vector3(side*.22*handWidth,-.19-.063*press,-.47)
        const turn=lead
          ?new T.Euler(gesture.tilt,side*.28,side*gesture.roll)
          :new T.Euler(-.64,side*.36,-side*.17)
        target.lerp(goal,weight)
        rotation.slerp(new T.Quaternion().setFromEuler(turn),weight)
      }
      leftRotation=leftRotation.clone()
      poseHand(left,leftRotation,-1,showLeft)
      showLeft=true
      if(id==='kick'){
        poseHand(right,rot,1,showRight)
        showRight=true
        // Reuse the avatar's boot and shin. Grow the foreground segment from
        // below the viewport so it enters and exits without a visibility pop.
        const lift=gesture.jumpKick?.027:0
        const ankle=this.boot.position.set((.15-(gesture.jumpKick?.048:.09)*press)*handWidth,
          lerp(-.64,-.314+.158*press+lift,weight),-.47-.29*press)
        this.boot.rotation.set(.08+.64*press,-.09,.08)
        const knee=this.shin.position.set(.19*handWidth,-.59+(.14+lift)*weight,-.34)
        const axis=ankle.clone().sub(knee)
        this.shin.scale.y=axis.length()/.421
        this.shin.quaternion.setFromUnitVectors(down,axis.normalize())
      }
    }
    if(pickup>0){
      const x=-min(.202,aspect*.17)
      if(!showLeft)left.set(x,-.48,-.4)
      left.lerp(new T.Vector3(x,-.208,-.63),pickup)
      leftRotation=leftRotation.clone().slerp(new T.Quaternion().setFromEuler(new T.Euler(-.54,-.25,.36)),pickup)
      showLeft=true
    }
    this.camera.zoom=1-.31*(1-width)*framedWeight
    this.camera.aspect=aspect
    this.camera.updateProjectionMatrix()
    const cast=state&&worldCamera&&throwPose(state,p)
    if(cast&&state&&worldCamera){
      const point=foregroundGrip(state,cast.origin,worldCamera,this.camera)
      // The object belongs to the world as soon as it is released. Only the
      // empty sleeve follows through, even if the next item is already selected.
      showLeft=false
      model.visible=!!point&&cast.ready
      showRight=!!point&&cast.weight>0
      if(point){
        model.position.copy(point)
        model.quaternion.copy(cast.rotation)
        if(task?.target==='pan'||task?.target==='pickaxe'){
          // Keep wide silhouettes in the portrait frame without moving the grip.
          model.rotateY(1.22*(1-handWidth))
          model.rotateOnWorldAxis(new T.Vector3(0,0,1),.56*(1-handWidth))
        }
        right.set(.24*handWidth,-.46,-.36).lerp(point,cast.weight)
        rot.copy(model.quaternion)
      }
    }
    if(slot===4&&p.slots[4]?.id==='pan'&&state&&worldCamera){
      const pan=panCover(p,state)
      model.visible=!!pan?.held&&foregroundPan(state,p,pan,model,worldCamera,this.camera)
      if(pan?.held){
        showRight=model.visible
        right.copy(model.position)
        rot.copy(model.quaternion)
      }
    }
    this.left.pose(left,leftRotation,showLeft,aspect,framedWeight,unarmed?this.elbows[0]:undefined)
    this.right.pose(right,rot,showRight,aspect,framedWeight,unarmed?this.elbows[1]:undefined)
    // A short warm reflection in the existing fill, never a screen overlay
    // or extra light. Use the same visual suppression as the world effect.
    this.daylight(worldCamera,world,sun)
    const glint=framed&&model.visible&&p.chain&&p.sinceShot<.095&&
      !p.slots[slot]?.mods.some(dimsReflection)
      ?1-T.MathUtils.smoothstep(p.sinceShot,0,.095):0
    this.edge.color.copy(edgeSky).lerp(edgePulse,glint)
    this.edge.intensity=.57+2.25*glint
    renderer.clearDepth()
    // The landscape owns this texture and disposes it at map teardown.
    this.scene.environment=world?.environment??null
    try{renderer.render(this.scene,this.camera)}
    finally{this.scene.environment=null}
  }
}
