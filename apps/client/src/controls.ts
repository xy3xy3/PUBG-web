import {canUseMedicine,zoomRange,needsCycle,MEDICINE_IDS,neutral,throwables,type Action,type Command,type Input,type Car,type Player} from '@rift/game'
import {seatMount,serviceTool} from '@rift/game'
import {defaultFrameLimit,isFrameLimit,type FrameLimit} from './frameLimit.js'
import {motionModes,type MotionMode} from './motion.js'
import {focusZoom} from './focusZoom.js'
export type Behavior='hold'|'toggle'|'tap'|'double'
type Setting={label:string;keys:string[];behavior:Behavior;continuous:boolean}
function key(label:string,code:string,behavior:Behavior='tap'):Setting{
  return {label,keys:[code,''],behavior,continuous:behavior==='hold'||behavior==='toggle'}
}
export function defaults(){
  return {
    forward:key('Forward','KeyW','hold'),back:key('Back','KeyS','hold'),left:key('Left','KeyA','hold'),right:key('Right','KeyD','hold'),
    autoRun:key('Auto-run','Equal'),sprint:key('Sprint','ShiftLeft','hold'),walk:key('Walk','ControlLeft','hold'),jump:key('Jump','Space'),vault:key('Vault / Climb','Space'),
    crouch:key('Crouch','KeyC','toggle'),prone:key('Prone','KeyZ','toggle'),dive:key('Dive','ControlLeft','hold'),
    focus:key('Hold breath',''),
    leanL:key('Lean left','KeyQ','hold'),leanR:key('Lean right','KeyE','hold'),free:key('Free look','AltLeft','hold'),pov:key('Perspective','KeyV'),
    fire:key('Fire / Throw','Mouse0','hold'),shoulder:key('Shoulder aim','Mouse3','hold'),ads:key('Aim down sights','Mouse2','hold'),
    reload:key('Reload / Start timer','KeyR'),mode:key('Firing mode','KeyB'),zoomIn:key('Scope in','WheelUp'),zoomOut:key('Scope out','WheelDown'),
    slot1:key('Primary I','Digit1'),slot2:key('Primary II','Digit2'),slot3:key('Sidearm','Digit3'),slot4:key('Melee','Digit4'),slot5:key('Throwable','Digit5'),
    kick:key('Kick',''),readyThrow:key('Ready melee throw',''),repair:key('Repair equipment',''),
    selectFrag:key('Select frag grenade',''),selectSmoke:key('Select smoke grenade',''),selectFlash:key('Select flashbang',''),
    selectFire:key('Select incendiary',''),selectRift:key('Select blue-field grenade',''),
    cycle:key('Throwable wheel','KeyG'),toss:key('Toss style','KeyT'),holster:key('Holster','KeyX'),interact:key('Interact','KeyF'),seat:key('Change seat','KeyY'),
    throttleUp:key('Glider throttle up',''),throttleDown:key('Glider throttle down',''),
    brake:key('Brake','Space','hold'),handbrake:key('Handbrake','KeyJ'),engine:key('Toggle engine','KeyZ'),
    seat1:key('Driver seat','Ctrl+Digit1'),seat2:key('Front passenger','Ctrl+Digit2'),
    seat3:key('Rear left seat','Ctrl+Digit3'),seat4:key('Rear right seat','Ctrl+Digit4'),
    healWheel:key('Medicine wheel','Backquote'),
    useMed:key('Use med kit',''),useAid:key('Use first aid kit',''),useBandage:key('Use bandage',''),
    useDrink:key('Drink energy drink',''),usePain:key('Use painkillers',''),useStim:key('Use adrenaline syringe',''),
    heal:key('Heal','KeyH'),boost:key('Boost','KeyU'),cancel:key('Interrupt','Backspace'),inventory:key('Inventory','Tab'),map:key('Tactical map','KeyM'),
    mute:key('Toggle mute',''),mapZoomIn:key('Zoom map in',''),mapZoomOut:key('Zoom map out',''),mapReset:key('Reset map zoom',''),
    mapClear:key('Clear map marks','Delete'),mapModifier:key('Append route modifier','AltLeft'),
    expandMap:key('Enlarge minimap','KeyN'),ping:key('Quick mark','Mouse1'),
    trainingHelper:key('Training helper','Comma'),bench:key('Range bench','KeyI'),scores:key('Scoreboard','KeyP'),next:key('Next player','KeyN'),previous:key('Previous player','KeyK'),pause:key('Pause / Settings','Escape')
  }
}
export type Key=keyof ReturnType<typeof defaults>
export type InputMode=boolean|'inventory'|'map'
const inventoryMovement:Key[]=['forward','back','left','right','walk','sprint','crouch','prone']
export const keys=Object.keys(defaults()) as Key[]
const flags=['invertX','invertY','autoPickup','aa','post','showCompass','showFeed','showMap','showFps','adaptiveResolution'] as const
export type Flag=typeof flags[number]
export const shadowLevels=['off','low','medium','high'] as const
export type ShadowLevel=typeof shadowLevels[number]
export const ranges={
  general:['General',5,240,100], vertical:['Vertical',10,200,100],shoulder:['Shoulder',5,200,76],ads:['ADS',5,200,60],
  zoom2:['2x optic',5,200,90],zoom3:['3x optic',5,200,85],zoom4:['4x optic',5,200,80],zoom6:['6x optic',5,200,70],zoom8:['8x optic',5,200,60],
  fpp:['FPP field of view',50,100,76],tpp:['TPP field of view',50,100,69],
  scale:['Resolution (%)',40,150,100],distance:['View distance',80,850,450],volume:['Master volume',0,100,68],
  effectsVolume:['Sound effects',0,100,100],ambientVolume:['Environment',0,100,100]
} as const
export type Range=keyof typeof ranges
export const cameraSides=['follow','right','left','lastPeek','lastAim'] as const
export type CameraSide=typeof cameraSides[number]
export const aimStyles=['separate','tapADS','tapShoulder'] as const
export type AimStyle=typeof aimStyles[number]
export const defaultAim: AimStyle='tapADS'
export const holdMs=190
type WheelKind='cycle'|'healWheel'
export const wheelItems=(kind:WheelKind):readonly string[]=>kind==='healWheel'?MEDICINE_IDS:throwables
export const wheelAvailable=(p:Player,kind:WheelKind,id:string,car?:Car,steer=0)=>
  kind==='healWheel'?canUseMedicine(p,id,car,steer):!!p.bag[id]
