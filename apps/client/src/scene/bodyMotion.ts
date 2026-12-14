import * as T from 'three'
import {slideDrive} from '../slideStep.js'
import {GlideHand,glideGlove} from './glideHands.js'
import {breastStroke,swimCadence} from './swimPose.js'
import {diveAngle,ground,isBrMap,terrainHeight,guns,needsCycle,surfaceSidearm,leanPose,stanceBlend,clearanceStance,type MapId,type Player} from '@rift/game'
import * as suit from './flightSuit.js'
import {fitHead} from './headClearance.js'
import {landingHeight,type State} from '@rift/game'
import {meleePose,type MeleePose} from './meleePose.js'
import type { Models } from './pilot.js'

type Limbs=Pick<Models,'get'>

const {cos,sin,hypot,min,max,abs,PI}=Math
const {damp,lerp,clamp,smoothstep}=T.MathUtils
const V=T.Vector3
const down=new V(0,-1,0)
const up=new V(0,1,0)
const bankAxis=new V(0,0,1)
const palmDown=new T.Quaternion().setFromEuler(new T.Euler(-.62,-.24,.36))

// One cycle is two steps. Shorten the stride when side-stepping so the
// trailing ankle can clear the lead leg without crossing the centerline.
export function strideLength(speed:number,side:number,crouch:number){
  return clamp(1.08+.34*speed,1.2,3.38)*(1-.2*abs(side))*(1-.16*crouch)
}

// The wrist trails the torso, then catches up as foot contact shortens at speed.
// Both cameras sample this same stride, never a second wall-clock oscillator.
export function armBeat(gait:number,run:number,sprint:number){
  return cos(gait+.025+.29*run+.17*sprint)
}

class Chain {
  private axis=new V()
  private joint=new V()
  private v=new V()
  constructor(public upper:T.Mesh, public lower:T.Mesh,public tip:T.Mesh,private a:number,private b:number) {}

  // Two-bone solve with an explicit pole. Clamp extension so a large network
  // correction cannot detach a joint or send a knee through the opposite leg.
  solve(origin:T.Vector3,target:T.Vector3,pole:T.Vector3,kneel=0){
    const axis=this.axis.subVectors(target,origin)
    const length=clamp(axis.length(),abs(this.a-this.b)+.005,this.a+this.b-.0001)
    if(axis.lengthSq()<1e-6)axis.copy(down)
    axis.normalize()
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    const along=(length*length+this.a*this.a-this.b*this.b)/(2*length)
    const radius=Math.sqrt(max(0,this.a*this.a-along*along))
    const joint=this.joint.copy(origin).addScaledVector(axis,along)
    if(kneel>0){
      // The knee is free to move on this circle. Choose a point on its
      // outer arc that rests the pad on the floor, even as the hip leans.
      const {x,y,z}=axis, horizontal=hypot(x,z)
      if(horizontal*radius>1e-5){
        const up=clamp((target.y-.078-joint.y)/(radius*horizontal),-1,1)
        const out=Math.sqrt(max(0,1-up*up))
        pole.lerp(this.v.set(z*out-x*y*up,horizontal*horizontal*up,-x*out-z*y*up)
          .divideScalar(horizontal),kneel).normalize()
      }
    }
    joint.addScaledVector(pole,radius)
    const end=this.tip.position.copy(origin).addScaledVector(axis,length)
    this.upper.position.copy(origin)
    this.lower.position.copy(joint)
    this.upper.quaternion.setFromUnitVectors(down,this.v.subVectors(joint,origin).normalize())
    this.lower.quaternion.setFromUnitVectors(down,this.v.subVectors(end,joint).normalize())
  }
}

