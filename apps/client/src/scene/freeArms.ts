import * as T from 'three'
import type {MeleePose} from './meleePose.js'

const {damp,lerp,smoothstep}=T.MathUtils
const {sin,cos,PI,min}=Math

// Foreground only. Reuse the stride phase and replicated hand/clock; neither
// the camera nor the world-space pose is driven by these presentation curves.
export class FreeArms {
  private moving=0
  private drive=0
  private guard=0
  private drift=0
  private shift=0

  update(speed:number,side:number,punch:boolean,reset:boolean,dt:number){
    const walk=smoothstep(speed,0,1.2),run=smoothstep(speed,1.45,5.9)
    const follow=(v:number,to:number,rate:number)=>reset?to:damp(v,to,rate,dt)
    this.moving=follow(this.moving,walk,walk>this.moving?10:8.5)
    this.drive=follow(this.drive,run,8)
    this.drift=follow(this.drift,walk*side,10)
    this.shift=follow(this.shift,walk,4.8)
    // Keep the hands up between successive clips. A cancelled action, new
    // perspective or subject must never inherit a guard from the last one.
    this.guard=reset?0:damp(this.guard,+punch,punch?14:6,dt)
  }

  pose(target:T.Vector3,rotation:T.Quaternion,elbow:T.Vector3,side:number,aspect:number,
    phase:number,gesture:MeleePose,t:number){
    const width=min(1,.78*aspect)
    const power=this.drive,guard=smoothstep(this.guard,.1,.76)
    const stride=this.moving*(1-guard*.85)
    const rise=smoothstep(this.moving,.02,.82)
    const arc=side*stride*cos(phase+.025+.37*power)
    const trail=side*stride*sin(phase+.025+.37*power)
    const bounce=cos(2*phase-.49)*stride
    const inertia=this.moving-this.shift
    // The upstroke trails the forward swing. A small common lateral weight
    // shift and a two-beat vertical motion keep the wrists off straight rails.
    const x=.228-(.031+.012*power)*arc+.012*trail
    const y=lerp(-.417,-.199,rise)+(.034+.014*power)*arc-.017*trail+.007*bounce-.028*inertia
    const z=-.509-(.05+.018*power)*arc-.009*trail-.027*inertia
    const shift=.009*sin(phase-.4)*stride-.013*this.drift
    target.set((side*lerp(x,.196,guard)+shift)*width,lerp(y,-.188,guard),lerp(z,-.449,guard))
    rotation.setFromEuler(new T.Euler(-.48+.18*arc-.09*trail,side*(.43+.08*trail),side*(-.18+.095*arc)))
    elbow.set((side*(.346-.019*arc)+shift)*width,-.37+.028*arc-.01*bounce,-.115-.035*arc)
    if(gesture?.id!=='punch')return rise>.004||guard>.002

    const {press,weight,hand,jumpPunch}=gesture
    const lead=side===hand
    const load=sin(PI*smoothstep(t,0,.24))
    const fold=sin(PI*smoothstep(t,.4,.92))
    // Distinct launch and recovery arcs, with a smaller counter-motion on
    // the resting side. The elbow follows so the sleeve does not telescope.
    const lift=jumpPunch?.12*load-.10*press:0
    const goal=lead
      ?new T.Vector3(side*(.193-.147*press+.026*load-.023*fold)*width,
        -.178+.093*press-.025*load+.016*fold+lift,-.45-.302*press+.034*load+.036*fold)
      :new T.Vector3(side*(.198+.022*press-.009*load)*width,-.18-.038*press+.013*load,-.465+.026*press)
    const turn=lead
      ?new T.Euler(-.55+.28*press-.13*fold+lift*2,side*(.38-.1*press+.06*load),side*(-.13+.31*press))
      :new T.Euler(-.56-.08*press,side*.36,-side*.17)
    target.lerp(goal,weight)
    rotation.slerp(new T.Quaternion().setFromEuler(turn),weight)
    elbow.lerp(new T.Vector3(side*(lead?.31-.075*press:.34)*width,
      lead?-.353+.042*press+.45*lift:-.37,lead?-.127-.212*press:-.112),weight)
    return true
  }
}
