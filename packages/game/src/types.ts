export type Mode = 'br' | 'tdm' | 'ffa' | 'training'
export type Arena = 'switchyard'|'foundry'|'duel'
export type BrMap = 'br'|'sanhok'
export type MapId = BrMap|'training'|'tdm'|'foundry'
export const isBrMap=(map:unknown):map is BrMap=>map==='br'||map==='sanhok'
export const isBrTeamSize=(size:unknown):size is 1|2|4=>size===1||size===2||size===4
export type Config = {mode:Mode; arena?:Arena; brMap?:BrMap; teamSize:number; bots:boolean; difficulty:'easy'|'normal'|'hard'; seed:number}
// Sessions created before arena selection use the original 'tdm' world key.
export const isArena=(mode:Mode):mode is 'tdm'|'ffa'=>mode==='tdm'||mode==='ffa'
export const ARENA_CAPACITY=10
// Both islands use the same roster. A human replaces one bot, not a whole squad.
export const BR_CAPACITY=100
// Browser hosting limits connections, not the number of simulated players.
export const HOSTED_SEATS=4
export const isDuel=(config:Config)=>config.mode==='ffa'&&config.arena==='duel'
export const duelObserver=(config:Config,seat:number)=>isDuel(config)&&seat>=2
// Older saves and room packets omit brMap and select the first island.
// A map changes geometry only: both islands use the same BR rules.
export function mapId(config:Config):MapId{
  if(config.mode==='br')return config.brMap==='sanhok'?'sanhok':'br'
  if(isDuel(config))return 'training'
  return isArena(config.mode)?config.arena==='foundry'?'foundry':'tdm':config.mode
}
export const mapNames:Record<MapId,string>={br:'Erangel',sanhok:'Sanhok',training:'Breakwater',tdm:'Switchyard',foundry:'Foundry'}
export type Point = { x:number; z:number }
export type Vec = Point & { y:number }
export type Box = Vec & {id:string; w:number; h:number; d:number; kind:string} // center X,Z, bottom Y; full dimensions
export type World = {radius:number; boxes:Box[]; spawns:Point[]; loot:Point[]; vehicles:Point[]; places:(Point & {name:string})[]; landmarks?:(Point & {name:string})[]}
export type Action = 'jump'|'vault'|'crouchPress'|'interact'|'reload'|'mode'|'seat'|'handbrake'|'engine'|'holster'|'slot1'|'slot2'|'slot3'|'slot4'|'slot5'|'cycle'|'toss'|'cancel'|'heal'|'boost'|'zoomIn'|'zoomOut'|'kick'|'readyThrow'|'repair'
export type PickupMethod = 'key'|'drag'|'menu'
export type TrainingKit = {primary:string;secondary:string;sidearm:string;helmet:number;armor:number;pack:number}
export type Command = {op:'take'|'drop'|'use'|'equip'|'detach'|'loadout'|'swap'|'transfer'|'practice'; id:string; count?:number; slot?:number; from?:number; pack?:boolean; pickup?:PickupMethod; trunk?:string; kit?:TrainingKit}
export const MAX_WAYPOINTS=4
export type TacticalInput = {op:'ping'}|{op:'clear'}|({op:'marker'|'waypoint'} & Point)
export type TacticalPing = Vec & {
  kind:'enemy'|'loot'|'location'
  expiresAt:number
  item?:string
  lootId?:string // loose stack only; opponent pings never contain an actor ID
}
export type SquadTactics = {path:Point[];ping?:TacticalPing;loot?:TacticalPing}
export type Input = {
  tactical?:TacticalInput
  waypoint?:Point|null
  seatRequest?:number
  brake?:boolean
  movementGap?:true // Server-generated idle sample, never accepted from a client.
  focusKey?:boolean // Physical sprint binding, independent of run toggles.
  yaw:number; pitch:number; moveX:number; moveZ:number; // positive X right, Z forward
  aim:'hip'|'shoulder'|'ads'; lean:number; fire:boolean; sprint:boolean; walk:boolean;
  crouch:boolean; prone:boolean; dive:boolean; autoPickup:boolean;
  actions:Action[]; commands:Command[]; lag?:number
}
export const neutral = ():Input=>({yaw:0,pitch:0,moveX:0,moveZ:0,aim:'hip',lean:0,fire:false,sprint:false,walk:false,crouch:false,prone:false,dive:false,autoPickup:false,actions:[],commands:[]})
export type Weapon = {id:string; ammo:number; mode:string; mods:string[]; stowedCooldown?:number;uses?:number;tireHp?:number}
export type Gear = {level:number;hp:number}
export type StartingGear = {
  secondary:string; helmet:number; armor:number; pack:number; throwables:Record<string,number>
  medicines?:Record<string,number> // Missing on older local presets and packets.
}
export type StartingKit = StartingGear & {primary:string}
// Optional metadata travels with the existing pre-match packet, not with equipment resets.
export type Appearance = 'male'|'female'
export type MatchKit = StartingKit & {appearance?:Appearance}
export type Task = {
  kind:string; time:number; duration:number; target?:string // remaining and total seconds
  fromSlot?:number; stow?:number // switch animation
  service?:{part:'armor'|'helmet'|'vehicle'|'removeTire'|'installTire';hp:number;max:number;at:Vec;origin:Vec;
    wheel?:number;wheels?:string;spare?:number;facing?:number}
  queuedReload?:{slot:number;id:string} // valid only for this draw
  empty?:boolean; rounds?:number // initial reload state, progressive count
  armed?:boolean; held?:boolean // independent countdown and primary-button states
}
export type Player = Vec & {
  appearance?:Appearance // Cosmetic only. Older snapshots use the original silhouette.
  id:string; name:string; bot:boolean; team:number; hp:number; boost:number; helmet:Gear; armor:Gear; pack:number;
  alive:boolean; down:boolean; kills:number; deaths:number; damage:number; respawn:number; protection:number;
  revives:number; eliminatedAt?:number; eliminatedBy?:string; placement?:number;
  yaw:number; pitch:number; vx:number; vy:number; vz:number; stance:'stand'|'crouch'|'prone'; sprint:boolean;
  motion:'plane'|'fall'|'chute'|'ground'|'air'|'vault'|'swim'|'drive'; lean:number; aim:Input['aim']; zoom:number;
  deploy?:number // 0..1 canopy inflation, present only while parachuting
  emergencyChute?:true // unlocked for this fall, through inflation until landing or cutting
  chuteReleased?:true // detached descent; keep the landing event even for a soft touchdown
  wing?:{turn:number;bank:number;swing:number;rate:number;trim:number;load?:number}
  task:Task|null; car:string; seat:number; bag:Record<string,number>; slots:(Weapon|null)[]; slot:number; // 1-based, slots[1] = primary, slot 0 holster
  seatReturn?:{car:string;left:number[]} // seconds per vacated seat for this rider
  holsteredSlot?:number
  melee?:{id:typeof import('./items.js').MELEE_IDS[number]|'punch'|'kick';time:number;duration:number;side?:'left'|'right';airborne?:true}
  nextPunch?:'left'|'right'
  wallPose?:1|-1
  throwable:string; lowToss:boolean; loadout:string; loadoutMods?:string[]; flash:number; recoil:number; cooldown:number;
  startingGear?:StartingGear
  burn?:number; burnOwner?:string; ringing?:number; shock?:number
  drift:number; chain:number; sinceShot:number
  trigger?:boolean; scopeHold?:boolean; burst?:number; air?:number; knockedBy?:string;
  mantle?:{from:Vec;to:Vec;top:number;drop?:true}
  jumping?:true // voluntary jump, never a launch, a ledge fall or a cut parachute
  launched?:number
  focus?:{left:number;locked:boolean;holding:boolean;blend:number;time:number}
  impactCar?:string
  stanceShift?:number
  sprintStop?:number
  crouchWindow?:number
  crouchCarry?:number
  stanceTransition?:import('./stance.js').StanceTransition
  stanceVisual?:import('./stance.js').StanceSample // renderer sample only
  pickupAt?:number
  trainingTour?:import('./trainingTour.js').TrainingTour
  zoneExposure?:number // uninterrupted seconds outside the BR safe zone
}
export type Loot = Vec & {id:string;item:string;count:number;container?:string;weapon?:Weapon;hp?:number}
export type Car = Vec & {
  launch?:{driver:string;held:number;elapsed?:number} // stationary pre-load and one release pulse
  rowing?:number; strokes?:import('./raft.js').Stroke[]
  power?:number; airborne?:boolean; climb?:number // motor glider: lever, flight mode, vertical motion
  pedaling?:boolean; cadence?:number // bicycle drive state for replay
  bikeHop?:number; bikeJumpHeld?:boolean // seconds through flight + recovery; fresh edges only
  flooded?:boolean
  trunk?:Loot[]; trunkSequence?:number
  rollAssist?:1|-1 // held forward/reverse recovery input during a road rollover
  fuel?:number // percent
  missingTires?:number // bit set for each vacant hub, not a flat
  tires?:import('./tires.js').Tires // FL, FR, RL, RR; older snapshots start intact
  kind?:import('./vehicles.js').VehicleType
  id:string; yaw:number; speed:number; hp:number; pitch?:number; roll?:number; steer?:number
  ignitionHold?:number; ignitionDriver?:string; ignitionNeedsRelease?:boolean
  handbrake?:boolean; engineOff?:boolean; recovering?:boolean; crestBrake?:number; boosting?:boolean; flip?:number; tiltTime?:number; contacts?:string[]
}
export type Projectile = Vec & {kind:string; owner:string; vx:number; vy:number; vz:number; time:number;lag?:number;travel?:number;low?:boolean;landed?:boolean;thrown?:true;mistPod?:true;mistStart?:Vec}
export type Area = Vec & {kind:string; owner:string; radius:number;time:number;wood?:boolean;gaps?:import('./smoke.js').SmokeGap[];mist?:'near'|'first'|'second'}
export type HitZone='head'|'chest'|'abdomen'|'arm'|'leg'
export type Effect = Vec & {id:number; kind:string; owner:string; time:number; target?:string; item?:string; end?:Vec; value?:number;zone?:HitZone;travel?:number;aimX?:number;aimY?:number;surface?:string} // time = s.time at event
export type TerrainCut=Point & {radius:number;depth:number}
export type State = {
  // Display-only snapshot of the dedicated room, never an authority flag.
  sandbox?:{flying:string[];counts:{vehicle:number;weapon:number;npc:number}}
  terrainCuts?:TerrainCut[]
  flight:import('./flight.js').Flight
  markers:Record<string,Point>
  tactics:Record<string,SquadTactics>
  endReason?:'score'|'time'|'survival'|'forfeit'
  matchId:string;
  config:Config; time:number; remaining:number; phase:'countdown'|'playing'|'over'; winner:number|null;
  players:Player[]; scores:number[]; zone:Point & {radius:number}; loot:Loot[]; cars:Car[]; doors:Record<string,boolean>;
  projectiles:Projectile[]; areas:Area[]; events:Effect[]; plane:Vec; burntDoors?:Record<string,boolean>
}
