import {test} from 'node:test'
import assert from 'node:assert/strict'
import {boostPerks,createGame,items,neutral,predict,previewMotion,step,useBoostTime} from '../src/index.js'

test('energy consumables have proportional inventory costs and increasing gauge gains',()=>{
  for(const [id,amount] of [['drink',40],['pain',60],['stim',100]] as const){
    assert.equal(items[id].amount,amount)
    assert.equal(items[id].weight,amount/10)
  }
})

test('boost recovery rises through four tiers, including across a partial or depleted tick',()=>{
  const rates=[10,35,75,100].map(n=>useBoostTime(n,1).recovered)
  assert.ok(rates.every((value,i)=>!i||value>rates[i-1]))
  assert.equal(useBoostTime(0,1).recovered,0)
  assert.equal(useBoostTime(.1,1).remaining,0)
  assert.ok(useBoostTime(.1,1).recovered<.1)
  const whole=useBoostTime(91,125)
  let remaining=91,hp=0
  for(let i=0;i<125;i++){
    const next=useBoostTime(remaining,1)
    remaining=next.remaining
    hp+=next.recovered
  }
  assert.ok(Math.abs(remaining-whole.remaining)<1e-9&&Math.abs(hp-whole.recovered)<1e-9)
  assert.equal(boostPerks(60).speed,1)
  assert.equal(boostPerks(60.01).speed,1.025)
  assert.equal(boostPerks(90.01).speed,1.062)
})

test('whole-game boost speeds up normal ground movement only above the threshold',()=>{
  const dist=(boost:number)=>{
    const s=createGame({mode:'training',seed:1,bots:false,difficulty:'normal',teamSize:1},
      [{id:'p',name:'Pilot',team:0}])
    const p=s.players[0],start=p.z
    p.boost=boost
    for(let i=0;i<30;i++)step(s,{p:{...neutral(),moveZ:1}},1/30)
    return start-p.z
  }
  const ordinary=dist(0)
  assert.ok(Math.abs(dist(59)-ordinary)<1e-8)
  assert.ok(dist(75)>ordinary*1.02)
  assert.ok(dist(100)>dist(75))
})


test('prediction and render preview cross sprint-bonus thresholds with the server',()=>{
  for(const boost of [60.01,90.01]){
    const s=createGame({mode:'training',seed:1,bots:false,difficulty:'normal',teamSize:1},
      [{id:'p',name:'Pilot',team:0}])
    const p=s.players[0],i={...neutral(),moveZ:1}
    p.boost=boost
    const client=structuredClone(p)
    const dt=1/30
    const preview=previewMotion(s,p,i,dt).actor
    assert.equal(p.boost,boost)
    predict(s,client,i,dt)
    step(s,{p:i},dt)
    assert.equal(p.boost,client.boost)
    assert.equal(p.boost,preview.boost)
    assert.equal(p.vz,client.vz)
    assert.equal(p.vz,preview.vz)
  }
})