const canOpenWheel=(p:Player|undefined,kind:WheelKind):p is Player=>
  !!p?.alive&&!p.down&&!p.launched&&(p.motion==='ground'||p.motion==='air'||
    kind==='healWheel'&&p.motion==='drive'&&!!p.car)
export function preferences(){
  return {bind:defaults(),values:Object.fromEntries(Object.entries(ranges).map(([k,v])=>[k,v[3]])) as Record<Range,number>,
    diveVersion:1,frameLimit:defaultFrameLimit as FrameLimit,adaptiveResolution:false,motion:'system' as MotionMode,
    cameraSide:'follow' as CameraSide,
    invertX:false,invertY:false,autoPickup:false,showCompass:true,showFeed:true,showMap:true,showFps:true,aa:true,shadows:'medium' as ShadowLevel,post:true,aimStyle:defaultAim as AimStyle,aimVersion:2,quality:'medium' as 'low'|'medium'|'high'}
}
export type Prefs=ReturnType<typeof preferences>
export function mapRouteModifier(p:Prefs,e:Pick<MouseEvent,'altKey'|'shiftKey'|'ctrlKey'|'metaKey'>){
  return p.bind.mapModifier.keys.some(code=>code.startsWith('Alt')?e.altKey:
    code.startsWith('Shift')?e.shiftKey:code.startsWith('Control')?e.ctrlKey:code.startsWith('Meta')?e.metaKey:false)
}
const drivingKeys:Key[]=['brake','handbrake','engine']
const mapMovement:Key[]=[...inventoryMovement,...drivingKeys]
export const seatKeys:Key[]=['seat1','seat2','seat3','seat4']
const medicineBinding={useMed:'med',useAid:'aid',useBandage:'bandage',useDrink:'drink',usePain:'pain',useStim:'stim'} as const
const throwableBinding={selectFrag:'frag',selectSmoke:'smoke',selectFlash:'flash',selectFire:'fire',selectRift:'rift'} as const
const directThrowable=(k:Key):string|undefined=>Object.hasOwn(throwableBinding,k)?throwableBinding[k as keyof typeof throwableBinding]:undefined
const medical=(k:Key):string|undefined=>Object.hasOwn(medicineBinding,k)?medicineBinding[k as keyof typeof medicineBinding]:undefined
const isFocus=(p:Prefs,k:Key)=>k==='focus'||k==='sprint'&&!p.bind.focus.keys.some(Boolean)
export const keysWithFallback=(p:Prefs,k:Key,fallback:Key)=>p.bind[k].keys.some(Boolean)?p.bind[k].keys:p.bind[fallback].keys
const footKeys:Key[]=['jump','vault','prone','crouch','leanL','leanR','walk','dive']
const seatShared:Key[]=[...footKeys,'forward','back','left','right','slot1','slot2','slot3','slot4','slot5','sprint']
export const mapKeyboardKeys:Key[]=['mapClear','mapZoomIn','mapZoomOut','mapReset']
const mapOnly=(k:Key)=>mapKeyboardKeys.includes(k)
export const share=(a:Key,b:Key)=>a==='expandMap'&&b==='next'||a==='next'&&b==='expandMap'||
  a!==b&&(a==='mapModifier'||b==='mapModifier'||mapOnly(a)!==mapOnly(b)&&a!=='map'&&b!=='map')||
  a==='jump'&&b==='vault'||a==='vault'&&b==='jump'||
  seatKeys.includes(a)&&seatShared.includes(b)||seatKeys.includes(b)&&seatShared.includes(a)||
  drivingKeys.includes(a)&&footKeys.includes(b)||drivingKeys.includes(b)&&footKeys.includes(a)||
  a==='walk'&&b==='dive'||a==='dive'&&b==='walk'||
  a==='vault'&&b==='dive'||a==='dive'&&b==='vault'