class Leg extends Chain {
  private lock=new V()
  private planted=false
  constructor(lib:Limbs,private side:number){
    super(lib.get('thigh',suit.thigh),lib.get('lowerLeg',suit.shin),lib.get('boot',suit.boot),.437,.421)
    this.upper.scale.x=side
  }
  pose(p:Player,mode:MapId,hip:T.Vector3,chest:T.Mesh,body:BodyMotion,state?:State,legsOnly=false) {
    const {walk,phase,pace,crouch,prone,swimming,falling,jump,mantle,sprint,chute,
      side,front,contact,run,launched}=body
    const s=this.side
    const c=cos(p.yaw),sn=sin(p.yaw)
    const t=(phase+(s===1?.5:0))%1
    const swing=clamp((t-contact)/(1-contact),0,1)
    const lift=sin(swing*PI)*walk
    // Match ground velocity on both sides of the contact, with a Hermite
    // return arc during the swing. The travel limit keeps the boot in reach.
    const swingStride=contact*(smoothstep(swing,0,1)-.5)-(1-contact)*swing*(1-swing)*(1-2*swing)
    const stride=(t<contact ? contact/2-t : swingStride)*pace*walk
    // Settle onto the trailing knee only at rest. Release before gait contact
    // locks so the stride never drags the heel behind the pilot.
    // Keep the original planted stance until each leg takes its turn to
    // stretch back. The same path runs in reverse when getting up.
    const bend=prone<1?min(1,crouch/(1-prone)):0
    // A relaxed offset reads nicely from behind but looks like a leg is
    // skewed when seen almost directly from above. Settle the first-person
    // stand only; crouch, lean and planted walking feet keep the shared pose.
    const neutralStance=legsOnly?(1-smoothstep(walk,0,.21))*(1-bend)*(1-prone)*(1-clamp(abs(body.lean),0,1)):0
    const kneel=bend*(1-smoothstep(walk,0,.52))*(1-jump)
    const step=s>0?smoothstep(kneel,.38,1):smoothstep(kneel,0,.55)
    const extend=prone+s*.16*sin(PI*prone)
    const trailing=s>0?step:0
    const offset=s*(.143+.043*(bend-kneel)+.016*step+.099*abs(side)*walk)
    const roll=front*walk*(.17*(1-smoothstep(t,0,contact*.2))
      -.28*smoothstep(t,contact*.73,contact)+swing*.45)
    const toe=roll-lift*(.36+.42*run)*sin(PI*swing+.61)-.65*trailing
    const rise=lift*(1-.66*body.slide)*(.093+.095*run+.104*sprint)*(1+.34*cos(PI*swing))
    const foot=new V(offset+side*stride,.106+rise+max(-.175*toe,.076*toe)-.017*trailing+.035*sin(PI*step),
      .111*s*(1-.9*walk)*(1-.84*neutralStance)+(s>0?.22:-.17)*step-front*stride)
    foot.x=s*max(.09,s*foot.x)

    // Pin contacts in world-space, including during turns. Re-acquire an
    // anchor on discontinuities or when the actor stops/transitions.
    const touching=p.motion==='ground'&&t<contact&&walk>.52&&!p.down&&prone<.12
    let x=p.x+c*foot.x-sn*foot.z,z=p.z+sn*foot.x+c*foot.z
    if(touching){
      if(!this.planted||hypot(this.lock.x-x,this.lock.z-z)>.19)this.lock.set(x,0,z)
      x=this.lock.x
      z=this.lock.z
      foot.x=s*max(.09,s*((x-p.x)*c+(z-p.z)*sn))
      foot.z=(z-p.z)*c-(x-p.x)*sn
    }
    this.planted=touching
    let slope=0
    const sample=(x:number,z:number)=>state?terrainHeight(state,x,z):ground(mode,x,z)
    if(p.motion==='ground'&&(isBrMap(mode)||mode==='foundry')&&abs(sample(p.x,p.z)-p.y)<.2) {
      const h=sample(x,z)
      foot.y+=clamp(h-p.y,-.11,.29)
      slope=clamp(Math.atan2(sample(x+.15*sn,z-.15*c)-h,.15),-.47,.47)
    }

    const cycle=sin(t*PI*2)
    // Lift the lead knee on takeoff, tuck around the apex and reach back
    // towards the ground on descent. Use velocity, not time since spawn,
    // so a remote pilot joining mid-jump has the same pose.
    const liftOff=smoothstep(p.vy,-4,4)
    const fold=1-smoothstep(abs(p.vy),.4,5.7)
    foot.lerp(new V(.166*s,.108+.26*fold+.13*liftOff*(1+s),
      .075+.05*fold-(.085+.21*liftOff)*s),jump)
    foot.lerp(new V(.28*s-side*.29,.48+.17*s,.08+front*.41-.21*s),launched)
    foot.lerp(new V(.23*s,.09+.15*(1+s),-.25*s),mantle)
    // Bring the knees forward and the boots almost flat below them, not
    // curled back under the seat. Keep the existing two-bone leg lengths.
    const brace=smoothstep(body.approach,.05,.92)
    foot.lerp(new V(lerp(.15,.122,brace)*s,lerp(.282+.054*s,.42+.009*s,brace),
      lerp(-.143-.081*s+.245*(p.wing?.trim??0),-.39-.02*s,brace)),chute)
    foot.lerp(new V(.21*s,.21+.049*walk*cycle,.97+.097*walk*cycle),extend)
    foot.y+=.055*sin(PI*extend)
    if(swimming){
      const {tuck,recovery}=breastStroke(phase*PI*2)
      const kick=new V((.12+.18*recovery+.07*tuck)*s,1.1+.18*tuck,1.03-.31*tuck)
      kick.lerp(new V(.18*s,1.16+cycle*.192,1.05),body.crawl)
      foot.lerp(kick,swimming)
    }
    const hipJoint=new V((.094+.024*neutralStance)*s,0,0)
    if(falling)hipJoint.applyQuaternion(body.fallFrame)
    hipJoint.add(hip)
    const pole=new V(s*(.222-.10*neutralStance+.22*bend-.26*kneel)+.42*side*walk,.03*run,-1)
    if(s>0)pole.x+=.77*body.slide
    pole.lerp(new V(1.89*s,-.69,-.11),extend)
    // Keep the knee outside its ankle as the foot passes under the hip.
    pole.x+=s*.65*sin(PI*extend)
    pole.lerp(new V(s*(.08+.6*swimming*(1-body.crawl)),-1,.01),swimming)
    const tuck=max(0,body.dive)
    if(falling){
      // Keep the heels back and the knees flexed even in the steep dive.
      const heel=.145+(.222+.014*body.wind)*(1-tuck)
      foot.lerp(new V(s*(.282-.258*tuck),-.56-.224*tuck,heel)
        .applyQuaternion(chest.quaternion).add(hipJoint),falling)
      pole.lerp(new V(.31*s,0,-1).applyQuaternion(chest.quaternion),falling)
    }
    const kick=s>0&&body.gesture?.id==='kick'?body.gesture:undefined
    if(kick){
      const {weight,press,jumpKick}=kick
      const lift=jumpKick?.15:0
      foot.lerp(hipJoint.clone().add(new V(.06,-.44+.33*press+lift,-.26-.56*press)),weight)
      pole.lerp(new V(.16,1,-.48),weight)
    }else if(body.gesture?.jumpKick){
      // Blend the trailing leg back to its plant as the jump settles.
      foot.lerp(hipJoint.clone().add(new V(-.08,-.46,.27)),body.gesture.weight*jump)
    }
    if(body.rollTuck){
      foot.lerp(hipJoint.clone().add(new V(.05*s,-.305,-.142+.05*s)),body.rollTuck)
      pole.lerp(new V(.29*s,.24,-1),body.rollTuck)
    }
    this.solve(hipJoint,foot,pole,trailing*(1-extend)**2*(1-(kick?.weight??0)))
    const boot=slope+lerp(toe,-1.33,extend)+(kick?kick.weight*(.25+.9*kick.press):0)-.38*jump-lerp(.31,.06,brace)*chute-1.14*swimming
    this.tip.rotation.set(lerp(boot,-1.22+.62*tuck,falling),
      -.13*s*(1-.62*neutralStance)-.36*side*walk,.11*s*prone)
    if(falling)this.tip.quaternion.premultiply(body.fallFrame)
  }
}

