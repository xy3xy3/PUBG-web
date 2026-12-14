import type { Player, Weapon, State, Loot } from './types.js'
import { reachable } from './collision.js'
import {isScope,zoomRange} from './optics.js'
import {supplyGear} from './supplyGear.js'
import {kitProfile,twoSlotKit} from './kitProfiles.js'

export type Family='Assault'|'SMG'|'DMR'|'Sniper'|'Shotgun'|'LMG'|'Pistol'|'Melee'|'Utility'
export type Gun = {
  name:string; category:Family; ammo:string; mag:number; modes:string[]; slot:number
  damage:number; interval:number; reload:number; partial:number; speed:number; recoil:number; spread:number
  pellets?:number; extended?:number; supplyOnly?:true; selfCycle?:true
}
export type Item = {
  name:string; kind:'weapon'|'ammo'|'throwable'|'gear'|'mod'|'heal'|'boost'|'fuel'|'portable'; weight:number
  duration?:number; amount?:number; cap?:number; socket?:string
  variantOf?:string; group?:'AR'|'SR'|'SMG'
}

// Stable identifiers keep previous kit selections and network packets valid.
// Display names and approximate game stats come from the supplied PC tables.
// Reload is the empty time (local values, not a current PC timing table).
// Flux uses a shorter empty animation inspired by the direction of PC 30.1.
// Partial is a game estimate for a non-empty
// refill, per round for the two progressive actions (scatter and zenith).
export const MELEE_IDS=['pan','crowbar','pickaxe'] as const
const tool=(name:string,damage:number,interval:number):Gun=>({
  name,category:'Melee',ammo:'',mag:0,modes:['swing'],slot:4,
  damage,interval,reload:0,partial:0,speed:0,recoil:0,spread:0
})

export const guns:Record<string,Gun> = {
  pulse: {name:'M416',category:'Assault',ammo:'cell',mag:30,extended:40,modes:['auto','burst','single'],slot:1,damage:40,interval:60/700,reload:2.1,partial:1.6,speed:780,recoil:.008,spread:.024},
  helix: {name:'AUG',category:'Assault',ammo:'cell',mag:30,extended:40,modes:['auto','single'],slot:1,damage:41,interval:60/700,reload:3.66,partial:2.86,speed:890,recoil:.0089,spread:.027},
  forge: {name:'Beryl M762',category:'Assault',ammo:'core',mag:30,extended:40,modes:['auto','single'],slot:1,damage:44,interval:60/700,reload:2.9,partial:2.2,speed:740,recoil:.013,spread:.031},
  echo: {name:'ACE32',category:'Assault',ammo:'core',mag:30,extended:40,modes:['auto','single'],slot:1,damage:43,interval:60/680,reload:3.66,partial:2.86,speed:720,recoil:.0108,spread:.025},
  flux: {name:'MP5K',category:'SMG',ammo:'spark',mag:30,extended:40,modes:['auto','single'],slot:1,damage:33,interval:60/900,reload:2.65,partial:2.35,speed:380,recoil:.006,spread:.02},
  drift: {name:'UMP',category:'SMG',ammo:'spark',mag:25,extended:35,modes:['auto','single'],slot:1,damage:42,interval:60/670,reload:3.1,partial:2.4,speed:360,recoil:.0074,spread:.022},
  vectora: {name:'Vector',category:'SMG',ammo:'spark',mag:19,extended:33,modes:['auto','burst','single'],slot:1,damage:31,interval:60/1110,reload:2.2,partial:1.65,speed:350,recoil:.005,spread:.025},
  prism: {name:'Mini14',category:'DMR',ammo:'cell',mag:20,extended:30,modes:['single'],slot:1,damage:42,interval:60/330,reload:3.6,partial:2.85,speed:990,recoil:.012,spread:.03},
  relay: {name:'Mk12',category:'DMR',ammo:'cell',mag:20,extended:30,modes:['single'],slot:1,damage:43,interval:60/330,reload:3.5,partial:2.8,speed:930,recoil:.013,spread:.029},
  arc: {name:'SLR',category:'DMR',ammo:'core',mag:10,extended:20,modes:['single'],slot:1,damage:49,interval:60/315,reload:3.68,partial:2.93,speed:840,recoil:.017,spread:.032},
  dragon: {name:'Dragunov',category:'DMR',ammo:'core',mag:10,extended:20,modes:['single'],slot:1,damage:53,interval:60/180,reload:3.8,partial:3,speed:830,recoil:.021,spread:.036},
  surge: {name:'M24',category:'Sniper',ammo:'core',mag:5,extended:7,modes:['single'],slot:1,damage:75,interval:1.8,reload:4.2,partial:3.3,speed:790,recoil:.023,spread:.055},
  zenith: {name:'Kar98k',category:'Sniper',ammo:'core',mag:5,modes:['single'],slot:1,damage:79,interval:1.9,reload:4,partial:1.08,speed:760,recoil:.032,spread:.066},
  frost: {name:'S12K',category:'Shotgun',ammo:'shard',mag:5,extended:8,modes:['single'],slot:1,damage:23,interval:60/210,reload:3,partial:2.3,speed:350,recoil:.022,spread:.084,pellets:9},
  twin: {name:'S686',category:'Shotgun',ammo:'shard',mag:2,modes:['single'],slot:1,damage:26,interval:60/320,reload:3,partial:2.25,speed:370,recoil:.034,spread:.074,pellets:9},
  scatter: {name:'S1897',category:'Shotgun',ammo:'shard',mag:5,modes:['single'],slot:1,damage:26,interval:60/80,reload:5,partial:1,speed:360,recoil:.03,spread:.073,pellets:9},
  // Historical PC game capacities: https://pubg.com/zh-cn/news/4713 and
  // https://pubg.com/en/news/10885. Other animation and pacing values are local.
  storm: {name:'M249',category:'LMG',ammo:'cell',mag:75,extended:150,modes:['auto'],slot:1,damage:29,interval:.09,reload:5.96,partial:5,speed:300,recoil:.01,spread:.034},
  atlas: {name:'RPD',category:'LMG',ammo:'core',mag:50,extended:110,modes:['auto'],slot:1,damage:32,interval:.107,reload:5.2,partial:4.4,speed:330,recoil:.012,spread:.038},
  bolt: {name:'Burst pistol',category:'Pistol',ammo:'spark',mag:12,extended:18,modes:['single','burst'],slot:3,damage:21,interval:.15,reload:1.8,partial:1.3,speed:200,recoil:.009,spread:.021},
  nova: {name:'Heavy pistol',category:'Pistol',ammo:'core',mag:9,extended:12,modes:['single'],slot:3,damage:34,interval:.26,reload:2.2,partial:1.65,speed:225,recoil:.015,spread:.026},
  ...supplyGear,
  spareTire:{...tool('Spare tire',0,0),category:'Utility',modes:['carry']},
  repairKit:{...tool('Repair kit',0,0),category:'Utility',modes:['service'],slot:3},
  // One inventory token, no reservoir or accessories. The field spell owns its effect.
  orb:{name:'Rift bloom',category:'Utility',ammo:'',mag:0,modes:['mid','far','near'],slot:1,
    damage:0,interval:0,reload:0,partial:0,speed:0,recoil:0,spread:0},
  // Original, game-only timing and scoring. Hand actions are not loot.
  pan:tool('Frying pan',72,.8),
  crowbar:tool('Crowbar',60,.62),
  pickaxe:tool('Pickaxe',68,.85),
  // A chargeable field utility, not a damage or pattern model.
  mist:{name:'Mist projector',category:'Utility',ammo:'mistPod',mag:1,modes:['single'],slot:3,
    damage:0,interval:.4,reload:2,partial:2,speed:0,recoil:0,spread:0}
}

