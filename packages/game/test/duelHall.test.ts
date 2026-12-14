import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,ground,mapId,neutral,pointsToWin,predict,step,world,type Config} from '../src/index.js'
import {duelPad} from '../src/duelHall.js'
import {clear} from '../src/collision.js'

const config:Config={mode:'ffa',arena:'duel',bots:false,difficulty:'normal',teamSize:1,seed:19}
const game=()=>createGame(config,[0,1,2,3].map(team=>({team,id:'p'+team,name:'Guest '+team})))

test('Duel Hall has symmetrical clear pads; no training bots or visitor avatars',()=>{
  const s=game()
  assert.equal(mapId(s.config),'training')
  assert.equal(pointsToWin({...config,arena:'foundry'}),30)
  assert.equal(s.players.length,2)
  assert.deepEqual(s.players.map(p=>p.yaw),[Math.PI/2,-Math.PI/2])
  assert.ok(world('training').places.some(p=>p.name==='Duel Hall'))
  for (const team of [0,1]) for(let n=0;n<3;n++){
    const {x,z}=duelPad(team,n)
    assert.equal(ground('training',x,z),3.5)
    assert.equal(clear(s,x,3.5,z,1.85),true)
  }
  assert.equal(s.remaining,240)
  s.phase='playing';s.time=0
  const p=s.players[0]
  p.alive=false;p.respawn=.01;p.deaths=1
  step(s,{},1/30)
  assert.ok(p.alive)
  assert.deepEqual({x:p.x,z:p.z},duelPad(0,1))
  step(s,{p0:{...neutral(),commands:[{op:'practice',id:'Range'}]}},1/30)
  assert.equal(p.x,148)
  p.kills=pointsToWin(config)
  step(s,{},1/30)
  assert.equal(s.winner,0)
  assert.equal(s.endReason,'score')
  assert.ok(s.remaining>239&&s.remaining<240)
})

test('Duel Hall gate limits match authoritative and predicted movement without changing the public training map',()=>{
  const s=game()
  s.phase='playing'
  const p=s.players[0]
  p.x=166;p.z=19.38;p.vz=6
  const local=structuredClone(p)
  const input={...neutral(),yaw:Math.PI,moveZ:1}
  predict(s,local,input,1/30)
  step(s,{p0:input},1/30)
  assert.equal(p.z,19.4)
  assert.equal(local.z,p.z)
  assert.equal(p.vz,0)
  assert.ok(clear(s,166,3.5,20,1.85))
})
