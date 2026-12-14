import {architecture,ground,guns,isBrMap,mapId,monsoonWildSurface,roadDistance,solids,type Effect,type Player,type State} from '@rift/game'

export type FieldMaterial='water'|'grass'|'gravel'|'concrete'|'wood'|'metal'
export type Burst={at:number;seconds:number;hz:number;gain:number;end?:number}

const tone=(hz:number,gain:number,seconds:number,end?:number,at=0):Burst=>({at,seconds,hz,gain,end})
// Only consult surfaces at the time of a footfall, not every render tick.
export function footMaterial(s:State,p:Player):FieldMaterial{
  if(p.motion==='swim')return 'water'
  const map=mapId(s.config),{x,y,z}=p
  // Check the actual top face before the terrain, even where a timber
  // landing sits flush with its bank. A deck overhead is not a footfall.
  if(isBrMap(map))for(const b of solids(s,x,z,0)){
    if(Math.abs(y-b.y-b.h)>=.2)continue
    if(b.kind==='bridge')return 'metal'
    if(map!=='sanhok')continue
    switch(b.kind){
      case 'poi-planks': case 'poi-wood': case 'poi-timber': return 'wood'
      case 'rock': case 'poi-rock': case 'poi-limestone': return 'gravel'
      case 'poi-metal': case 'cargo': return 'metal'
      case 'poi-concrete': case 'poi-brick': case 'poi-tile': return 'concrete'
    }
  }
  const home=architecture(map).find(v=>Math.abs(x-v.x)<v.w/2&&Math.abs(z-v.z)<v.d/2&&
    y>=v.y-.18&&y<=v.y+v.h*v.levels+2)
  if(home){
    if(home.home==='warehouse'||home.style==='depot'||home.style==='works')
      return y-home.y>.3?'metal':'concrete'
    return 'wood'
  }
  if(y>ground(map,x,z)+.22){
    const support=solids(s,x,z,.23).find(o=>Math.abs(y-(o.y+o.h))<.2&&
      Math.abs(x-o.x)<o.w/2+.1&&Math.abs(z-o.z)<o.d/2+.1)
    if(support&&(support.kind==='deck'||support.kind==='gantry'||support.kind==='stair'))
      return map==='foundry'?'metal':'wood'
    if(support&&(support.kind==='crate'||support.kind==='desk'))return 'wood'
  }
  // Wading in a flooded cut or tidal pool is still ground movement.
  if(map==='sanhok'&&y<0)return 'water'
  if(roadDistance(map,x,z)<2.4)return 'concrete'
  if(map==='foundry'||isBrMap(map)&&y<2.35)return 'gravel'
  // Match the vegetation-free strip painted into the countryside.
  if(map==='sanhok'&&monsoonWildSurface(x,z)>.62)return 'gravel'
  return 'grass'
}

export const stepCues:Record<FieldMaterial,readonly Burst[]>={
  grass:[tone(94,.11,.12,53),tone(2800,.15,.14,undefined,.026)],
  gravel:[tone(170,.1,.10,71),tone(1650,.18,.065,undefined,.015),tone(5000,.13,.1,undefined,.041)],
  concrete:[tone(143,.16,.115,58),tone(1800,.21,.115)],
  wood:[tone(185,.145,.15,92),tone(620,.065,.16,390,.019),tone(1320,.11,.095)],
  metal:[tone(914,.1,.19,827),tone(2150,.062,.1,1920,.019),tone(2700,.14,.065)],
  water:[tone(200,.09,.11,82),tone(2650,.11,.28,undefined,.014),tone(1090,.07,.18,undefined,.07)],
}

export const toolDrawCues:readonly Burst[]=[tone(1180,.11,.105),tone(2720,.08,.071,undefined,.038)]
export const fakePinCues:readonly Burst[]=[tone(3850,.13,.065),tone(1840,.07,.11,1070,.026)]

export function reloadCues(id:string|undefined):readonly Burst[]{
  switch(id&&guns[id]?.category){
    case 'Sniper': case 'DMR':
      return [tone(4700,.16,.096),tone(452,.12,.13,240,.081),tone(2380,.15,.14,undefined,.18)]
    case 'LMG':
      return [tone(1150,.23,.22),tone(4890,.2,.11,undefined,.065),tone(257,.14,.15,112,.17)]
    case 'Shotgun':
      return [tone(1710,.18,.155),tone(747,.16,.11,390,.094)]
    case 'Pistol': case 'SMG':
      return [tone(4870,.15,.11),tone(1983,.16,.115,undefined,.1),tone(520,.09,.12,275,.17)]
    default:
      return [tone(3080,.17,.15),tone(810,.18,.125,330,.11),tone(4150,.11,.106,undefined,.18)]
  }
}

export function hitCues(e:Pick<Effect,'item'|'zone'|'surface'>):readonly Burst[]{
  // A small fixed item accent makes two same-class kits distinguishable without
  // changing the recognizable broad family or requiring another sample asset.
  const id=e.item??''
  let hue=0
  for(let i=0;i<id.length;i++)hue=(hue*31+id.charCodeAt(i))%13
  const tint=.91+hue*.015
  const color=(hz:number)=>Math.round(hz*tint)
  if(e.surface==='armor'){
    const family=e.item&&guns[e.item]?.category
    const base=family==='Sniper'||family==='DMR'?125:family==='Shotgun'?158:family==='SMG'||family==='Pistol'?280:209
    return [tone(color(e.zone==='head'?4400:2600),.28,.112),tone(base,.29,.17,base*.45,.008)]
  }
  if(e.zone==='head')return [tone(180,.34,.14,64),tone(color(4100),.35,.085,undefined,.012)]
  switch(e.item&&guns[e.item]?.category){
    case 'Sniper': case 'DMR': return [tone(99,.5,.21,35),tone(color(2230),.38,.145,undefined,.013)]
    case 'LMG': case 'Assault': return [tone(154,.39,.16,54),tone(color(1550),.34,.11)]
    case 'Shotgun': return [tone(122,.42,.17,43),tone(680,.43,.2),tone(color(2490),.14,.09,undefined,.042)]
    case 'SMG': case 'Pistol': return [tone(211,.26,.122,82),tone(color(2200),.25,.085)]
    default: return [tone(134,.42,.19,48),tone(590,.33,.18)]
  }
}