// Both clients and the authority use this for every starting/respawn path.
export const isStarter=(id:string)=>Object.hasOwn(guns,id)&&guns[id].slot===1&&guns[id].category!=='Utility'&&!guns[id].supplyOnly
export const needsCycle=(id:string)=>guns[id].category==='Sniper'&&!guns[id].selfCycle

export const MEDICINE_IDS=['med','aid','bandage','drink','pain','stim'] as const
export const throwables = ['frag','smoke','flash','fire','rift']
export const items:Record<string,Item> = {
  bike:{name:'Mountain bike',kind:'portable',weight:70},
  raft:{name:'Inflatable boat',kind:'portable',weight:30},
  gasCan:{name:'Gas can',kind:'fuel',weight:12},
  cell:{name:'5.56 mm',kind:'ammo',weight:.23},
  core:{name:'7.62 mm',kind:'ammo',weight:.4},
  spark:{name:'9 mm',kind:'ammo',weight:.15},
  shard:{name:'12 gauge',kind:'ammo',weight:.55},
  starCharge:{name:'Star charge',kind:'ammo',weight:.7},
  mistPod:{name:'Mist capsule',kind:'ammo',weight:14},
  frag:{name:'Frag grenade',kind:'throwable',weight:8},
  smoke:{name:'Smoke grenade',kind:'throwable',weight:6},
  flash:{name:'Stun grenade',kind:'throwable',weight:5},
  fire:{name:'Fire bottle',kind:'throwable',weight:8},
  rift:{name:'Zone grenade',kind:'throwable',weight:10},
  bandage:{name:'Bandage',kind:'heal',weight:2,duration:2,amount:15,cap:75},
  aid:{name:'First aid',kind:'heal',weight:8,duration:4,amount:75,cap:75},
  med:{name:'Med kit',kind:'heal',weight:16,duration:6,amount:100,cap:100},
  drink:{name:'Energy drink',kind:'boost',weight:4,duration:2.4,amount:40,cap:100},
  pain:{name:'Painkillers',kind:'boost',weight:6,duration:3.3,amount:60,cap:100},
  stim:{name:'Adrenaline',kind:'boost',weight:10,duration:4.5,amount:100,cap:100},
  dot:{name:'Red dot',kind:'mod',weight:3,socket:'optic'},
  holo:{name:'Holo',kind:'mod',weight:4,socket:'optic'},
  scope2:{name:'2x Scope',kind:'mod',weight:4,socket:'optic'},
  scope3:{name:'3x Scope',kind:'mod',weight:5,socket:'optic'},
  scope4:{name:'4x Scope',kind:'mod',weight:6,socket:'optic'},
  scope:{name:'6x Scope (3–6x)',kind:'mod',weight:7,socket:'optic'},
  scope8:{name:'8x Scope (4–8x)',kind:'mod',weight:8,socket:'optic'},
  suppressor:{name:'Silencer',kind:'mod',weight:5,socket:'tip'},
  compensator:{name:'Compensator',kind:'mod',weight:4,socket:'tip'},
  brake:{name:'Muzzle brake',kind:'mod',weight:4,socket:'tip'},
  shroud:{name:'Flash hider',kind:'mod',weight:4,socket:'tip'},
  grip:{name:'Vertical grip',kind:'mod',weight:3,socket:'grip'},
  thumb:{name:'Thumb grip',kind:'mod',weight:3,socket:'grip'},
  half:{name:'Half grip',kind:'mod',weight:3,socket:'grip'},
  tilted:{name:'Tilted grip',kind:'mod',weight:3,socket:'grip'},
  light:{name:'Light grip',kind:'mod',weight:3,socket:'grip'},
  stock:{name:'Tactical stock',kind:'mod',weight:5,socket:'stock'},
  heavy:{name:'Heavy stock',kind:'mod',weight:6,socket:'stock'},
  cheek:{name:'Cheek pad',kind:'mod',weight:4,socket:'stock'},
  loops:{name:'Ammo loops',kind:'mod',weight:3,socket:'stock'},
  choke:{name:'Choke',kind:'mod',weight:3,socket:'tip'},
  duck:{name:'Duckbill',kind:'mod',weight:3,socket:'tip'},
  quick:{name:'Quickdraw mag',kind:'mod',weight:4,socket:'mag'},
  combo:{name:'Extended quickdraw mag',kind:'mod',weight:6,socket:'mag'},
  extended:{name:'Extended mag',kind:'mod',weight:5,socket:'mag'}
}

