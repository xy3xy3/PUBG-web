import {canSprintFire} from './sprintCarry.js'
import {guns,modType,type Family} from './items.js'
import type {HitZone,Player,Weapon} from './types.js'
import {clamp} from './events.js'
import {kitProfile} from './kitProfiles.js'

export const zones:HitZone[]=['head','chest','abdomen','arm','leg']
// Original match balance for Skeld's compact map. Distances are measured
// along each in-game projectile path, including partial simulation steps.
type Curve={start:number;end:number;floor:number;zones:Record<HitZone,number>}
function curve(start:number,end:number,floor:number,head:number,chest:number,abdomen:number,arm:number,leg:number):Curve{
  return {start,end,floor,zones:{head,chest,abdomen,arm,leg}}
}
const curves:Record<Family,Curve>={
  Assault:curve(42,174,.58,2.35,1,.92,.68,.63),
  DMR:curve(68,240,.69,1.96,1,.94,.62,.58),
  Sniper:curve(94,340,.76,2.08,1,.89,.57,.52),
  SMG:curve(19,94,.43,2.1,1.05,.95,.81,.76),
  LMG:curve(47,187,.62,2.3,1.05,.9,.7,.64),
  Shotgun:curve(8,48,.21,1.35,1,.91,.78,.74),
  Pistol:curve(16,84,.42,1.64,1,.92,.75,.7),
  Melee:curve(0,1,1,1.4,1,1,.86,.86),
  Utility:curve(0,1,1,0,0,0,0,0)
}
// Three families use the reference's head, neutral torso and gear rows.
// Other zones remain Riftfall approximations; see docs/gunplay.md.
export const gearReduction=[0,.235,.35,.465]
const referenceReduction=[0,.3,.4,.55]
export function gearSaved(id:string,raw:number,level:number,hp:number){
  const family=guns[id]?.category
  const reduction=family==='Assault'||family==='LMG'||family==='SMG'?referenceReduction:gearReduction
  return Math.min(hp,raw*reduction[level])
}
export const gearMax=(level:number)=>level*50
export const protection=(zone:HitZone)=>zone==='head'?'helmet':zone==='chest'||zone==='abdomen'?'armor':null
export function damageFactor(id:string,zone:HitZone,travel:number){
  const range=curves[guns[id].category]
  const progress=clamp((travel-range.start)/(range.end-range.start),0,1)
  return range.zones[zone]*(1-(1-range.floor)*progress)
}
export function previewDamage(id:string,zone:HitZone,travel:number,level:number){
  const raw=guns[id].damage*damageFactor(id,zone,travel)
  return raw-(protection(zone)?gearSaved(id,raw,level,gearMax(level)):0)
}

