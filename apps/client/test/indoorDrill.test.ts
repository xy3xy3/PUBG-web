import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,indoorRange,neutral,step,type State,type Effect} from '@rift/game'
import {IndoorDrill} from '../src/indoorDrill.js'

function session(){
  const s=createGame({mode:'training',seed:42,bots:false,difficulty:'normal',teamSize:1},[{id:'local',team:0,name:'Player'}])
  const input=neutral()
  input.commands.push({op:'practice',id:'station:indoor-range'})
  step(s,{local:input},1/30)
  return s
}

function shot(s:State,t:{x:number;y:number;z:number},extra:Partial<Effect>={}){
  const id=(s.events.at(-1)?.id??0)+1
  s.events.push({id,kind:'shot',time:s.time,owner:'local',x:t.x,y:t.y,z:indoorRange.z,end:{x:t.x,y:t.y,z:t.z-1},...extra})
}

test('private range arrives on dry ground and changes the target without moving the player',()=>{
  const s=session(),p=s.players[0]
  assert.deepEqual([p.x,p.z],[indoorRange.x,indoorRange.z])
  assert.ok(p.y>=.3)
  for(const d of indoorRange.distances){
    const r=new IndoorDrill(d,s,'local')
    const t=r.target(s.time)
    assert.equal(p.z-t.z,d)
    assert.equal(t.y,ground('training',t.x,t.z)+1.5)
    assert.ok(r.update(s))
  }
})

test('score counts one real trace per shot; blocks misses and excludes other participants',()=>{
  const s=session(),r=new IndoorDrill(25,s,'local'),t=r.target(s.time)
  shot(s,t)
  shot(s,t,{owner:'other'})
  shot(s,t,{end:{...t,z:t.z+1}})
  shot(s,{...t,x:t.x+2})
  assert.ok(r.update(s))
  assert.ok(r.update(s))
  assert.equal(r.hits,1)
  assert.equal(r.attempts,3)
  assert.deepEqual(r.points,[{x:0,y:0}])
  assert.equal(r.target(s.time).flash,true)
  assert.equal(new IndoorDrill(10,s,'local').points.length,0)
  s.players[0].z+=4
  assert.equal(r.update(s),false)
})

test('the enclosure backstop blocks traces past the furthest target',async()=>{
  const {trace}=await import('../../../packages/game/src/collision.js')
  const s=session(), {x,z}=indoorRange
  const y=ground('training',x,z)+1.5
  const distance=trace(s,{x,y,z},{x,y,z:z-60})
  assert.ok(distance>50&&distance<53, `backstop at ${distance}m`)
})