// Keep the original item IDs for the first family so old pickups still work.
for(const mod of ['suppressor','compensator','shroud','quick','combo','extended']){
  items[mod].group='AR'
  for(const group of ['SMG','SR'] as const)
    items[mod+group]={...items[mod],variantOf:mod,group}
}
export const modType=(id:string)=>items[id]?.variantOf??id
for (const [id,g] of Object.entries(guns)) items[id]={name:g.name,kind:'weapon',weight:0}
for (const part of ['helmet','armor','pack']) for (let i=1; i<=3; i++)
  items[part+i]={name:part[0].toUpperCase()+part.slice(1)+' Lv.'+i,kind:'gear',weight:0}

export const packCapacity=(level:number)=>95+level*70
export const capacity = (p:Player) => packCapacity(p.pack)
export const weight = (p:Player) => Object.entries(p.bag).reduce((sum,[id,n])=>sum+items[id].weight*n,0)
export function packRoom(p:Player,id:string){
  const unit=items[id].weight
  return unit>0?Math.max(0,Math.floor((capacity(p)-weight(p)+.00001)/unit)):Infinity
}
export const magSize = (w:Weapon) => w.mods.map(modType).some(m=>m==='extended'||m==='combo') ? guns[w.id].extended??guns[w.id].mag : guns[w.id].mag
export function reloadPlan(w:Weapon,reserve=Infinity){
  const g=guns[w.id],mods=w.mods.map(modType)
  const factor=mods.includes('quick')?.4:mods.includes('combo')?.76:mods.includes('loops')?.7:1
  const missing=Math.min(reserve,magSize(w)-w.ammo)
  // A partial supply cannot perform a full empty refill on zenith.
  if(w.id==='scatter'||w.id==='zenith'&&(w.ammo>0||reserve<g.mag)){
    const rounds=Math.max(1,missing)
    return {duration:rounds*g.partial*factor,rounds}
  }
  // Trim the recovery tail only for conventional partial refills. Leave the
  // existing empty, heavy and progressive clocks independent of this tuning.
  const shorter=g.category==='Assault'||g.category==='SMG'||g.category==='DMR'
  const partial=shorter?g.partial*.9:g.partial
  return {duration:(w.ammo?partial:g.reload)*factor}
}
export const reloadTime=(w:Weapon)=>reloadPlan(w).duration

