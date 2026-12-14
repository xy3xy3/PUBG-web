import type { Config, Input, Loot, Player, State, MatchKit } from './types.js'
import type {SandboxSpawn} from './sandboxSpawn.js'

export const NETWORK_HZ = 30
export const SNAPSHOT_TICKS = 2
export const INTERPOLATION_TIME = (SNAPSHOT_TICKS + 1) / NETWORK_HZ

export type Member = {
  id: string
  name: string
  team: number
  ready: boolean
  connected: boolean
}
export type Room = {
  code: string
  config: Config
  private: boolean
  managed: boolean
  sandbox?: true
  host: string
  members: Member[]
  capacity: number
  countdown: number | null
}
export type InputFrame = { seq: number; input: Input }
export type SandboxCommand =
  | {op:'flight';enabled:boolean}
  | {op:'spawn';request:SandboxSpawn}
  | {op:'clear'}
export type ClientPacket =
  | ({ type:'sandbox' } & SandboxCommand)
  | { type: 'hello'; token: string }
  | { type: 'list' | 'unlist' | 'leave' }
  | { type: 'promote' | 'remove'; id: string }
  | { type: 'visibility'; private: boolean }
  | { type: 'roster'; bots: boolean; difficulty: Config['difficulty'] }
  | { type: 'quick'; name: string; config: Config; kit?:MatchKit }
  | { type: 'create'; name: string; config: Config; private: boolean; sandbox?: true }
  | { type: 'join'; name: string; code: string }
  | { type: 'ready'; value: boolean; kit?:MatchKit }
  | { type: 'team'; team: number }
  | ({ type: 'input' } & InputFrame)

export type ServerPacket =
  | { type: 'latency'; ping: number }
  | { type: 'hello'; id: string; token: string; resumed: boolean }
  | { type: 'error'; message: string }
  | { type: 'rooms'; rooms: Room[] }
  | { type: 'room'; room: Room | null }
  | { type: 'state'; ack: number; ping: number; state: State }
  | { type: 'delta'; ack: number; ping: number; delta: StateDelta }

// Deltas always refer to the previous snapshot on the same ordered socket.
// Reconnecting clients and clients under backpressure get a fresh keyframe.
type StateDelta = Partial<Omit<State, 'players' | 'loot'>> & {
  players: Partial<Player>[]
  unset?: [number, keyof Player][]
  firstEvent?: number
  remove?: string[]
  add?: Loot[]
}

function changes<T extends object>(a: T, b: T, omit: (keyof T)[] = []): Partial<T> {
  const out: Partial<T> = {}
  for (const key in b) {
    if (omit.includes(key) || a[key] === b[key]) continue
    if (typeof a[key] === 'object' && JSON.stringify(a[key]) === JSON.stringify(b[key])) continue
    out[key] = b[key]
  }
  return out
}

export function makeDelta(prev: State, next: State): StateDelta {
  const before = new Map(prev.loot.map(it => [it.id, it]))
  const add: Loot[] = []
  for (const it of next.loot) {
    const old = before.get(it.id)
    if (!old || it.count !== old.count || it.y !== old.y || it.item !== old.item ||
        it.x !== old.x || it.z !== old.z || it.container !== old.container || it.hp !== old.hp ||
        (old.weapon !== it.weapon && JSON.stringify(old.weapon) !== JSON.stringify(it.weapon))) add.push(it)
    before.delete(it.id)
  }
  const last = prev.events.at(-1)?.id ?? 0
  const changed = last !== (next.events.at(-1)?.id ?? 0) || prev.events[0]?.id !== next.events[0]?.id
  // JSON omits undefined. Explicitly remove optional fields such as a completed mantle.
  const unset: [number, keyof Player][] = []
  const players = next.players.map((p, i) => {
    const old = prev.players[i]
    for (const key of Object.keys(old) as (keyof Player)[]) {
      if (old[key] !== undefined && p[key] === undefined) unset.push([i,key])
    }
    return changes(old,p)
  })
  return {
    ...changes(prev, next, ['players', 'loot', 'events']),
    players, unset: unset.length ? unset : undefined,
    events: changed ? next.events.filter(e=>e.id>last) : undefined,
    firstEvent: changed ? next.events[0]?.id : undefined,
    add: add.length ? add : undefined,
    remove: before.size ? Array.from(before.keys()) : undefined
  }
}

export function applyDelta(prev: State, delta: StateDelta): State {
  const { players, unset, remove, add, firstEvent, events, ...fields } = delta
  const next = prev.players.map((p, i) => ({ ...p, ...players[i] }))
  for (const [index,key] of unset ?? []) delete next[index][key]
  let loot = prev.loot
  if (add || remove) {
    const byId = new Map(loot.map(it => [it.id, it]))
    for (const id of remove ?? []) byId.delete(id)
    for (const it of add ?? []) byId.set(it.id, it)
    loot = Array.from(byId.values())
  }
  return {
    ...prev, ...fields, loot,
    events: events ? prev.events.filter(e=>e.id>=(firstEvent ?? Infinity)).concat(events) : prev.events,
    players: next
  }
}
