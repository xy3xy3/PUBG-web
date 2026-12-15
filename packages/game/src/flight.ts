import type {BrMap,Point,Vec,State,Player,Input} from './types.js'
import {ground} from './world.js'
import {islandScale} from './islandScale.js'
import {floor} from './collision.js'
import {clamp} from './events.js'

export type Flight={start:Point;end:Point;yaw:number;duration:number}

export function landingHeight(s:State,x:number,z:number,below=Infinity) {
  return Math.max(0,floor(s,x,z,below))
}

export const EMERGENCY_CHUTE_HEIGHT=9
// Unlike the transport jump, an ordinary fall never opens automatically.
// Once the player has cleared a drop, a ridge or a late press must not
// take the prompt away. Landing, cutting or a new life ends this grace.
export function canDeployEmergency(s:State,p:Player){
  return p.motion==='air'&&p.alive&&!p.down&&!p.launched&&!p.car&&!p.chuteReleased&&
    (p.emergencyChute||p.y-landingHeight(s,p.x,p.z,p.y)>=EMERGENCY_CHUTE_HEIGHT)
}

// Detach only after inflation and near the first surface *beneath* the
// pilot. The deployment look-ahead can see overhead roofs and is unsuitable
// for deciding whether it's safe to offer this interaction.
export function canCutChute(s:State,p:Player){
  if(p.motion!=='chute'||(p.deploy??1)<1)return false
  const clearance=p.y-landingHeight(s,p.x,p.z,p.y)
  return clearance>0&&clearance<=5.5
}

// The nose follows pitch, not the independent free-look camera. Positive
// values tuck the limbs for a steep dive; pulling up spreads them for glide.
export function diveAngle(pitch:number,pressed=false){
  const angle=-Math.sin(clamp(pitch,-1.5,1.5)*Math.PI/3)*(pitch>0?.68:1)
  return pressed?.28+.72*angle:angle
}

function flyCanopy(p:Player,i:Input,altitude:number,dt:number){
  const starting=p.deploy===0
  const u=p.deploy=Math.min(1,(p.deploy??1)+dt/.8)
  const open=u*u*(3-2*u)
  const flare=clamp(1-altitude/(p.sprint?6:3.5),0,1)
  const wing=p.wing??={turn:0,bank:0,swing:0,rate:0,trim:0}
  // Capture the initial room for a high opening rather than continuously
  // changing branches as the pilot descends through that same altitude.
  if(starting&&p.vy< -20&&altitude>=Math.max(115,-p.vy*1.85+12))wing.load=0
  const axis=clamp(i.moveX,-1,1)
  const steer=axis*open*(1-.67*flare)
  const pitch=diveAngle(p.pitch,p.sprint)
  const trim=clamp(.43*i.moveZ+.32*pitch+(p.sprint?.25:i.walk?-.78:0),-1,1)
  // Reserve part of the travel for pitch even with the forward key held.
  // The flare pulls the wing back and levels it just before touchdown.
  wing.trim+=((1-flare)*trim-.64*flare-wing.trim)*(1-Math.exp(-dt*4.6))
  wing.bank+=(steer-wing.bank)*(1-Math.exp(-dt*5.7))
  // Damped pendulum: the harness trails the wing and passes through
  // centre once on release. Carry that momentum into the actual trajectory.
  wing.rate+=(31*(wing.bank-wing.swing)-4.25*wing.rate)*dt
  wing.swing+=wing.rate*dt
  // Heading responds before the fabric fully inflates. Keep most of the
  // steering through the flare without changing bank, sink or lift. A small
  // bank contribution softens release without fighting the next turn.
  const heading=axis*(1-(1-u)**4)*(1-.21*flare)
  const rudder=.92*heading+.08*wing.bank
  wing.turn+=rudder*(i.walk?72:120)*(Math.PI/180)*dt
  const yaw=p.yaw+wing.turn
  const sn=Math.sin(yaw),cs=Math.cos(yaw)
  const side=(wing.bank*3.4+wing.rate*.62)*(i.walk?.45:1)
  const forward=i.moveZ>=0?i.moveZ*(i.walk?4:p.sprint?11:10):i.moveZ*2.7
  const speed=forward*(1-(p.sprint?.68:.32)*pitch)+Math.abs(wing.bank)*(i.walk?1.5:5.4)
  const scale=(1-.52*flare)/Math.max(1,Math.hypot(speed,side)/13)
  const ease=1-Math.exp(-dt*(i.walk||i.moveZ<0?5.4:i.moveZ===0?1.55:3.4))
  p.vx+=((sn*speed+cs*side)*scale-p.vx)*ease
  p.vz+=((-cs*speed+sn*side)*scale-p.vz)*ease
  // The reference tape measures vertical speed, not ground speed. Separate
  // an open coasting wing (~23 km/h), W glide (~33 km/h), and a full
  // Shift dive (~51 km/h). Keep the opening clock and landing flare.
  const forwardSink=2.75*Math.max(0,i.moveZ)
  const sink=(i.walk?1.65+.68*pitch:p.sprint?10.4+3.84*pitch:6.4+forwardSink+1.25*pitch)+
    (p.sprint?.55:1.22)*wing.bank**2
  const target=sink*(1-flare)+Math.min(2.3,sink)*flare
  const fullDrag=.55+10*open
  let drag=fullDrag
  if(wing.load!==undefined){
    wing.load+=dt
    const age=wing.load
    // Reserve enough height for the low-altitude braking path if a roof,
    // ridge or deck arrives underneath a high opening.
    const clearance=clamp((altitude-25)/26,0,1)
    const room=clearance*clearance*(3-2*clearance)
    const progress=clamp((age-1.64)/.4,0,1)
    const loaded=.52+5.55*progress*progress*(3-2*progress)
    if(age>2.4||room<.01||p.vy>=-target-2)delete wing.load
    else drag=fullDrag+room*(loaded-fullDrag)
  }
  p.vy+=(-target-p.vy)*(1-Math.exp(-dt*drag))
  // A newly encountered roof edge may leave less room than a full deployment.
  // Only the transport wing gets the automatic roof-edge safety net.
  // A late emergency opening must still carry speed into the landing.
  if(!p.emergencyChute||u>=1)p.vy=Math.max(p.vy,-5-3*Math.max(0,altitude))
}