// Estimated animation lengths in seconds, shared by the preview and simulation.
const draw:Record<Family,number>={Assault:.64,SMG:.60,DMR:.70,Sniper:.76,Shotgun:.66,LMG:.84,Pistol:.36,Melee:.28,Utility:.3}
const drawBase=(w:Weapon)=>w.id==='orb'?.6:draw[guns[w.id].category]
export const drawTime=(w:Weapon,slot:number)=>drawBase(w)*(slot===2?.85:1)
export const stowTime=(w:Weapon)=>drawBase(w)*.4
export const maxZoom = (w?:Weapon|null) => zoomRange(w)?.max ?? (w?.mods.some(id=>id==='holo'||id==='dot') ? 1.6 : 1.25)
export function fits(w:Weapon,mod:string) {
  const type=guns[w.id]?.category
  if (!type||type==='Melee'||type==='Utility' || items[mod]?.kind!=='mod') return false
  const id=w.id
  const profile=kitProfile(id)
  if(profile)return profile.has(mod)
  const group=items[mod].group
  if(group){
    const supported=type==='DMR'?['AR','SR']:type==='Sniper'?['SR']:type==='Pistol'||type==='SMG'?['SMG']:['AR']
    if(!supported.includes(group))return false
  }
  if (mod==='scope8')return type==='DMR'||type==='Sniper'
  if (isScope(mod)) return ['DMR','Sniper','Assault','LMG'].includes(type)||id==='frost'
  if (mod==='choke')return id==='twin'||id==='scatter'
  if (mod==='duck')return id==='scatter'
  if (mod==='loops')return ['twin','scatter','zenith'].includes(id)
  if (mod==='cheek')return type==='Sniper'||id==='arc'||id==='dragon'
  if (mod==='stock'||mod==='heavy')return ['echo','flux','vectora'].includes(id)||type==='LMG'
  if (items[mod].socket==='grip'){
    if(id==='vectora')return mod==='half'||mod==='grip'
    return type==='Assault'||type==='SMG'||id==='relay'||type==='LMG'
  }
  if(items[mod].socket==='mag')return !!guns[id].extended
  return id!=='twin'&&id!=='scatter'
}
export function weapon(id:string, mods:string[]=[]):Weapon {
  // Direct previews may still supply a pre-migration list. Network requests
  // must pass validSetup independently, before a loadout is constructed.
  if(guns[id].category==='Utility')mods=[]
  if(mods.length&&(twoSlotKit(id)||guns[id].supplyOnly)){
    const allowed=kitProfile(id)!
    const seen=new Set<string>()
    mods=mods.filter(key=>{
      const socket=items[key]?.socket
      if(!socket||!allowed.has(key)||seen.has(socket))return false
      seen.add(socket)
      return true
    })
  }
  const w:Weapon={id, ammo:0, mode:guns[id].modes[0], mods}
  if(id==='repairKit')w.uses=3
  if(id==='spareTire')w.tireHp=80
  w.ammo=magSize(w)
  return w
}

// Range supplies stand in for all class variants of the same attachment.
// Outside practice the actual class on the item must match.
export function attachmentFor(w:Weapon,id:string,training:boolean){
  if(fits(w,id))return id
  if(!training||!items[id]?.group)return
  const base=modType(id)
  return [base,base+'SMG',base+'SR'].find(key=>fits(w,key))
}

export function attachmentTarget(p:Player,id:string,training:boolean,slot=0){
  for(const n of slot?[slot]:[p.slot,1,2,3]){
    const w=p.slots[n]
    if(!w)continue
    const mod=attachmentFor(w,id,training)
    if(mod&&!w.mods.includes(mod))return {slot:n,mod}
  }
}

export function nearby(s:State,p:Player,stacks:Loot[]=s.loot):Loot[] {
  const {x,y,z}=p
  const result:Loot[]=[]
  // Several supplies share a spawn or cache position. Reuse the distance
  // and obstruction check only within this query: doors and drops can change
  // between two players' turns, even on the same simulation tick.
  let previous:Loot|undefined,accessible=false
  for(const l of stacks){
    if(Math.abs(l.x-x)>=3 || Math.abs(l.z-z)>=3)continue
    if(!previous||l.x!==previous.x||l.y!==previous.y||l.z!==previous.z){
      accessible=Math.hypot(l.x-x,l.y-y,l.z-z)<2.9 && reachable(s,p,l)
      previous=l
    }
    if(accessible)result.push(l)
  }
  if(result.length<2)return result
  const dist=(l:Loot)=>Math.hypot(l.x-x,l.y-y,l.z-z)
  return result.sort((a,b)=>dist(a)-dist(b))
}