type ArmGoal={point:T.Vector3;rotation:T.Quaternion;brace?:number;anchor?:T.Vector3}

class Arm extends Chain {
  private palm?:GlideHand
  private bank=new T.Quaternion()
  constructor(private lib:Limbs,private side:number) {
    super(lib.get('sleeve',suit.sleeve),lib.get('arm',suit.forearm),lib.get('glove',suit.glove),.304,.351)
    this.upper.scale.x=side
    this.tip.scale.x=-side
  }
  pose(p:Player,body:BodyMotion,chest:T.Object3D,grip:ArmGoal,loaded:boolean,carry=false,swap=0,cast=0) {
    const {walk,phase,sprint,swimming,falling,prone,mantle,chute,armed,healing}=body
    const s=this.side,cycle=phase*PI*2+(s===1?0:PI)
    const free=!loaded&&!carry&&(p.slot===0||p.slot===5&&s<0)&&p.motion==='ground'&&!p.down&&!p.car&&!p.wallPose
    const tuckedArm=s<0&&!free?max(0,-body.lean):0
    const shoulder=grip.anchor??transformPoint(chest,(.219-.075*tuckedArm)*s,.485,0)
    const {run,crouch,front,side}=body
    const swing=s*armBeat(phase*2*PI,run,sprint)*walk*body.upperStride
    const arc=swing*(front+.32*side*side)*(1-.28*crouch)
    // Shorten the pendulum at speed. The forward half curls up farther
    // than the return half; a sidestep keeps both wrists outside the hips.
    const reach=new V(
      s*(.079+.027*run-.023*arc)+.046*side*swing,
      -.59+.109*run+.071*sprint+.045*crouch+.081*arc*arc+(.028+.088*run)*arc,
      -.075-.073*run-(.214+.102*run+.045*sprint)*arc)
    // Swing around the shoulder, not around world down. A bank otherwise
    // pulls the inside wrist across the belt and fans the outside arm out.
    // A faster stride folds the leading arm up and inward, keeping the
    // trailing arm relaxed instead of lifting both elbows to the side.
    const follow=free?(1-prone)*(1-body.slide):0
    // Follow just the roll, so leaning through neutral never adds or
    // removes the full crouch pitch in the space of a few frames.
    const bank=follow*chest.rotation.z
    if(bank)this.bank.setFromAxisAngle(bankAxis,bank)
    if(follow){
      reach.lerp(new V(
        s*(.056-.021*run-(.018+.077*run)*arc)+.027*side*swing,
        -.601+.148*run+.084*sprint+.055*crouch+.047*arc*arc+(.03+.155*run)*arc,
        -.068-.117*run-(.196+.096*run+.033*sprint)*arc),follow)
      if(bank)reach.applyQuaternion(this.bank)
    }
    reach.add(shoulder)
    // At rest leave a small elbow bend instead of a permanent running
    // crook. Fade to the regular stride before the first foot plants.
    if(p.slot===0&&!loaded&&!p.down&&!p.car&&p.motion==='ground'&&!p.task&&!body.gesture){
      const rest=1-smoothstep(max(walk,crouch,prone,abs(body.lean),body.launched,mantle),0,.42)
      reach.x+=s*.004*rest
      reach.y-=.035*rest
      reach.z-=.009*rest
    }
    if(carry){
      reach.y+=.057
      reach.z-=.078
      if(swap)reach.lerp(transformPoint(chest,.327,.064,.103),swap)
    }
    reach.lerp(grip.point,loaded?max(armed,healing):healing)
    if(p.down||!loaded)reach.lerp(new V(.29*s,.084,-.54+.21*sin(cycle)*walk),prone)
    if(s<0&&body.pickup){
      const goal=shoulder.clone().add(new V(.065,-.542,-.396-.15*prone))
      goal.y=max(.107,goal.y)
      reach.lerp(goal,body.pickup)
    }
    if(p.mantle) {
      const m=p.mantle
      const travel=(m.to.x-p.x)*sin(p.yaw)-(m.to.z-p.z)*cos(p.yaw)
      reach.lerp(new V(.267*s,m.top-p.y+.063,-travel+.78),mantle)
    }
    // Recover out to the sides as the harness lifts. Blend the opening
    // from the last airborne target, not a second blend via the idle pose.
    const harness=min(1,chute/max(1e-6,1-falling))
    reach.lerp(new V(.332*s,1.857,-.179),harness)
    const recover=smoothstep(chute,0,.67)
    const tuck=body.fallArmTuck*(1-recover)
    if(falling){
      // Sweep both hands in an arc: a straight blend from outspread to
      // tucked would pull the wrists through the ribs halfway through.
      const glide=(1-recover)*(1-tuck)
      const sweep=.45-1.91*tuck+.43*recover+.025*body.wind+(.125-.013*body.wind)*glide
      const span=.55+.064*tuck-.042*glide
      reach.lerp(new V(s*span*cos(sweep),span*sin(sweep),.042+.036*tuck)
        .applyQuaternion(chest.quaternion).add(shoulder),falling)
    }
    if(swimming){
      const {reach:extension,out,recovery}=breastStroke(phase*PI*2)
      const stroke=new V(s*(.098+.49*out+.085*(1-extension)),1.26+.055*out-.13*recovery,-.39-.475*extension)
      stroke.lerp(new V(.316*s,1.28+.4*sin(cycle),-.32+.56*cos(cycle)),body.crawl)
      reach.lerp(stroke,swimming*(1-armed))
    }
    reach.lerp(new V(.66*s-.14*body.side,1.38+.19*s,.31*body.front),body.launched)
    if(s<0&&p.flash>0&&!p.down)reach.lerp(transformPoint(chest,-.023,.745,-.23),min(1,p.flash*2))
    const pole=new V(s*(.41+.31*sprint-.38*tuckedArm),-1,.24)
    // Swing the bend plane with the jacket. A world-down pole folds one
    // elbow through the ribs on Q and flares the other one out on E.
    if(grip.brace)pole.lerp(new V(s<0?-1.34:.31,-1,s<0?-.36:.14).applyQuaternion(chest.quaternion),grip.brace)
    if(!loaded){
      const bend=new V(s*lerp(.3+.18*sprint,.185+.055*sprint,follow),-.42,1)
      if(bank)bend.applyQuaternion(this.bank)
      pole.lerp(bend,1-healing)
    }
    pole.lerp(new V(s*.6,-1,.16),prone)
    pole.lerp(new V(s,-.02,.43),swimming+harness)
    if(falling)pole.lerp(new V(s*(.43+.57*tuck),tuck-1,.26+.58*sin(PI*tuck))
      .applyQuaternion(chest.quaternion),falling)
    const gesture=body.gesture
    if(gesture){
      const {x,y,z,weight,press}=gesture
      const target=s===gesture.hand?new V(s*(x-.21),y,z):new V(s*.045,-.13-.1*press,-.27+.12*press)
      reach.lerp(target.add(shoulder),weight)
      pole.lerp(new V(s*.5,-1,.25),weight)
    }
    if(p.slot===5&&s>0&&loaded&&p.motion==='ground'&&!p.down&&!p.wallPose&&!p.car&&
      (!p.task||p.task.kind==='cook'||p.task.kind==='throw')){
      pole.lerp(new V(.27,-1,.15).applyQuaternion(chest.quaternion),1-prone)
    }
    if(cast){
      reach.lerp(grip.point,cast)
      // Keep the raised elbow tucked to the jacket. For a very short
      // forward reach (looking down or at cover), bank out of that plane
      // before the bend pole can line up with the wrist and flip sides.
      if(p.slot===5){
        const bend=new V(.49,-1,.025).applyQuaternion(chest.quaternion)
        bend.lerp(new V(1,-.16,.18),1-smoothstep(shoulder.z-reach.z,.1,.31))
        if(prone)bend.lerp(new V(1,-.35,.04),prone)
        pole.lerp(bend,cast)
      }
    }
    if(body.rollTuck){
      reach.lerp(body.rollGrip(s),body.rollTuck)
      pole.lerp(new V(.5*s,.3,-1),body.rollTuck)
    }
    this.solve(shoulder,reach,pole)
    this.upper.scale.y=this.lower.scale.y=1
    // In an extreme stance or during a correction the animated shoulder can
    // lag the simulation. Keep both sleeve segments joined at the wrist.
    if(cast&&this.tip.position.distanceToSquared(reach)>1e-10){
      const scale=shoulder.distanceTo(reach)/shoulder.distanceTo(this.tip.position)
      this.upper.scale.y=this.lower.scale.y=scale
      this.lower.position.sub(shoulder).multiplyScalar(scale).add(shoulder)
      this.tip.position.copy(reach)
    }
    this.tip.rotation.set((carry?-.83:-1.13)+.31*arc-.49*swap,s*(.25+.08*arc),s*(.11-.19*arc))
    if(bank)this.tip.quaternion.premultiply(this.bank)
    this.tip.quaternion.slerp(grip.rotation,clamp((loaded?armed:0)+healing,0,1))
    if(gesture){
      const rotation=s===gesture.hand
        ?new T.Euler(gesture.tilt,s*.28,s*gesture.roll)
        :new T.Euler(-.8,s*.35,-s*.22)
      this.tip.quaternion.slerp(new T.Quaternion().setFromEuler(rotation),gesture.weight)
    }
    if(cast)this.tip.quaternion.slerp(grip.rotation,cast)
    if(s<0&&body.pickup)this.tip.quaternion.slerp(palmDown,body.pickup)
    // Keep the solved wrist and riser anchor intact. Close the hand before
    // the lines become visible; other activities still use the normal grip.
    const open=p.motion==='fall'?1:p.motion==='chute'?1-smoothstep(p.deploy??1,0,.14):0
    this.tip.visible=!open
    if(open){
      if(!this.palm){
        this.palm=new GlideHand(this.lib.get('glideGlove',glideGlove),s)
        this.tip.parent!.add(this.palm.mesh)
      }
      this.palm.pose(this.lower,this.tip,chest,tuck,open)
    }else if(this.palm)this.palm.mesh.visible=false
  }
}

