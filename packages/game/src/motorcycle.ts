import {mapId,type State,type Car,type Player} from './types.js'
import {sanhokBikeSpawns} from './world.js'
import {fleet} from './vehicles.js'
import {initialFuel} from './fuel.js'
import {terrainRoadHeight} from './terrain.js'
import {obstructed} from './collision.js'
import {guns} from './items.js'

// Shared by authoritative actions, movement prediction, and the passenger HUD.
// The actual carried item matters, not a user-supplied slot number.
export function rearSeatAllowed(c:Car,p:Player){
  if(c.kind!=='motorcycle')return true
  const item=p.slots[p.slot]
  const family=item&&guns[item.id]?.category
  return family==='SMG'||family==='Pistol'
}

// Keep the existing fleet locations, numeric identifiers and loot RNG stable.
export function spawnMotorcycles(s:State){
  if(s.config.mode!=='training'&&s.config.mode!=='br')return
  const practice=mapId(s.config)==='training'
  const spots=practice?[[-32,26]]:mapId(s.config)==='sanhok'
    ?sanhokBikeSpawns.map(({x,z})=>[x,z]):[[-258,5],[299,5],[-195,-193],[-214,172]]
  for(const [n,[x,z]] of spots.entries()){
    const c:Car={kind:'motorcycle',id:'moto'+n,x,z,y:terrainRoadHeight(s,x,z),yaw:Math.PI/2,
      speed:0,hp:fleet.motorcycle.hp,fuel:practice?80:initialFuel(s.config.seed,100+n)}
    if(!obstructed(s,c))s.cars.push(c)
  }
}
