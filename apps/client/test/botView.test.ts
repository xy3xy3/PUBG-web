import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame} from '@rift/game'
import {BotView} from '../src/botView.js'

const make=()=>({...createGame({mode:'training',bots:false,difficulty:'normal',teamSize:1,seed:9},
  [{id:'bot',name:'Bot',team:0}]).players[0],bot:true})
const dt=1/60

test('bot spectator cuts scan jitter, keeps legitimate turns close, and never edits the actor',()=>{
  const p=make(),f=new BotView()
  f.sample(p,true,dt)
  const travel=[]
  for(let i=0;i<30;i++){
    p.yaw=(i%2?1:-1)*.09
    p.pitch=-(i%2?1:-1)*.06
    const origin={yaw:p.yaw,pitch:p.pitch}
    const out=f.sample(p,true,dt)
    assert.deepEqual({yaw:p.yaw,pitch:p.pitch},origin)
    travel.push(out.yaw)
  }
  assert.ok(Math.max(...travel)-Math.min(...travel)<.055)
  p.yaw=1.5;p.pitch=-.6
  const turn=f.sample(p,true,dt)
  assert.ok(turn.yaw>1.3&&turn.yaw<=1.5)
  assert.ok(turn.pitch<-.47&&turn.pitch>=-.6)
  for(let n=0;n<60;n++)f.sample(p,true,dt)
  assert.ok(Math.abs(f.sample(p,true,dt).yaw-p.yaw)<.001)
})

test('angle wrap, changes of spectated actor, humans and air movement do not drag the old view',()=>{
  const p=make(),f=new BotView()
  p.yaw=Math.PI-.02;f.sample(p,true,dt)
  p.yaw=-Math.PI+.02
  const turn=f.sample(p,true,dt).yaw
  assert.ok(Math.abs(Math.abs(turn)-Math.PI)<.03)
  assert.equal(f.sample({...p,id:'other',yaw:1.1},true,dt).yaw,1.1)
  assert.equal(f.sample({...p,bot:false,yaw:2.4},true,dt).yaw,2.4)
  assert.equal(f.sample({...p,motion:'chute',yaw:2.3},true,dt).yaw,2.3)
  assert.equal(f.sample({...p,yaw:.6},false,dt).yaw,.6)
})
