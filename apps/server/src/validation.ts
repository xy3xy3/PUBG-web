import { isArena, isBrMap, isBrTeamSize, neutral, validTrainingKit, type Action, type Config, type Command, type Input } from '@rift/game'

const actions: Action[] = [
  'jump','vault','interact','reload','mode','seat','holster','slot1','slot2','slot3','slot4',
  'slot5','cycle','toss','cancel','heal','boost','zoomIn','zoomOut','crouchPress','handbrake','engine','kick','readyThrow','repair'
]
const operations: Command['op'][] = ['take','drop','use','equip','detach','loadout','swap','transfer','practice']

// Match the dedicated server's uniform seed range [1, 2^30).
function matchSeed() {
  const word = new Uint32Array(1)
  let seed: number
  do { seed = crypto.getRandomValues(word)[0] >>> 2 } while (!seed)
  return seed
}

export function parseConfig(c: Config): Config | null {
  if (!c || !['br','tdm','ffa','training'].includes(c.mode)) return null
  if (c.mode==='br' && (!isBrTeamSize(c.teamSize) || c.brMap!==undefined&&!isBrMap(c.brMap))) return null
  if (c.arena==='duel') return c.mode==='ffa' && c.bots===false
    ? {mode:'ffa',arena:'duel',teamSize:1,bots:false,difficulty:'normal',seed:matchSeed()}
    : null
  if (isArena(c.mode) && c.arena!==undefined && c.arena!=='switchyard' && c.arena!=='foundry') return null
  return {
    mode: c.mode,
    arena: isArena(c.mode) ? c.arena ?? 'switchyard' : undefined,
    brMap: c.mode === 'br' ? c.brMap ?? 'br' : undefined,
    teamSize: c.mode === 'tdm' ? 5 : c.mode === 'br' ? c.teamSize : 1,
    bots: c.bots === true,
    difficulty: ['easy','normal','hard'].includes(c.difficulty) ? c.difficulty : 'normal',
    seed: matchSeed()
  }
}

export function parseName(name: string) {
  if (typeof name !== 'string') return 'Pilot'
  return name.replace(/[^\p{L}\p{N}_ .-]/gu, '').trim().slice(0, 16) || 'Pilot'
}

function clamp(v: number, max = 1) {
  return Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0
}

export function parseInput(data: Input): Input | null {
  if (!data || !Array.isArray(data.actions) || !Array.isArray(data.commands)) return null
  const input = neutral()
  const action=data.tactical
  if(action?.op==='ping'||action?.op==='clear')input.tactical={op:action.op}
  else if((action?.op==='marker'||action?.op==='waypoint')&&Number.isFinite(action.x)&&Number.isFinite(action.z))
    input.tactical={op:action.op,x:action.x,z:action.z}
  const marker=data.waypoint
  if(marker===null)input.waypoint=null
  else if(marker&&Number.isFinite(marker.x)&&Number.isFinite(marker.z))
    input.waypoint={x:marker.x,z:marker.z}
  input.moveX = clamp(data.moveX)
  input.moveZ = clamp(data.moveZ)
  if(data.brake===true)input.brake=true
  if(typeof data.focusKey==='boolean')input.focusKey=data.focusKey
  if(Number.isInteger(data.seatRequest)&&data.seatRequest!>=0&&data.seatRequest!<4)input.seatRequest=data.seatRequest
  input.lean = clamp(data.lean)
  input.pitch = clamp(data.pitch, 1.55)
  input.yaw = Number.isFinite(data.yaw) ? data.yaw % (2 * Math.PI) : 0
  input.aim = data.aim === 'ads' || data.aim === 'shoulder' ? data.aim : 'hip'
  for (const key of ['sprint','crouch','prone','fire','dive','walk','autoPickup'] as const) {
    input[key] = data[key] === true
  }
  input.actions = [...new Set(data.actions.filter(a => actions.includes(a)))].slice(0, 6)
  for (const c of data.commands.slice(0, 5)) {
    if (!c || !operations.includes(c.op) || typeof c.id !== 'string' ||
        !/^[a-z0-9:_.-]{1,64}$/i.test(c.id) || Object.hasOwn(Object.prototype, c.id)) continue
    const cmd: Command = { op: c.op, id: c.id }
    if(c.op==='practice'&&c.id==='training-kit'){
      if(!validTrainingKit(c.kit))continue
      const {primary,secondary,sidearm,helmet,armor,pack}=c.kit
      cmd.kit={primary,secondary,sidearm,helmet,armor,pack}
    }
    if(c.trunk!==undefined){
      // A malformed trunk request must never fall back to a ground drop.
      if((c.op!=='take'&&c.op!=='drop')||typeof c.trunk!=='string'||!/^car[0-9]{1,5}$/.test(c.trunk))continue
      if(c.slot!==undefined&&(!Number.isInteger(c.slot)||c.slot<1||c.slot>5))continue
      cmd.trunk=c.trunk
    }
    if(c.op==='take'){
      if(c.pack===true)cmd.pack=true
      cmd.pickup=c.pickup==='key'||c.pickup==='drag'?c.pickup:'menu'
    }
    if (c.op==='transfer'){
      if (c.from===undefined||c.slot===undefined||![1,2,3].includes(c.from)||![1,2,3].includes(c.slot))continue
      cmd.from=c.from
    }
    if (c.slot !== undefined && Number.isInteger(c.slot) && c.slot >= 1 && c.slot <= 5) cmd.slot = c.slot
    if (c.count !== undefined) {
      if (!Number.isInteger(c.count) || c.count <= 0 || c.count > 9999) continue
      cmd.count = c.count
    }
    input.commands.push(cmd)
  }
  return input
}