export function endFlight(p:Player){
  p.sprint=false
  p.yaw+=p.wing?.turn??0
  delete p.wing
  delete p.deploy
  delete p.emergencyChute
}

// Steer through airspeed, so turning does not rotate the existing momentum.
// Look ahead while descending to start inflation before crossing a rising ridge.
export function steerFlight(s:State,p:Player,i:Input,dt:number,manual:boolean) {
  p.sprint=i.sprint&&!i.walk
  const altitude=p.y-landingHeight(s,p.x,p.z,p.emergencyChute?p.y:Infinity)
  const opening=43+Math.max(0,-p.vy-20)*.42
  if(p.motion==='fall' && (manual || altitude<=opening ||
    p.y-landingHeight(s,p.x+p.vx*.55,p.z+p.vz*.55)<=opening)) {
    p.motion='chute'
    p.deploy=0
  }
  if(p.motion==='chute')return flyCanopy(p,i,altitude,dt)
  // Freefall sprint commands a vertical dive, not forward thrust. Keep the
  // existing velocity easing so inherited plane/glide speed bleeds off,
  // rather than snapping in place or rotating with the pilot's view.
  const pitch=diveAngle(p.pitch)
  const dive=Math.max(0,pitch),lift=Math.max(0,-pitch)
  const norm=Math.max(1,Math.hypot(i.moveX,i.moveZ))
  const horizontal=p.sprint?0:(i.walk?8:19)*(1-.82*dive+.73*lift)
  const scale=horizontal/norm
  const ease=1-Math.exp(-dt*(i.walk?5:3.3))
  const sn=Math.sin(i.yaw),cs=Math.cos(i.yaw)
  p.vx+=((sn*i.moveZ+cs*i.moveX)*scale-p.vx)*ease
  p.vz+=((sn*i.moveX-cs*i.moveZ)*scale-p.vz)*ease
  const terminal=i.walk?22:p.sprint?65:32+18*dive-19*lift
  const accel=i.walk?16:p.sprint?35:20+12*dive
  p.vy+=clamp(-terminal-p.vy,-accel*dt,38*dt)
}

export function flightPlan(seed:number,map:BrMap='br'):Flight{
  const initial=(seed*.61803398875%1)*2*Math.PI
  const {halfLength,offset:maxOffset,duration}=islandScale(map).flight
  const offset=Math.sin(seed*2.713)*maxOffset
  // A flight is generated once per match. Keep both ends over the selected
  // island so even automatic late ejections start above land.
  for(let attempt=0;attempt<12;attempt++){
    const yaw=initial+attempt*Math.PI/6
    const x=Math.sin(yaw),z=-Math.cos(yaw)
    const point=(d:number)=>({x:d*x-z*offset,z:d*z+x*offset})
    const start=point(-halfLength),end=point(halfLength)
    if(ground(map,start.x,start.z)>1&&ground(map,end.x,end.z)>1)return {start,end,yaw,duration}
  }
  // Skeld's west endpoint is submerged in Monsoon's tidal branch.
  if(map==='sanhok')return {start:{x:0,z:320},end:{x:0,z:-320},yaw:0,duration}
  return {start:{x:-320,z:0},end:{x:320,z:0},yaw:Math.PI/2,duration}
}

export function aircraftAt(route:Flight,time:number):Vec{
  const t=Math.min(1,Math.max(0,time/route.duration))
  return {x:route.start.x+(route.end.x-route.start.x)*t,y:180,z:route.start.z+(route.end.z-route.start.z)*t}
}

export function closestPass(route:Flight,point:Point){
  const dx=route.end.x-route.start.x,dz=route.end.z-route.start.z
  const t=((point.x-route.start.x)*dx+(point.z-route.start.z)*dz)/(dx*dx+dz*dz)
  return route.duration*Math.min(1,Math.max(0,t))
}
