import type {Car,Player} from './types.js'

// Local tuning: the observed return took about one second. Each rider's
// recently vacated seats cool independently; other riders can take them.
export const SEAT_RETURN_SECONDS=1

export function tickSeatReturn(p:Player,car:Car|undefined,dt:number){
  const lock=p.seatReturn
  if(!lock)return
  if(car&&car.hp>0&&!car.flooded&&lock.car===car.id){
    // Immutable replacement keeps client replay from touching a snapshot.
    const left=lock.left.map(t=>t>dt+1e-7?t-dt:0)
    if(left.some(Boolean)){
      p.seatReturn={car:car.id,left}
      return
    }
  }
  delete p.seatReturn
}

// Called only after capacity, occupancy and vehicle-state checks succeed.
// A refused request neither renews the lock nor queues an automatic return.
export function acceptSeat(p:Player,car:Car,seat:number,capacity:number){
  if(p.car!==car.id||p.motion!=='drive'){
    delete p.seatReturn
    return true
  }
  const lock=p.seatReturn
  const left=lock?.car===car.id?lock.left.slice():Array<number>(capacity).fill(0)
  if(left[seat])return false
  if(p.seat!==seat){
    left[p.seat]=SEAT_RETURN_SECONDS
    p.seatReturn={car:car.id,left}
  }
  return true
}