export function transformPoint(root:T.Object3D,x:number,y:number,z:number) {
  return new V(x,y,z).applyQuaternion(root.quaternion).add(root.position)
}
export function actionTime(p:Player) {
  const task=p.task
  return task?clamp(1-task.time/task.duration,0,1):0
}
export function envelope(t:number,fade=.2) {
  return smoothstep(t,0,fade)*(1-smoothstep(t,1-fade,1))
}

// Sample the authoritative pickup once on the simulation clock. A repeated
// snapshot or a camera switch must never start the reach over again.
export function pickupPose(p:Player,time:number){
  if(p.pickupAt===undefined)return 0
  const age=time-p.pickupAt
  if(!(age>0&&age<.32)||!p.alive||p.down||p.motion!=='ground'||p.aim!=='hip'||
    p.trigger||p.cooldown>0||p.scopeHold||p.flash>0||p.wallPose||
    (p.task&&p.task.kind!=='switch'))return 0
  // A collected item can start its own equip transition on the same tick.
  return envelope(age/.32,.45)
}

export function cyclePose(p:Player){
  const w=p.slots[p.slot]
  if(!w||p.scopeHold||p.cooldown<=0||p.task||!needsCycle(w.id))return 0
  const t=1-p.cooldown/guns[w.id].interval
  return envelope(clamp((t-.08)/.8,0,1),.32)
}