export function assign(p:Prefs,k:Key,n:number,code:string){
  const conflicts:Key[]=[]
  if(code)for(const other of keys){
    if(share(k,other))continue
    const i=p.bind[other].keys.indexOf(code)
    if(i>=0&&(other!==k||i!==n)){
      conflicts.push(other)
      p.bind[other].keys[i]=''
    }
  }
  p.bind[k].keys[n]=code
  return conflicts
}
export function parsePrefs(raw:string,local=false){
  const p=preferences(),data=JSON.parse(raw)
  if(!data?.bind)throw Error('Invalid bindings')
  for(const k of flags)if(typeof data[k]==='boolean')p[k]=data[k]
  if(['low','medium','high'].includes(data.quality))p.quality=data.quality
  if(typeof data.shadows==='boolean')p.shadows=data.shadows?p.quality:'off'
  else if(shadowLevels.includes(data.shadows))p.shadows=data.shadows
  if(motionModes.includes(data.motion))p.motion=data.motion
  if(isFrameLimit(data.frameLimit))p.frameLimit=data.frameLimit
  if(cameraSides.includes(data.cameraSide))p.cameraSide=data.cameraSide
  if(aimStyles.includes(data.aimStyle))p.aimStyle=data.aimStyle
  for(const k of Object.keys(ranges) as Range[]){
    const n=data.values?.[k]
    if(Number.isFinite(n)) p.values[k]=Math.max(ranges[k][1],Math.min(ranges[k][2],n))
  }
  for(const k of keys){
    const rule=data.bind[k]
    if(!rule)continue
    const valid=seatKeys.includes(k)?/^(?:(?:Ctrl\+)?(?:Alt\+)?(?:Shift\+)?[a-zA-Z0-9]{1,26})?$/:/^[a-zA-Z0-9]{0,26}$/
    if(!Array.isArray(rule.keys)||rule.keys.length!==2||rule.keys.some((s:unknown)=>typeof s!=='string'||!valid.test(s)))throw Error('Invalid key')
    const allowed=p.bind[k].continuous?['toggle','hold','tap','double']:['tap','double']
    if(allowed.includes(rule.behavior))p.bind[k].behavior=rule.behavior
    const oldStockParking=local&&!data.bind.engine&&k==='handbrake'&&rule.keys[0]==='KeyZ'&&!rule.keys[1]&&rule.behavior==='tap'
    const parkingKey=oldStockParking&&keys.some(other=>other!==k&&!share(k,other)&&
      Array.isArray(data.bind[other]?.keys)&&data.bind[other].keys.includes('KeyJ'))?'':'KeyJ'
    const codes=oldStockParking?[parkingKey,'']:rule.keys
    codes.forEach((s:string,i:number)=>assign(p,k,i,s))
  }
  // Only migrate the original local default; leave imports and remaps intact.
  const {dive,walk}=p.bind
  if(local&&!data.diveVersion&&dive.keys[0]==='KeyJ'&&!dive.keys[1]&&dive.behavior==='hold'&&
    walk.keys.includes('ControlLeft'))dive.keys[0]='ControlLeft'
  // Upgrade only the previous stock mouse layout. Explicit imports and
  // profiles saved after choosing independent aiming keep that choice.
  const {ads,shoulder}=p.bind
  if(local&&!data.aimVersion&&p.aimStyle==='separate'&&
    ads.keys[0]==='Mouse2'&&!ads.keys[1]&&ads.behavior==='hold'&&
    shoulder.keys[0]==='Mouse3'&&!shoulder.keys[1]&&shoulder.behavior==='hold')p.aimStyle=defaultAim
  return p
}
export const short=(s:string)=>s.replace(/^Comma$/,',').replace(/^Equal$/,'=').replace(/\b(Key|Digit)(?=\w)/,'').replace('Left',' L').replace('Right',' R').replace('Mouse0','LMB').replace('Mouse1','MMB').replace('Mouse2','RMB').replace('Control','Ctrl').replace('Backquote','~ / `')||'-'
export const chord=(code:string,ctrl:boolean,alt:boolean,shift:boolean)=>
  (ctrl?'Ctrl+':'')+(alt?'Alt+':'')+(shift?'Shift+':'')+code
