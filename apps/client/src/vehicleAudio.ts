import {fuelLevel,hasMotor,mapId,roadDistance,watercraft,type Car,type Player,type State} from '@rift/game'

const silent=()=>({engine:0,enginePan:0,hz:51,rolling:0,roadPan:0,cutoff:400})
export type VehicleVoice=ReturnType<typeof silent>

// Mixer tuning in game metres, not measured hearing thresholds. Fade at the
// edge of each band so the sound doesn't pop on and off as cars pass by.
function fade(d:number,near:number,far:number){
  const t=Math.max(0,Math.min(1,(d-near)/(far-near)))
  return 1-t*t*(3-2*t)
}

// The passenger's own loops stay centred. Outside the cabin, the loudest
// motor and the loudest contact patch can belong to *different* vehicles.
// Keep a bounded number of voices even on a map with a large parking lot.
export function vehicleMix(s:Pick<State,'cars'|'config'|'players'>,listener:Pick<Player,'x'|'y'|'z'|'car'|'motion'>,bearing:number){
  const cabin=silent(),outside=silent()
  if(listener.motion==='plane')return {cabin,outside}
  const cos=Math.cos(bearing),sin=Math.sin(bearing)
  let road:Car|undefined,local:Car|undefined
  for(const car of s.cars){
    if(car.flooded||car.kind==='raft')continue
    const aboard=car.id===listener.car
    const speed=Math.abs(car.speed)
    const dx=car.x-listener.x,dz=car.z-listener.z
    const d=aboard?0:Math.hypot(dx,car.y-listener.y,dz)
    const pan=aboard?0:(dx*cos+dz*sin)/Math.max(1,d)
    const voice=aboard?cabin:outside
    const wheels=!watercraft(car)&&car.kind!=='glider'&&!car.airborne
    const wreck=!!car.flip||car.hp<=0
    if(!wreck&&hasMotor(car)&&!car.engineOff&&fuelLevel(car)>0){
      // An unoccupied parked car isn't idling. Keep old air/water profiles.
      const nearby=wheels&&speed<3&&d<40
      const idle=aboard?1:nearby&&s.players.some(v=>v.alive&&v.car===car.id)?fade(d,24,40):0
      const strength=Math.min(1,.38*idle+speed/3)
      const engine=strength*(wheels?Math.min(1,10/Math.max(1,d))*fade(d,170,240):Math.min(1,6/Math.max(1,d)))
      if(engine>voice.engine){
        voice.engine=engine
        voice.enginePan=pan
        voice.hz=51+(speed+(car.boosting?5:0))*3.7
      }
    }
    if(!wheels||speed<.1||d>=64)continue
    const tread=Math.sqrt(Math.min(1,(speed-.1)/22))
    const gain=car.kind==='bike'?.052:wreck?.085:.225
    const rolling=gain*tread*Math.min(1,10/Math.max(1,d))*fade(d,42,64)
    if(rolling>voice.rolling){
      voice.rolling=rolling
      voice.roadPan=pan
      if(aboard)local=car
      else road=car
    }
  }
  // Sample road material only for the one or two audible contact patches.
  const texture=(voice:VehicleVoice,car?:Car)=>{
    if(!car)return
    const paved=roadDistance(mapId(s.config),car.x,car.z)<3
    voice.cutoff=car.flip||car.hp<=0?175:(paved?490:710)+Math.min(36,Math.abs(car.speed))*19+
      (car.tires?.includes(0)||car.missingTires?280:0)
  }
  texture(cabin,local)
  texture(outside,road)
  return {cabin,outside}
}