export class BodyMotion {
  gesture:MeleePose
  walk=0
  side=0
  front=1
  contact=.52
  swing=0
  upperStride=1
  run=0
  launched=0
  phase=0
  pace=1.65
  crouch=0
  slide=0
  prone=0
  jump=0
  swimming=0
  crawl=0
  falling=0
  dive=0
  fallArmTuck=0
  readonly fallFrame=new T.Quaternion()
  private slip=0
  wind=0
  mantle=0
  sprint=0
  chute=0
  armed=0
  healing=0
  pickup=0
  lean=0
  shoulder=0
  landing=0
  rollTuck=0
  approach=0
  private previousTime=-99
  private sampledStance=false
  private wasInAir=false
  private previousSpeed=0
  private legs:Leg[]
  private arms:Arm[]
  private hip=new V()
  private neck:T.Mesh
  private neckAxis=new V()

  constructor(lib:Limbs,root:T.Group,private mode:MapId,upper=root) {
    this.neck=lib.get('neck',suit.neck)
    this.neck.position.set(0,.535,0)
    this.legs=[new Leg(lib,-1),new Leg(lib,1)]
    this.arms=[new Arm(lib,-1),new Arm(lib,1)]
    for(const limb of this.legs)root.add(limb.upper,limb.lower,limb.tip)
    for(const limb of this.arms)upper.add(limb.upper,limb.lower,limb.tip)
  }
  rollGrip(side:number){
    return this.hip.clone().add(new V(.19*side,.02,-.55))
  }
  // Rotate the solved third-person rig around the tucked body, not the feet.
  // The lowest joint (including the helmet) follows the surface under the
  // avatar. Use local space: no traversal of meshes or scene-wide raycasts.
  rollOnLanding(p:Player,root:T.Group,chest:T.Mesh,head:T.Mesh){
    if(!this.rollTuck)return
    const t=actionTime(p)
    root.rotateX(-2*PI*smoothstep(t,.12,.88))
    const axis=up.clone().applyQuaternion(root.quaternion.clone().invert())
    const helmet=head.position.clone().applyQuaternion(chest.quaternion).add(chest.position)
    let bottom=min(this.hip.dot(axis)-.16,helmet.dot(axis)-.164,
      transformPoint(chest,0,.36,.04).dot(axis)-.205)
    for(const pair of [this.arms,this.legs])for(const limb of pair){
      bottom=min(bottom,limb.upper.position.dot(axis)-.105,limb.lower.position.dot(axis)-.1,
        limb.tip.position.dot(axis)-.113)
    }
    // The tread projects in front of the ankle when the soles turn over.
    for(const leg of this.legs)bottom=min(bottom,transformPoint(leg.tip,0,-.051,-.15).dot(axis)-.056)
    const centre=new V(0,this.hip.y+.04,-.2).applyQuaternion(root.quaternion)
    root.position.addScaledVector(centre,-this.rollTuck)
    root.position.y=p.y-bottom*smoothstep(this.rollTuck,0,.18)
  }
  // The canopy reads the solved wrists in pilot space, including the opening blend.
  get risers(){return [this.arms[0].tip.position,this.arms[1].tip.position] as const}
  update(p:Player,elapsed:number,time:number,chest:T.Mesh,head:T.Mesh,loaded:boolean,state?:State,legsOnly=false,throwWeight=0) {
    const {motion,task}=p
    this.gesture=meleePose(p)
    const speed=hypot(p.vx,p.vz)
    const gap=abs(time-this.previousTime)
    const skip=gap>.42
    const dt=time===this.previousTime?0:elapsed
    this.previousTime=time
    const blend=(value:number,target:boolean|number,rate=13)=>skip?Number(target):damp(value,Number(target),rate,dt)
    const prone=p.stance==='prone'||p.down
    const onFoot=motion==='ground'||motion==='air'
    const use=task?.kind==='revive'||task?.kind==='heal'||task?.kind==='boost'
    if(this.wasInAir&&motion==='ground')this.landing=clamp(-this.previousSpeed*.085,.24,1)
    this.wasInAir=motion==='air'||motion==='chute'
    this.previousSpeed=p.vy
    const brace=task?.kind==='land'?(.28+.68*smoothstep(task.duration,.24,.77))*
      (1-smoothstep(actionTime(p),.3,1)):0
    this.landing=blend(this.landing,brace,brace>this.landing?16:7)
    // The server's recovery clock distinguishes gentle flares from hard
    // parachute arrivals. No new timers, movement impulses or camera spin.
    this.rollTuck=!legsOnly&&motion==='ground'&&p.alive&&!prone&&!p.launched&&
      task?.kind==='land'&&task.target==='chute'&&task.duration>=.56?envelope(actionTime(p),.25):0
    // Sample below the feet, not sea level or an overhead deck. Damping
    // keeps the pose continuous as we cross a roof edge or cut the lines.
    const clearance=motion==='chute'&&state?p.y-landingHeight(state,p.x,p.z,p.y):Infinity
    this.approach=blend(this.approach,1-smoothstep(clearance,1.4,5.5),16)
    this.launched=blend(this.launched,motion==='air'&&!!p.launched,19)
    const stepping=motion==='ground'
    this.walk=blend(this.walk,stepping?min(1,speed*.87):0,17)
    this.run=blend(this.run,stepping?smoothstep(speed,1.6,3.6):0)
    this.sprint=blend(this.sprint,stepping?smoothstep(speed,3.8,6.3):0)
    // Keep the last heading as the actor settles, smoothing sharp reversals.
    if(speed>.18){
      const c=cos(p.yaw),sn=sin(p.yaw)
      this.side=blend(this.side,(p.vx*c+p.vz*sn)/speed,21)
      this.front=blend(this.front,(p.vx*sn-p.vz*c)/speed,21)
    }
    this.pickup=pickupPose(p,time)
    // Local and remote frames already contain eased weights. Sample them
    // directly, including the first settled frame after a transition ends.
    const priorCrouch=this.crouch
    const sample=!!(p.stanceTransition||p.stanceVisual)
    if(stepping&&!p.down&&task?.kind!=='revive'&&(sample||this.sampledStance||gap>.18)){
      const pose=state?clearanceStance(state,p):stanceBlend(p)
      this.crouch=pose.crouch
      this.prone=pose.prone
    }else{
      this.crouch=blend(this.crouch,!prone&&(p.stance==='crouch'||task?.kind==='revive')&&onFoot)
      this.prone=blend(this.prone,prone&&onFoot,10)
    }
    this.sampledStance=sample
    // A low, asymmetric push off the right knee, then settle back into the
    // ongoing stride. Do not double a full crouch or force a first-person leg.
    const dip=legsOnly?0:.91*slideDrive(p)
    this.slide=stepping&&!p.down&&p.stance!=='prone'&&!legsOnly?
      blend(this.slide,dip,dip?11:10):0
    if(this.slide<.001)this.slide=0
    // Continue from a partially bent knee on a slower pair. Starting a
    // second blend at zero here would briefly raise the hips between taps.
    if(this.slide)this.crouch=max(this.crouch,this.slide,blend(priorCrouch,dip,dip?11:10))
    this.lean=p.lean*(1-this.prone)
    const lean=leanPose(this.lean)
    this.jump=blend(this.jump,motion==='air',9)
    this.swimming=blend(this.swimming,motion==='swim')
    this.crawl=blend(this.crawl,motion==='swim'&&p.sprint,10)
    const open=motion==='chute'?smoothstep(p.deploy??1,0,.72):0
    this.falling=blend(this.falling,motion==='fall'?1:motion==='chute'?1-open:0)
    // Separate orientation from its blend weight so opening the canopy
    // does not apply the dive twice or carry a head-down tilt into the glide.
    if(this.falling<1e-5&&motion!=='fall'&&(motion!=='chute'||open===1))this.falling=0
    // The hands close immediately. As inherited glide speed falls away,
    // the torso and legs follow the dive, even when looking at the horizon.
    const vertical=motion==='fall'&&p.sprint?smoothstep(-p.vy,8,30)*(1-smoothstep(speed,1,14)):0
    const input=this.falling?lerp(diveAngle(p.pitch,p.sprint),1,vertical):0
    const fold=input<=0?input:lerp(input,smoothstep(input,.4,1),.82)
    this.dive=this.falling?blend(this.dive,fold,9):0
    const armTarget=motion==='fall'?(p.sprint?lerp(.86,1,max(0,fold)):lerp(.68,1,smoothstep(input,.72,.99))*max(0,fold)):0
    this.fallArmTuck=this.falling?blend(this.fallArmTuck,armTarget,
      motion==='chute'?5:armTarget>this.fallArmTuck?16:8):0
    // Body-local drift is available for remote pilots too. Fade at very
    // low speed, where a residual sideways velocity has no useful heading.
    const drift=motion==='fall'?this.side*smoothstep(speed,.18,1):0
    this.slip=this.falling?blend(this.slip,drift,10):0
    this.wind=this.falling?sin(time*2.35)*(1-.67*max(0,this.dive)):0
    this.mantle=blend(this.mantle,motion==='vault'?envelope(actionTime(p),.14):0,22)
    this.chute=blend(this.chute,open)
    this.armed=blend(this.armed,(onFoot||surfaceSidearm(p))&&loaded&&!p.down&&!use,19)
    this.healing=blend(this.healing,use?envelope(actionTime(p)):0,21)
    this.shoulder=blend(this.shoulder,p.aim!=='hip',16)
    this.pace=strideLength(speed,this.side,this.crouch)
    this.contact=min(.56,(.68-.37*abs(this.side))/this.pace)
    const cadence=motion==='swim'?swimCadence(p):stepping?speed/this.pace:0
    this.phase=(this.phase+dt*cadence)%1
    const gait=2*PI*this.phase
    // Keep the hip and foot cycle, but quiet the shoulder line and free
    // hand while the throwing wrist is anchored. Ease out on release.
    this.upperStride=1-.82*throwWeight
    this.swing=cos(gait+.24)*this.walk*this.upperStride
    const sway=sin(gait-.4)*this.walk
    const strafe=this.walk*this.side*this.upperStride
    // Keep the leg kick while the upper body rises to tread water.
    const lowBody=min(1,this.swimming*(1-.8*this.armed)+this.prone)
    const proneBody=min(1,this.falling+lowBody)
    const bounce=cos(gait*2-.49)*this.walk*(.02+.023*this.run+.016*this.sprint)*(1-.39*this.crouch)
    let height=.928-.174*this.landing+.009*sin(time*2.1)-bounce-.038*this.sprint-.069*this.walk*(1-this.crouch)
    height=lerp(height,.173,this.prone)-.429*min(this.crouch,1-this.prone)
    height=lerp(height,1.096+.036*sin(gait*2),this.swimming)
    height=lerp(height,.92,this.falling)
    height=lerp(height,.566,this.mantle)
    const tuck=max(0,-this.lean)
    // Keep the belt between the planted boots. Moving the whole pelvis to
    // one side makes a lean read as a sidestep, especially when crouching.
    const hinge=stepping&&!legsOnly&&!p.down&&this.lean?(1-this.prone)*(1-this.landing):0
    const hipShift=lean.hip*(1-.8*hinge)
    this.hip.set(-.032*sway*(1-.75*tuck)+hipShift-.044*this.slide,height,.083*this.crouch+.18*proneBody)
    chest.position.copy(this.hip)
    // The lead shoulder follows the replicated hand through takeoff and
    // recovery, without rotating the camera or either foot.
    const turn=this.gesture?.jumpPunch?this.gesture.hand*this.gesture.weight*(.43*this.gesture.press-.14):0
    const twist=.13*this.armed-.05*this.shoulder-.18*strafe-.44*this.slide+turn
      +this.swing*this.front*(.09+.079*this.run+.12*this.sprint)*(1-.73*this.shoulder)
    const travelTilt=this.front*(.104*this.run+.187*this.sprint)*this.upperStride
    const tilt=-.082-travelTilt-.23*this.landing-.42*this.mantle-.13*this.healing
      +.14*clamp(p.pitch,-1,1)+.55*this.launched*this.front
    const normal=lerp(tilt,-1.207+.022*cos(gait),lowBody)-.34*min(this.crouch,1-proneBody)
    const freefall=-1.337-.38*min(0,this.dive)-1.38*max(0,this.dive)+.012*this.wind
    const pitch=lerp(normal,freefall,this.falling)-.35*(p.wing?.trim??0)*this.chute
    // Turn the jacket, shoulders, and pack along the hip-to-eye line in
    // the actor's frontal plane. The eye and window clearance stay shared.
    const eyeY=1.66-.56*this.crouch-1.17*this.prone-lean.lower
    const bend=hinge?lerp(lean.roll,Math.atan2(hipShift-lean.head,max(.2,eyeY-height)),hinge):lean.roll
    const roll=bend+.045*sway*(1-.75*tuck)-.065*strafe*(1-abs(this.lean))+.58*this.launched*this.side
      +.145*this.crawl*sin(gait)-.38*this.slide
    // Bank about the spine, then steer about the pilot's vertical axis.
    // Only the mesh turns: neither the camera nor flight heading is changed.
    const bank=this.slip*this.falling
    chest.rotation.set(pitch,twist+.54*bank,roll,'ZXY')
    // Compensate part of the belt's bob and sway at the shoulder only.
    const steady=(1-this.upperStride)*(1-proneBody)
    chest.position.y+=(bounce+.035*this.walk*(1-this.crouch))*steady
    chest.position.x+=.032*sway*(1-.75*tuck)*steady
    if(bank)chest.rotateOnWorldAxis(up,-.94*bank)
    if(this.falling)this.fallFrame.identity().slerp(chest.quaternion,this.falling)
    head.position.set(0,.731,-.034)
    if(this.lean){
      // Carry the collar with the head through the low part of a stride.
      // Keep the legs on their normal gait and the eyes on the shared pose.
      const local=transformPoint(chest,0,.731,-.034)
      local.x=lerp(local.x,lean.head,smoothstep(abs(this.lean),0,.45))
      local.y=lerp(local.y,eyeY,abs(this.lean))
      // Even at rest both banks must carry the collar to the head.
      // Keep the existing head target and planted hips, moving only the
      // upper jacket along the gap that the visible neck would otherwise fill.
      const lift=hinge?max(tuck,this.lean*(1-smoothstep(this.walk,.06,.5))):tuck
      if(lift){
        const collar=transformPoint(chest,0,.535,0)
        const span=collar.distanceTo(local)
        if(span>.217)chest.position.addScaledVector(local.clone().sub(collar),lift*(1-.217/span))
      }
      head.position.copy(local.sub(chest.position).applyQuaternion(chest.quaternion.clone().invert()))
    }
    if(state&&stepping)fitHead(state,p,chest,head,lean.head)
    const look=.066+p.pitch*.81+.16*this.crouch+.69*travelTilt+.94*lowBody-.21*this.healing
    head.rotation.set(lerp(look,.79-.32*this.dive,this.falling),-twist,-roll*.48)
    if(this.rollTuck){
      chest.quaternion.slerp(new T.Quaternion().setFromEuler(new T.Euler(-1.32,.15,.12)),this.rollTuck)
      head.rotation.x=lerp(head.rotation.x,-.64,this.rollTuck)
    }
    if(!this.neck.parent)chest.add(this.neck)
    const axis=this.neckAxis.set(0,-.052,.014).applyQuaternion(head.quaternion).add(head.position).sub(this.neck.position)
    // Walking lowers and rocks the torso, while a held lean keeps the
    // head at the shared eye height. Let the upper body take up that
    // extra reach instead of stretching the neck mesh on every step.
    const neckLength=axis.length()
    const support=stepping&&!legsOnly&&!p.down?
      smoothstep(this.walk,.06,.5)*smoothstep(abs(this.lean),.15,.85):0
    if(support&&neckLength>.186){
      const lift=axis.clone().multiplyScalar(support*min(.112,neckLength-.186)/neckLength)
      chest.position.add(lift.clone().applyQuaternion(chest.quaternion))
      head.position.sub(lift) // Keep the already clearance-checked head at the same point.
      axis.sub(lift)
    }
    this.neck.scale.y=axis.length()
    this.neck.quaternion.setFromUnitVectors(up,axis.normalize())
    for(const leg of this.legs){
      leg.pose(p,this.mode,this.hip,chest,this,state,legsOnly)
      const mirrored=Math.sign(leg.upper.scale.x)
      leg.upper.scale.set(mirrored*(legsOnly?1.20:1),1,legsOnly?1.17:1)
      leg.lower.scale.set(legsOnly?1.20:1,1,legsOnly?1.13:1)
      leg.upper.visible=leg.lower.visible=leg.tip.visible=!legsOnly||this.prone<.58
      leg.upper.castShadow=leg.lower.castShadow=leg.tip.castShadow=!legsOnly
      if(legsOnly&&leg.tip.visible){
        // Keep the planted shoes in world space. Pull the knee back a little
        // and continue the trouser leg below the frame instead of exposing a
        // cut hip where the hidden torso would normally connect.
        leg.upper.position.z+=.59
        leg.lower.position.z+=.21
        const axis=this.neckAxis.subVectors(leg.lower.position,leg.upper.position)
        leg.upper.scale.y=axis.length()/.437
        leg.upper.quaternion.setFromUnitVectors(down,axis.normalize())
        axis.subVectors(leg.tip.position,leg.lower.position)
        leg.lower.scale.y=axis.length()/.421
        leg.lower.quaternion.setFromUnitVectors(down,axis.normalize())
      }
    }
  }
  reach(p:Player,chest:T.Mesh,tool:T.Group,aid:T.Group,loaded:boolean,reload:number,slot=p.slot,swap=0,cast=0) {
    const right=transformPoint(tool,.017,-.084,.014)
    const cycle=cyclePose(p)
    if(cycle)right.lerp(transformPoint(tool,.084,.018,.074+.07*cycle),cycle)
    const left=transformPoint(tool,-.036-.033*reload,-.059-.146*reload,-.199+.143*reload)
    // Both sleeves are rooted in the same chest frame as the visible jacket.
    // Keep a little slack at the supporting elbow by translating the entire
    // visual prop, never stretching a bone or letting a palm miss its anchor.
    const paired=loaded&&(slot===1||slot===2)&&!cast&&!p.wallPose&&!p.down&&p.motion==='ground'&&!p.sprint
    // The centre of a Q/E reversal is still a two-handed pose. Dropping
    // this support there locks the elbow and briefly detaches the glove.
    const brace=paired?(1-this.prone)*(1-this.slide)*this.armed*(1-this.sprint)*(1-this.healing)*
      (1-swap)*(1-reload)*(1-this.pickup)*(1-min(1,p.flash*2)):0
    const anchor=brace?transformPoint(chest,lerp(-.219+.075*max(0,-this.lean),-.208,brace),.485,-.022*brace):undefined
    if(anchor){
      const span=anchor.distanceTo(left)
      if(span>.585){
        const shift=anchor.clone().sub(left).multiplyScalar((span-.585)*brace/span)
        tool.position.add(shift)
        left.add(shift)
        right.add(shift)
      }
    }
    const carry=slot===4&&loaded&&!p.wallPose
    const rot=tool.quaternion.clone()
    if(this.healing>.01){
      right.lerp(transformPoint(aid,.069,0,0),this.healing)
      left.lerp(transformPoint(aid,-.081,0,0),this.healing)
      rot.slerp(aid.quaternion,this.healing)
    }
    this.arms[0].pose(p,this,chest,{point:left,rotation:rot,brace,anchor},loaded&&(slot<3||reload>.01))
    this.arms[1].pose(p,this,chest,{point:cast?tool.position:right,rotation:cast?tool.quaternion:rot,brace},
      loaded&&!carry&&!cast,carry,carry?swap:0,cast)
    if(carry){
      // Keep the item attached to the actual solved palm, even at full extension.
      const palm=this.arms[1].tip
      tool.position.copy(palm.position)
      tool.quaternion.copy(palm.quaternion)
    }
  }
}
