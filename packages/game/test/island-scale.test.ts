import test from 'node:test'
import assert from 'node:assert/strict'
import {aircraftAt,architecture,BR_CAPACITY,closestPass,createGame,flightPlan,ground,step,timeLimit,world,zonePlan} from '../src/index.js'
import {islandScale} from '../src/islandScale.js'

for(const map of ['br','sanhok'] as const){
  const spec=islandScale(map)
  test(map+': a longer flight cannot silently leave all squads outside gliding distance',()=>{
    const entries=architecture(map).map(b=>({x:b.x,z:b.z+b.front*(b.d/2+2.5)}))
    const extent=world(map).radius
    assert.equal(extent,spec.radius)
    for(let seed=0;seed<64;seed++){
      const path=flightPlan(seed,map)
      assert.equal(path.duration,spec.flight.duration)
      for(const p of [path.start,path.end]){
        assert.ok(Math.max(Math.abs(p.x),Math.abs(p.z))<extent)
        assert.ok(ground(map,p.x,p.z)>1)
      }
      // Count distinct candidate entrances, not players spawned or gear rolls.
      const near=entries.filter(p=>{
        const plane=aircraftAt(path,closestPass(path,p))
        return Math.hypot(plane.x-p.x,plane.z-p.z)<spec.flight.reach
      })
      assert.ok(near.length>=BR_CAPACITY/4,'fewer reachable entrances than squads: '+seed)
    }
  })
  test(map+': map bounds, flight, circle, clock and scheduled drops use the same match scale',()=>{
    const s=createGame({mode:'br',brMap:map,teamSize:1,bots:false,seed:42,difficulty:'normal'},
      [{id:'a',name:'a',team:0},{id:'b',name:'b',team:1}])
    assert.equal(s.remaining,timeLimit('br',map))
    assert.equal(s.remaining,spec.close)
    assert.equal(s.zone.radius,world(map).radius)
    assert.deepEqual(zonePlan(42,0,map).current,s.zone)
    assert.ok(s.flight.duration<spec.reveal+spec.phases[0].wait)
    let radius=s.zone.radius
    for(const [i,end] of spec.ends.entries()){
      const p=spec.phases[i]
      assert.ok(p.radius<radius&&p.shrink>0&&p.wait>=0)
      radius=p.radius
      assert.equal(zonePlan(42,end,map).current.radius,radius)
    }
    assert.equal(radius,0)
    assert.ok(zonePlan(42,s.remaining,map).done)
    s.phase='playing'
    let previous=s.flight.duration
    for(const at of spec.drops){
      assert.ok(at>previous&&at<spec.close)
      s.time=at-1/60
      step(s,{},1/30)
      const arrival=s.loot.find(l=>l.container==='drop'+at)
      assert.ok(arrival)
      assert.ok(Math.hypot(arrival.x-s.zone.x,arrival.z-s.zone.z)<=s.zone.radius)
      assert.ok(arrival.y>ground(map,arrival.x,arrival.z))
      assert.equal(s.remaining,spec.close-s.time)
      previous=at
    }
  })
}