export class Controls{
  yaw=0;pitch=0;offsetX=0;offsetY=0;fpp=false
  stick={x:0,z:0}
  active=new Set<Key>()
  touchFreeLook=false
  private held=new Set<string>()
  private impulses=new Set<Key>()
  private last=new Map<Key,number>()
  private downAt=new Map<Key,number>()
  private queue:Action[]=[]
  private crouchEdges:(boolean|null)[]=[]
  private sprintEdges:boolean[]=[]
  seatRequest?:number
  private meleePress=false
  private autoRunning=false
  private sharedAim?:{code:string;start:number;tap:'ads'|'shoulder';hold:'ads'|'shoulder'}
  private following=''
  private seatFacing=0
  private driving=false
  private cycling=false
  piloting=false
  private wingTurn=0
  private canopyTap=0
  private lookGrace=0
  private heading=0
  commands:Command[]=[]
  player:()=>Player|undefined=()=>undefined
  vehicle:()=>Car|undefined=()=>undefined
  steeringInput(){return this.stick.x||Number(this.on('right'))-Number(this.on('left'))}
  wheelAvailable(p:Player,kind:WheelKind,id:string){
    return wheelAvailable(p,kind,id,this.vehicle(),this.steeringInput())
  }
  wheel?:{kind:WheelKind;code:string;start:number;x:number;y:number;index:number;latched?:boolean}
  waypoint:Input['waypoint']
  private marks:NonNullable<Input['tactical']>[]=[]
  // Multiple map clicks can land in the same frame, but a tick carries one.
  set tactical(mark:Input['tactical']){
    if(!mark)this.marks=[]
    else if(this.marks.length<32)this.marks.push(mark)
  }
  get tactical(){return this.marks[0]}
  ui:(k:Key)=>void=()=>{}
  constructor(public prefs:Prefs){}
  mapKey(code:string){
    return mapMovement.some(k=>this.prefs.bind[k].keys.includes(code))
  }
  inventoryKey(code:string){
    return inventoryMovement.some(k=>this.prefs.bind[k].keys.includes(code))
  }
  cancelTouch(k:Key){
    if(!this.held.delete('touch:'+k))return
    if(this.wheel?.code==='touch:'+k)this.wheel=undefined
    const binding=this.prefs.bind[k]
    if(binding.keys.some(code=>this.held.has(code)))return
    if(binding.behavior==='hold')this.active.delete(k)
    if(k==='sprint')this.sprintEdges=[]
    this.impulses.delete(k)
    if(k==='fire'&&this.player()?.task?.kind==='meleeThrow')this.queue.push('cancel')
    this.last.delete(k)
    this.downAt.delete(k)
  }
  clear(preserveStance=false,keepMovement:boolean|'map'=false){
    this.touchFreeLook=false
    const keep=keepMovement==='map'?mapMovement:inventoryMovement
    if(!preserveStance)this.tactical=undefined
    const stance=this.active.has('prone')?'prone':this.active.has('crouch')?'crouch':null
    // An overlay can capture mouseup. Preserve keyboard movement only, so
    // remapping throttle to a pointer button cannot leave it stuck down.
    for(const code of this.held){
      if(!keepMovement||keepMovement==='map'&&code.startsWith('Mouse')||
         !keep.some(k=>this.prefs.bind[k].keys.includes(code)))this.held.delete(code)
    }
    for(const k of this.active){
      const b=this.prefs.bind[k]
      if(!keepMovement||!keep.includes(k)||keepMovement==='map'&&b.behavior==='hold'&&!b.keys.some(code=>this.held.has(code)))this.active.delete(k)
    }
    if(preserveStance&&stance&&this.prefs.bind[stance].behavior!=='hold')this.active.add(stance)
    this.sharedAim=undefined
    this.wheel=undefined
    this.impulses.clear()
    this.meleePress=false
    this.autoRunning=false
    for(const k of this.last.keys())if(!keepMovement||!keep.includes(k))this.last.delete(k)
    for(const k of this.downAt.keys())if(!keepMovement||!keep.includes(k))this.downAt.delete(k)
    // A focus loss can clear a held button without opening an overlay.
    this.crouchEdges=[]
    this.sprintEdges=[]
    this.canopyTap=0
    this.queue=this.player()?.task?.kind==='meleeThrow'?['cancel']:[]
    this.seatRequest=undefined
    this.stick.x=this.stick.z=0
    this.offsetX=this.offsetY=0
  }
  private markSprint(active:boolean){
    const p=this.player()
    if(p?.motion==='ground'&&!p.car&&!this.piloting&&this.sprintEdges.length<6)this.sprintEdges.push(active)
  }
  private toggle(k:Key){
    if(this.active.delete(k)){
      if(k==='sprint')this.markSprint(false)
      return
    }
    if(k==='sprint')this.markSprint(true)
    if(k==='crouch'||k==='prone')this.active.delete(k==='crouch'?'prone':'crouch')
    if(k==='shoulder'||k==='ads')this.active.delete(k==='shoulder'?'ads':'shoulder')
    this.active.add(k)
  }
  private dualAim(code:string,down:boolean,t:number){
    if(down&&!this.sharedAim){
      const ads=this.prefs.aimStyle==='tapADS'
      this.sharedAim={code,start:t,tap:ads?'ads':'shoulder',hold:ads?'shoulder':'ads'}
    }else if(!down&&this.sharedAim?.code===code){
      const {start,tap,hold}=this.sharedAim
      this.sharedAim=undefined
      this.active.delete(hold)
      if(t-start<holdMs)this.toggle(tap)
      else this.active.delete(tap)
    }
  }
  private selectWheel(t:number,click=false){
    const wheel=this.wheel,p=this.player()
    this.wheel=undefined
    if(!wheel||!canOpenWheel(p,wheel.kind))return
    // A tap opens the menu, never spends an item. A touch hold has
    // already passed the threshold before opening the wheel.
    const tap=!click&&t-wheel.start<holdMs
    if(wheel.kind==='healWheel'&&tap&&!wheel.code.startsWith('touch:')){
      this.wheel={...wheel,latched:true}
      return
    }
    const id=wheelItems(wheel.kind)[wheel.index]
    if(id&&this.wheelAvailable(p,wheel.kind,id)){
      this.commands.push({op:wheel.kind==='healWheel'?'use':'equip',id})
    }else if(wheel.kind==='cycle'&&!id&&tap)this.queue.push('cycle')
  }
  private scrollWheel(step:number){
    const wheel=this.wheel,p=this.player()
    if(!wheel||!p)return
    const ids=wheelItems(wheel.kind),n=ids.length
    const initial=wheel.kind==='cycle'?ids.indexOf(p.throwable):step>0?-1:0
    const start=wheel.index>=0?wheel.index:initial
    for(let i=1;i<=n;i++){
      const index=(start+i*step+n)%n
      if(this.wheelAvailable(p,wheel.kind,ids[index])){
        wheel.index=index
        wheel.x=40*Math.sin(index*2*Math.PI/n)
        wheel.y=-40*Math.cos(index*2*Math.PI/n)
        return
      }
    }
  }
  route(code:string,down:boolean,t=performance.now(),modified?:string,movingOnMap=false){
    if(!code||this.held.has(code)===down)return
    if(down)this.held.add(code)
    else this.held.delete(code)
    // Only the control that opened a wheel may confirm it on release.
    if(!down&&this.wheel?.code===code)this.selectWheel(t)
    if(this.wheel&&down){
      if(code==='WheelDown'||code==='WheelUp'){this.scrollWheel(code==='WheelUp'?-1:1);return}
      if(code==='Mouse0'||code==='touch:fire'){this.selectWheel(t,true);return}
      if(code==='Escape'||code==='Mouse2'||this.prefs.bind.cancel.keys.includes(code)||
        this.prefs.bind.pause.keys.includes(code)||this.wheel.latched&&this.prefs.bind.healWheel.keys.includes(code)){
        this.wheel=undefined
        return
      }
    }
    const current=this.player(),swimming=current?.motion==='swim'
    const aboard=!!this.following||!!current?.car
    const mod=(key:string)=>this.held.has(key+'Left')||this.held.has(key+'Right')
    const combination=modified??chord(code,mod('Control'),mod('Alt'),mod('Shift'))
    const directSeat=aboard&&down&&!movingOnMap?seatKeys.find(k=>this.prefs.bind[k].keys.includes(combination))??
      seatKeys.find(k=>this.prefs.bind[k].keys.includes(code)):undefined
    // Complete an explicit Shift+drive chord in either key order. This
    // supports returning to the driver seat without releasing movement.
    const shiftEdge=down&&aboard&&!movingOnMap&&(code==='ShiftLeft'||code==='ShiftRight')
    const forward=shiftEdge?this.prefs.bind.forward.keys.filter(k=>this.held.has(k)):[]
    const back=shiftEdge?this.prefs.bind.back.keys.filter(k=>this.held.has(k)):[]
    const direction=forward.length&&!back.length?forward:back.length&&!forward.length?back:[]
    const seat=directSeat??(shiftEdge&&direction.some(k=>this.prefs.bind.seat1.keys.includes(chord(k,mod('Control'),mod('Alt'),true)))?'seat1':undefined)
    for(const k of keys){
      if(['mapClear','mapModifier','mapZoomIn','mapZoomOut','mapReset','focus','throttleUp','throttleDown'].includes(k))continue
      if(movingOnMap&&!mapMovement.includes(k))continue
      const b=this.prefs.bind[k]
      if(seatKeys.includes(k)){
        if(k!==seat)continue
      }else if(!b.keys.includes(code)&&code!=='touch:'+k)continue
      if(seat&&k!==seat&&!['forward','back','left','right','sprint'].includes(k))continue
      if(down&&this.piloting&&(k==='walk'||k==='sprint'))continue
      // A bicycle uses the configured jump edge, not the car brake that
      // normally shares Space. A dedicated brake binding remains usable.
      if(down&&this.cycling&&k==='brake'&&this.prefs.bind.jump.keys.includes(code))continue
      if(down&&this.following&&footKeys.includes(k)&&!(this.cycling&&k==='jump'))continue
      if(down&&!this.driving&&drivingKeys.includes(k))continue
      if(down&&(k==='walk'&&swimming || k==='dive'&&!swimming&&(current||code!=='touch:dive')))continue
      // The optional PC preset shares Ctrl for climbing and swimming.
      // The swimming action takes precedence when both use this key.
      if(down&&(swimming||current?.motion==='fall'||current?.motion==='chute')&&k==='vault'&&
        this.prefs.bind.dive.keys.includes(code)&&this.prefs.bind.vault.keys.includes(code))continue
      if(!down&&!this.downAt.has(k)&&!this.sharedAim)continue
      if(down&&(k==='forward'||k==='back'))this.autoRunning=false
      if(k==='fire'&&down)this.meleePress=false
      if(k==='ads'){
        const p=this.player()
        if(p&&serviceTool(p.slots[p.slot])){
          if(down&&p.alive&&!p.down&&!p.car&&!p.launched&&p.motion==='ground'&&(!p.task||p.task.kind==='repair'))this.queue.push('repair')
          continue
        }
        if(p?.slots[p.slot]?.id==='orb'){
          if(down&&p.alive&&!p.down&&!p.car&&!p.launched&&p.motion==='ground'&&!p.task)this.queue.push('mode')
          this.sharedAim=undefined
          this.downAt.delete(k)
          this.active.delete('ads')
          this.active.delete('shoulder')
          continue
        }
        if(p&&(p.slot===0||p.slot===4)){
          if(down&&p.alive&&!p.down&&!p.car&&!p.launched){
            if(!p.slot&&!p.task&&(p.motion==='ground'||p.motion==='air'&&p.jumping&&!p.chuteReleased))this.queue.push('kick')
            if(p.slot===4&&p.motion==='ground'&&p.slots[4]&&(!p.task||p.task.kind==='meleeThrow'))this.queue.push('readyThrow')
          }
          continue
        }
      }
      if(k==='ads'&&this.player()?.slot===5){
        if(down)this.queue.push('toss')
        this.sharedAim=undefined
        this.downAt.delete(k)
        continue
      }
      if(k==='ads'&&this.prefs.aimStyle!=='separate'&&!code.startsWith('touch:')){
        this.dualAim(code,down,t)
        continue
      }
      // Scope focus follows physical key-down, never the run toggle. Do not
      // leave sprint toggled on after releasing a focus-only press.
      if(down&&isFocus(this.prefs,k)&&b.behavior!=='hold'&&this.on('ads')&&this.player()?.motion==='ground')continue
      const toggled=b.behavior==='toggle'||b.behavior==='double'
      if(!down){
        if(b.behavior==='hold'){
          if(this.held.has('touch:'+k)||b.keys.some(c=>this.held.has(c)))continue
          if(this.active.delete(k)&&k==='sprint')this.markSprint(false)
        }
        if(b.behavior==='tap'&&b.continuous&&t-(this.downAt.get(k)??-Infinity)<230){
          if(k==='fire'||k==='forward'||k==='left'||k==='right'||k==='back')this.impulses.add(k)
          else this.toggle(k)
          if(k==='crouch'){this.queue.push('crouchPress');this.crouchEdges.push(this.on(k))}
        }
        this.downAt.delete(k)
        continue
      }
      this.downAt.set(k,t)
      if(b.behavior==='double'&&code!=='touch:healWheel'&&code!=='touch:trainingHelper'){
        const last=this.last.get(k)??-Infinity
        this.last.set(k,t)
        if(t-last>280)continue
        this.last.delete(k)
      }
      if(k===seat){
        this.seatRequest=seatKeys.indexOf(k)
        this.downAt.delete(k)
      }else if(k==='cycle'||k==='healWheel'){
        const p=this.player()
        if(!this.wheel&&canOpenWheel(p,k)){
          this.wheel={kind:k,code,start:t,x:0,y:0,index:-1}
        }
      }else if(b.continuous){
        if(toggled)this.toggle(k)
        if(k==='crouch'&&b.behavior!=='tap'){
          this.queue.push('crouchPress')
          this.crouchEdges.push(toggled?this.on(k):null)
        }
        if(b.behavior==='hold'){
          if(!this.active.has(k))this.toggle(k)
          if(k==='fire'||k==='forward'&&!movingOnMap||k==='back'&&this.cycling||k==='brake'||code.startsWith('Wheel'))this.impulses.add(k)
          if(current?.alive&&current.motion==='chute'&&(k==='left'||k==='right')){
            // Preserve the most recent physical direction, even if it was
            // tapped and released between two 30 Hz simulation samples.
            this.canopyTap=k==='right'?1:-1
          }
        }
      }else if(k==='autoRun'){
        if(current?.alive&&!current.down&&!current.car&&current.motion==='ground')this.autoRunning=!this.autoRunning
      }else if(k==='pov')this.fpp=!this.fpp
      else if(k==='ping'){
        if(!this.wheel&&this.player()?.alive)this.tactical={op:'ping'}
      }
      else if(['inventory','trainingHelper','bench','map','expandMap','scores','pause','next','previous','mute'].includes(k))this.ui(k)
      else {
        const item=medical(k)
        const throwable=directThrowable(k)
        if(item){const p=this.player();if(p&&this.wheelAvailable(p,'healWheel',item))this.commands.push({op:'use',id:item})}
        else if(throwable){if(this.player()?.bag[throwable])this.commands.push({op:'equip',id:throwable})}
        else this.queue.push(k as Action)
      }
    }
  }
  on(k:Key){return (k==='free'&&this.touchFreeLook)||this.active.has(k)||this.impulses.has(k)}
  landWing(turn:number){
    this.yaw+=turn
    this.wingTurn=0
  }
  followWing(p:Player){
    // The turn is relative to mouse heading in flight. Hand it back to the
    // mouse once at touchdown, before sampling any further ground inputs.
    if(!p.wing&&this.wingTurn)this.landWing(this.wingTurn)
    this.wingTurn=p.wing?.turn??0
  }
  follow(car:Car|undefined,dt:number,seat=0){
    this.driving=!!car&&!seat
    const bike=this.driving&&car?.kind==='bike'
    if(bike!==this.cycling)this.queue=this.queue.filter(a=>a!=='jump')
    this.cycling=bike
    const pilot=this.driving&&car?.kind==='glider'&&!car.flooded
    if(this.piloting!==pilot){
      this.cancelTouch('sprint')
      this.cancelTouch('walk')
    }
    this.piloting=pilot
    if(!this.driving){
      this.active.delete('brake')
      this.impulses.delete('brake')
    }
    if(!car){
      this.following=''
      return
    }
    const facing=seatMount(seat,car.kind).facing
    if(car.id!==this.following||facing!==this.seatFacing){
      this.following=car.id
      this.seatFacing=facing
      this.heading=car.yaw
      this.yaw=car.yaw+facing
      this.pitch=0
      this.lookGrace=0
    }
    const turn=car.yaw-this.heading
    this.heading=car.yaw
    this.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))
    this.lookGrace=Math.max(0,this.lookGrace-dt)
    if(seat>0){
      if(this.on('ads')||this.on('shoulder')){
        this.pitch=Math.max(-.94,Math.min(1.05,this.pitch))
      }
      return
    }
    if(this.lookGrace>0||Math.abs(car.speed)<.75||this.on('free'))return
    const diff=car.yaw-this.yaw
    const factor=1-Math.exp(-dt*4)
    this.yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*factor
    this.pitch*=1-factor
  }
  look(x:number,y:number,zoom:number){
    if(this.wheel){
      const w=this.wheel,n=wheelItems(w.kind).length
      const scale=Math.max(1,Math.hypot(w.x+x,w.y+y)/85)
      w.x=(w.x+x)/scale
      w.y=(w.y+y)/scale
      w.index=Math.hypot(w.x,w.y)<14?-1:(Math.round(Math.atan2(w.x,-w.y)*n/(2*Math.PI))+n)%n
      return
    }
    const p=this.prefs,v=p.values
    // A dialled-down lens retains its own sensitivity. The live zoom
    // still scales movement; intermediate 5×/7× steps have no separate lens.
    const player=this.player()
    const lens=zoomRange(player?.slots[player.slot])?.max??(zoom>6?8:zoom>4?6:Math.round(zoom))
    const scale=zoom>=2?(v[('zoom'+lens) as Range]??100)/100:1
    const factor=this.on('ads')?v.ads*scale/focusZoom(player,zoom):this.on('shoulder')?v.shoulder:100
    const speed=.0023*v.general*.01*factor*.01
    const dx=x*speed*(p.invertX?-1:1),dy=y*speed*(p.invertY?1:-1)*v.vertical*.01
    if(this.on('free')){
      this.offsetX+=dx
      this.offsetY=Math.max(-1.4,Math.min(1.4,this.offsetY+dy))
    }else{
      if(this.following&&(x||y))this.lookGrace=1.16
      this.yaw+=dx
      this.pitch=Math.max(-1.49,Math.min(1.49,this.pitch+dy))
    }
  }
  // A held brake can precede the seat-change edge. Passengers do not
  // brake the car, but don't lose their held key once they take the wheel.
  private heldBrake(cycling=false){
    const brake=this.prefs.bind.brake
    return brake.behavior==='hold'&&(this.held.has('touch:brake')||
      brake.keys.some(code=>this.held.has(code)&&(!cycling||!this.prefs.bind.jump.keys.includes(code))))
  }
  // Continuous inputs can be read between ticks without consuming a press.
  movement(paused:InputMode=false):Input{
    const i=neutral()
    const current=this.player(),swimming=current?.motion==='swim'
    if(current&&!swimming){
      this.active.delete('dive')
      this.downAt.delete('dive')
      this.last.delete('dive')
    }
    i.yaw=this.yaw
    i.pitch=this.pitch
    i.crouch=this.on('crouch')
    i.prone=this.on('prone')
    if(paused!==true){
      i.moveX=this.steeringInput()
      if(current&&(!current.alive||current.down||current.car||current.motion==='swim'||
        current.motion==='plane'||current.motion==='fall'||current.motion==='chute'))this.autoRunning=false
      i.moveZ=this.stick.z||Number(this.on('forward')||this.autoRunning)-Number(this.on('back'))
      if(this.cycling&&this.on('back'))i.moveZ=-1
      i.sprint=this.on('sprint')
      // A toggle or touch auto-run is not a held key. Keep the physical
      // signal even outside ADS, so closing the sight cannot reset fatigue.
      const pressed=keysWithFallback(this.prefs,'focus','sprint').some(code=>this.held.has(code))
      if(pressed||i.sprint||this.prefs.bind.focus.keys.some(Boolean))i.focusKey=pressed
      // Ctrl can be climb on foot, dive in water, and the existing slow
      // input in the air. Sharing it in the preset need not lose the last.
      const air=current?.motion==='fall'||current?.motion==='chute'
      const sharedAirSlow=air&&this.prefs.bind.vault.keys.some(code=>
        this.prefs.bind.dive.keys.includes(code)&&this.held.has(code))
      i.walk=!swimming&&(this.on('walk')||sharedAirSlow)
      if(this.piloting){
        // Adjust the lever only while physically held, not from a stored
        // sprint/walk toggle, a joystick auto-run or an old footstep.
        i.sprint=this.held.has('touch:sprint')||keysWithFallback(this.prefs,'throttleUp','sprint').some(code=>this.held.has(code))
        i.walk=this.held.has('touch:walk')||keysWithFallback(this.prefs,'throttleDown','walk').some(code=>this.held.has(code))
      }
    }
    if(!paused){
      i.lean=Number(this.on('leanR'))-Number(this.on('leanL'))
      i.dive=(swimming||!current)&&this.on('dive')
    }
    if((!paused||paused==='map')&&this.driving&&(this.on('brake')||this.heldBrake(this.cycling)))i.brake=true
    return i
  }
  sample(paused:InputMode=false,t=performance.now()):Input{
    const i=this.movement(paused)
    const p=this.player()
    if(paused!==true&&p?.alive&&p.motion==='chute'&&!this.stick.x&&this.canopyTap)
      i.moveX=this.canopyTap
    this.canopyTap=0
    if(this.wheel&&(paused||!canOpenWheel(p,this.wheel.kind)))this.wheel=undefined
    const held=p?.slots[p.slot]
    if(p&&held&&needsCycle(held.id)&&p.cooldown>0&&(!p.scopeHold||!this.on('fire'))){
      this.active.delete('ads')
      if(this.sharedAim?.hold==='ads')this.sharedAim=undefined
    }
    if(p&&(p.slot===5||p.slot===0||p.slot===4||serviceTool(held)||held?.id==='orb')){
      this.sharedAim=undefined
      this.active.delete('ads')
      this.active.delete('shoulder')
    }
    i.commands=this.commands.splice(0)
    if(this.marks.length)i.tactical=this.marks.shift()
    if(this.waypoint!==undefined){
      i.waypoint=this.waypoint
      this.waypoint=undefined
    }
    if(!paused&&p?.motion==='ground'&&!p.car&&!this.piloting&&this.sprintEdges.length){
      i.sprint=this.sprintEdges.shift()!
      if(i.sprint)i.focusKey??=false
    }else this.sprintEdges=[]
    if(!paused||paused==='inventory')i.autoPickup=this.prefs.autoPickup
    if(paused==='map'&&this.driving){
      for(const action of ['handbrake','engine'] as const)if(this.queue.includes(action))i.actions.push(action)
    }
    if(paused==='inventory'||paused==='map'){this.queue=[];this.crouchEdges=[]}
    if(paused&&(p?.task?.kind==='cook'&&p.task.held||p?.task?.kind==='meleeThrow'))i.actions.push('cancel')
    if(!paused){
      if(this.sharedAim&&t-this.sharedAim.start>=holdMs){
        this.active.delete(this.sharedAim.tap)
        this.active.add(this.sharedAim.hold)
      }
      i.actions=this.queue.splice(0)
      if(this.wheel&&p?.task?.kind==='meleeThrow')i.actions.push('cancel')
      if(this.seatRequest!==undefined){
        i.seatRequest=this.seatRequest
        if(i.seatRequest===0&&!this.driving&&this.vehicle()?.kind!=='bike'&&this.heldBrake())i.brake=true
        this.seatRequest=undefined
      }
      // Send distinct presses on separate ticks even if they arrived in one render frame.
      for(const edge of ['crouchPress','holster','handbrake','engine','readyThrow','repair','mode'] as const){
        const duplicate=i.actions.indexOf(edge,i.actions.indexOf(edge)+1)
        if(duplicate!==-1){
          this.queue.push(...i.actions.splice(duplicate))
        }
      }
      // Preserve the posture at a toggle edge, not merely the final
      // keyboard state when two presses arrive in the same render frame.
      if(i.actions.includes('crouchPress')){
        const crouch=this.crouchEdges.shift()
        if(crouch!=null&&!i.prone)i.crouch=crouch
      }
      i.aim=this.on('ads')?'ads':this.on('shoulder')?'shoulder':'hip'
      i.fire=this.on('fire')
      // A held swing cannot turn into automatic fire on the next draw.
      if(!i.fire)this.meleePress=false
      else if(p&&(p.slot===0||p.slot===4))this.meleePress=true
      else if(this.meleePress)i.fire=false
    }
    this.impulses.clear()
    return i
  }
}
