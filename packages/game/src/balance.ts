import {guns,modType,type Family} from './items.js'
import type {HitZone,Player,Weapon} from './types.js'
import {clamp} from './events.js'

export const zones:HitZone[]=['head','chest','abdomen','arm','leg']
// Original match balance for Skeld's compact map. Distances are measured
// along each in-game projectile path, including partial simulation steps.
type Curve={start:number;end:number;floor:number;zones:Record<HitZone,number>}
function curve(start:number,end:number,floor:number,head:number,chest:number,abdomen:number,arm:number,leg:number):Curve{
  return {start,end,floor,zones:{head,chest,abdomen,arm,leg}}
}
const curves:Record<Family,Curve>={
  Assault:curve(42,174,.58,1.8,1,.92,.68,.63),
  DMR:curve(68,240,.69,1.96,1,.94,.62,.58),
  Sniper:curve(94,340,.76,2.08,1,.89,.57,.52),
  SMG:curve(19,94,.43,1.67,1,.95,.81,.76),
  LMG:curve(47,187,.62,1.73,1,.9,.7,.64),
  Shotgun:curve(8,48,.21,1.35,1,.91,.78,.74),
  Pistol:curve(16,84,.42,1.64,1,.92,.75,.7),
  Melee:curve(0,1,1,1.4,1,1,.86,.86)
}
export const gearReduction=[0,.235,.35,.465]
export const gearMax=(level:number)=>level*50
export const protection=(zone:HitZone)=>zone==='head'?'helmet':zone==='chest'||zone==='abdomen'?'armor':null
export function damageFactor(id:string,zone:HitZone,travel:number){
  const range=curves[guns[id].category]
  const progress=clamp((travel-range.start)/(range.end-range.start),0,1)
  return range.zones[zone]*(1-(1-range.floor)*progress)
}
export function previewDamage(id:string,zone:HitZone,travel:number,level:number){
  const raw=guns[id].damage*damageFactor(id,zone,travel)
  return raw-(protection(zone)?Math.min(gearMax(level),raw*gearReduction[level]):0)
}

const baseline={vertical:1,horizontal:1,first:1,recovery:1,ads:1,shake:1,sway:1,spread:1,hipSpread:1}
type Mod=Partial<typeof baseline>
const modifiers:Record<string,Mod>={
  grip:{vertical:.85},thumb:{vertical:.9,recovery:1.1,ads:1.4},
  half:{vertical:.92,horizontal:.84,recovery:1.1},
  tilted:{vertical:.88,horizontal:.94,shake:.75},
  light:{first:.7,recovery:1.2},
  choke:{spread:.72},duck:{spread:.86},cheek:{vertical:.9,shake:.82},
  compensator:{vertical:.81,horizontal:.86},
  brake:{vertical:.87,horizontal:.95,shake:.65},shroud:{vertical:.93,horizontal:.91},
  stock:{vertical:.8,horizontal:.8,recovery:1.15,shake:.9,sway:.9},
  heavy:{vertical:.95,horizontal:.95,recovery:1.05,ads:.9,hipSpread:1.1}
}
export function tuning(w:Weapon){
  const profile={...baseline}
  for(const id of w.mods.map(modType)){
    if(w.id==='frost'&&(id==='suppressor'||id==='compensator'))profile.spread*=.9
    const mod=modifiers[id]
    if(!mod)continue
    for(const k of Object.keys(mod) as (keyof Mod)[])profile[k]*=mod[k]!
  }
  return profile
}

const aimProfile={
  hip:{kick:1.65,spread:1},
  shoulder:{kick:1.22,spread:.48},
  ads:{kick:.88,spread:.047}
}
type Pose=Pick<Player,'aim'|'stance'|'vx'|'vz'|'motion'|'chain'>
export function response(w:Weapon,p:Pose){
  const g=guns[w.id],profile=aimProfile[p.aim],mod=tuning(w)
  const stability=p.stance==='stand'?1:p.stance==='crouch'?.72:w.id==='relay'?.36:.47
  const gait=(p.motion==='air'?2.1:1)+Math.hypot(p.vx,p.vz)*(p.motion==='drive'?.044:.27)
  const pattern=g.pellets?.42+.47*profile.spread:profile.spread
  const spread=g.spread*stability*gait*pattern*mod.spread*(p.aim==='hip'?mod.hipSpread:1)
  // A burst opens with two distinct vertical steps. Keep horizontal movement
  // independent so starting a burst doesn't multiply the sideways shake.
  const opening=p.chain===0?2*mod.first:p.chain===1?1.4:1
  const impulse=g.recoil*1.72*profile.kick*stability
  // Predict the same lateral impulse on both peers, independent of random
  // dispersion, frame rate, and whether the previous shot hit anything.
  const phase=w.id.charCodeAt(0)*.53+g.mag
  const wave=Math.sin(phase+p.chain*.77)+.64*Math.sin(phase*.49+p.chain*2.47)
  return {spread,kick:impulse*mod.vertical*opening,side:impulse*mod.horizontal*.34*wave}
}
export function handling(p:Player){
  const w=p.slots[p.slot]
  return w?response(w,p):{kick:0,spread:0,side:0}
}

type Kick=Pick<Player,'recoil'|'drift'|'sinceShot'|'chain'>
export function recover(p:Kick,w:Weapon|null,dt:number){
  if(!p.chain&&!p.recoil&&!p.drift)return
  p.sinceShot+=dt
  const speed=w?tuning(w).recovery:1
  const idle=p.sinceShot>.21
  const decay=Math.exp(-dt*speed*(idle?6.2:.45))
  p.recoil*=decay
  p.drift*=decay
  if(p.sinceShot>.33)p.chain=0
  if(Math.abs(p.drift)<.00005)p.drift=0
  if(p.recoil<.00005)p.recoil=0
}
export function impulse(p:Kick,kick:number,side:number){
  p.recoil=Math.min(.58,p.recoil+kick)
  p.drift=clamp(p.drift+side,-.09,.09)
  p.sinceShot=0
  p.chain++
}