const baseline={vertical:1,horizontal:1,first:1,recovery:1,ads:1,shake:1,sway:1,spread:1,hipSpread:1}
type Mod=Partial<typeof baseline>
const modifiers:Record<string,Mod>={
  grip:{vertical:.85},thumb:{vertical:.9,recovery:1.1,ads:1.4},
  half:{vertical:.92,horizontal:.84,recovery:1.1},
  tilted:{vertical:.88,horizontal:.94,shake:.75},
  light:{first:.7,recovery:1.2},
  choke:{spread:.72},duck:{spread:.86},cheek:{vertical:.9,shake:.82,sway:.72},
  compensator:{vertical:.81,horizontal:.86},
  brake:{vertical:.87,horizontal:.95,shake:.65},shroud:{vertical:.93,horizontal:.91},
  stock:{vertical:.8,horizontal:.8,recovery:1.15,shake:.9,sway:.9},
  heavy:{vertical:.95,horizontal:.95,recovery:1.05,ads:.9,hipSpread:1.1}
}
// Game UI percentages mapped to independent animation multipliers. Retain
// local defaults where no corresponding stat exists; sway is not camera shake.
// Grip animation: https://pubg.com/en/news/1730 (20.1), /7582 (31.1), /9926 (41.1).
// Brake: https://pubg.com/en/news/7810 (32.1), then /8725 (36.1).
const profiledModifiers:Record<string,Mod>={
  ...modifiers,
  thumb:{...modifiers.thumb,sway:.8},
  half:{...modifiers.half,sway:1.1},
  light:{...modifiers.light,sway:.8},
  brake:{vertical:.9,horizontal:.92,shake:.65}
}
export function tuning(w:Weapon){
  const profile={...baseline}
  const allowed=kitProfile(w.id)
  const table=allowed?profiledModifiers:modifiers
  for(const key of w.mods){
    // A stale item must not inherit bonuses by losing its class suffix.
    if(allowed&&!allowed.has(key))continue
    const id=modType(key)
    if(w.id==='frost'&&(id==='suppressor'||id==='compensator'))profile.spread*=.9
    const mod=table[id]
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
// Authored Riftfall feedback, not measured patterns. These tracks are
// independent of network tick rate, kit labels and magazine capacity.
// lift: opening pair, settling plateau, late chain. The lateral oscillator
// has its own rhythm; the render-only pulse is never added to game aim.
type Rhythm={
  lift:[number,number,number,number];phase:number;beat:number;swing:number
  hold:number;reset:number;returnY:number;returnX:number
  pulse:number;duration:number
}
const rhythms:Partial<Record<string,Rhythm>>={
  // Storm settles into an even beat; Atlas emphasizes the first two pulses.
  storm:{lift:[1.54,1.15,.91,.94],phase:.35,beat:.86,swing:.23,
    hold:.17,reset:.32,returnY:6.7,returnX:7.8,pulse:.009,duration:.096},
  atlas:{lift:[2.04,1.51,.99,1.1],phase:-1.18,beat:.67,swing:.34,
    hold:.21,reset:.36,returnY:6,returnX:6.5,pulse:.014,duration:.114},
  pulse:{lift:[1.82,1.28,.94,1.06],phase:.41,beat:.73,swing:.27,
    hold:.18,reset:.31,returnY:6.8,returnX:8,pulse:.010,duration:.095},
  forge:{lift:[2.09,1.48,1,1.19],phase:-.87,beat:.56,swing:.39,
    hold:.23,reset:.37,returnY:5.8,returnX:6.3,pulse:.015,duration:.118},
  prism:{lift:[1.56,1.14,.91,.98],phase:.27,beat:1.68,swing:.19,
    hold:.105,reset:.28,returnY:9.6,returnX:11,pulse:.009,duration:.085}
}

export function viewPulse(id:string,elapsed:number){
  const rhythm=rhythms[id]
  if(elapsed<=0||elapsed>=(rhythm?.duration??.1))return 0
  if(!rhythm)return .012*Math.sin(65*elapsed)*(1-10*elapsed)
  const t=elapsed/rhythm.duration
  return rhythm.pulse*Math.sin(t*2*Math.PI)*(1-t)
}

// Riftfall game multipliers, not current PUBG weapon data. The PC
// balance notes distinguish vehicle recoil from stance effects; a supported
// LMG gives up more of its standing penalty than a rifle does.
const recoilByFamily={
  Assault:{base:1,vehicle:1.24,crouch:.73,prone:.49},
  SMG:{base:.85,vehicle:1.20,crouch:.8,prone:.64},
  LMG:{base:1.58,vehicle:1.27,crouch:.55,prone:.24}
}
const generalRecoil={base:1,vehicle:1.22,crouch:.72,prone:.47}

// Increase only the sustained vertical camera track. Without the ramp,
// recovery between ticks swallows most of the later rise. The four local
// profiles have different headroom under the shared cap; see docs/gunplay.md.
const sustainedGain:Partial<Record<string,number>>={pulse:.88,helix:1.18,echo:.93,forge:.45}

type Pose=Pick<Player,'aim'|'stance'|'vx'|'vz'|'motion'|'chain'>
export function response(w:Weapon,p:Pose){
  const g=guns[w.id],profile=aimProfile[p.aim],mod=tuning(w)
  const stability=p.stance==='stand'?1:p.stance==='crouch'?.72:w.id==='relay'?.36:.47
  const gait=(p.motion==='air'?2.1:1)+Math.hypot(p.vx,p.vz)*(p.motion==='drive'?.044:.27)
  const pattern=g.pellets?.42+.47*profile.spread:profile.spread
  const spread=g.spread*stability*gait*pattern*mod.spread*(p.aim==='hip'?mod.hipSpread:1)
  const recoil=recoilByFamily[g.category as keyof typeof recoilByFamily]??generalRecoil
  const position=p.motion==='drive'?recoil.vehicle:
    p.stance==='stand'?1:p.stance==='prone'&&w.id==='relay'?.36:recoil[p.stance]
  const impulse=g.recoil*1.72*profile.kick*recoil.base*position
  const gain=w.mode==='auto'?sustainedGain[w.id]??0:0
  const ramp=clamp((p.chain-6)/13,0,1)
  const vertical=impulse*mod.vertical*(1+gain*ramp*ramp*(3-2*ramp))
  const rhythm=rhythms[w.id]
  if(rhythm){
    const {lift,phase,beat,swing}=rhythm
    // Ease from a short, stable opening into the sustained part of the curve.
    const t=clamp((p.chain-4)/14,0,1)
    const rise=p.chain===0?lift[0]*mod.first:p.chain===1?lift[1]:
      lift[2]+(lift[3]-lift[2])*t*t*(3-2*t)
    const step=p.chain*beat
    const wave=Math.sin(phase+step)+.46*Math.sin(phase*2+step*2.37)
    return {spread,kick:vertical*rise,side:impulse*mod.horizontal*swing*wave}
  }
  // Preserve the existing response for kits outside the tuned set.
  const opening=p.chain===0?2*mod.first:p.chain===1?1.4:1
  const phase=w.id.charCodeAt(0)*.53+g.mag
  const wave=Math.sin(phase+p.chain*.77)+.64*Math.sin(phase*.49+p.chain*2.47)
  return {spread,kick:vertical*opening,side:impulse*mod.horizontal*.34*wave}
}
export function handling(p:Player){
  const w=p.slots[p.slot]
  if(!w)return {kick:0,spread:0,side:0}
  const h=response(w,p)
  // Wide hip spread is a balance choice for the fictional sprint state.
  if(canSprintFire(p))h.spread*=2.25
  return h
}

type Kick=Pick<Player,'recoil'|'drift'|'sinceShot'|'chain'>
export function recover(p:Kick,w:Weapon|null,dt:number){
  if(!p.chain&&!p.recoil&&!p.drift)return
  const start=p.sinceShot
  p.sinceShot+=dt
  const speed=w?tuning(w).recovery:1
  const rhythm=w&&rhythms[w.id]
  if(rhythm){
    // Split a tick straddling the hold boundary, so the 60 Hz preview and
    // fixed-step peers integrate exactly the same amount of recovery.
    const held=clamp(rhythm.hold-start,0,dt)
    const idle=dt-held
    p.recoil*=Math.exp(-speed*(held*.45+idle*rhythm.returnY))
    p.drift*=Math.exp(-speed*(held*.64+idle*rhythm.returnX))
    if(p.sinceShot+1e-9>=rhythm.reset)p.chain=0
  }else{
    const decay=Math.exp(-dt*speed*(p.sinceShot>.21?6.2:.45))
    p.recoil*=decay
    p.drift*=decay
    if(p.sinceShot>.33)p.chain=0
  }
  if(Math.abs(p.drift)<.00005)p.drift=0
  if(p.recoil<.00005)p.recoil=0
}
export function impulse(p:Kick,kick:number,side:number){
  p.recoil=Math.min(.58,p.recoil+kick)
  p.drift=clamp(p.drift+side,-.09,.09)
  p.sinceShot=0
  p.chain++
}
