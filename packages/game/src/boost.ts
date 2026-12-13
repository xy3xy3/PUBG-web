export const BOOST_DRAIN_PER_SECOND=.65
export const BOOST_STAGES=[
  {limit:20, healPerSecond:.40, speed:1},
  {limit:60, healPerSecond:.67, speed:1},
  {limit:90, healPerSecond:1.10, speed:1.025},
  {limit:100,healPerSecond:1.30, speed:1.062}
] as const

export function boostPerks(amount:number){
  const n=Math.min(100,Math.max(0,amount))
  return n>0?(BOOST_STAGES.find(stage=>n<=stage.limit)??BOOST_STAGES[3]):
    {limit:0,healPerSecond:0,speed:1}
}

// Integrate through each tier crossed in this tick, including when the gauge
// empties. Grouping ticks does not create any extra recovery at a threshold.
export const remainingBoost=(amount:number,dt:number)=>Math.max(0,Math.min(100,amount)-dt*BOOST_DRAIN_PER_SECOND)

export function useBoostTime(amount:number,dt:number){
  const start=Math.min(100,Math.max(0,amount))
  const remaining=remainingBoost(start,dt)
  let recovered=0,lower=0
  for(const stage of BOOST_STAGES){
    const spent=Math.max(0,Math.min(start,stage.limit)-Math.max(remaining,lower))
    recovered+=spent*stage.healPerSecond/BOOST_DRAIN_PER_SECOND
    lower=stage.limit
  }
  return {remaining,recovered}
}
