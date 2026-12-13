import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,makeDelta,nearby,neutral,NETWORK_HZ,step,type Input,type PickupMethod} from '../src/index.js'
import {spawnLoot,take} from '../src/inventory.js'

const dt=1/NETWORK_HZ
function setup(){
  const s=createGame({mode:'training',seed:12,difficulty:'normal',teamSize:1,bots:false},[{id:'p',name:'Pilot',team:0}])
  const p=s.players[0]
  s.loot=[]
  p.bag={}
  const tick=(input:Partial<Input>={})=>step(s,{p:{...neutral(),...input}},dt)
  return {s,p,tick}
}

test('ground key, inventory drag and inventory menu finish in that order without locking movement',()=>{
  for(const [pickup,ticks] of [['key',2],['drag',4],['menu',6]] as [PickupMethod,number][]){
    const {s,p,tick}=setup(),start=p.z
    const loot=spawnLoot(s,p,'bandage',5),walk={moveZ:1,walk:true}
    assert.equal(nearby(s,p)[0],loot)
    tick({...(pickup==='key'?{actions:['interact']}:{commands:[{id:loot.id,op:'take',pickup,count:2}]}),...walk})
    const pressed=s.time
    const before=structuredClone(s)
    for(let i=1;i<ticks;i++){
      tick(walk)
      assert.equal(p.bag.bandage,undefined)
      assert.equal(p.pickupAt,undefined)
    }
    tick(walk)
    assert.equal(p.bag.bandage,pickup==='key'?5:2)
    assert.equal(p.pickupAt,s.time)
    assert.ok(Math.abs((s.time-pressed)/dt-ticks)<1e-7)
    assert.ok(p.z<start&&p.vz<0&&p.task===null)
    assert.equal(s.events.filter(e=>e.owner===p.id&&e.kind==='pickup').length,1)
    assert.equal(applyDelta(before,makeDelta(before,s)).players[0].pickupAt,p.pickupAt)
  }
})

test('a queued take does not succeed when a teammate claims it or when the player walks out of range',()=>{
  for(const cause of ['claimed','range','cancel','down'] as const){
    const {s,p,tick}=setup()
    const loot=spawnLoot(s,p,'bandage',4)
    tick({commands:[{id:loot.id,op:'take',pickup:'menu'}]})
    if(cause==='claimed')assert.equal(take(s,s.players[1],loot),true)
    if(cause==='range')p.x+=10
    if(cause==='down')p.down=true
    for(let i=0;i<7;i++)tick(i===0&&cause==='cancel'?{actions:['cancel']}:{})
    assert.equal(p.bag.bandage,undefined)
    assert.equal(p.pickupAt,undefined)
    assert.equal(s.events.some(e=>e.owner===p.id&&e.kind==='pickup'),false)
  }
})

test('a tagged drag can select a ground throwable only on successful pickup; caches still require selection',()=>{
  const {s,p,tick}=setup()
  const cache=spawnLoot(s,p,'smoke',3,'cache-ally')
  p.throwable='frag'
  tick({actions:['interact']})
  for(let i=0;i<7;i++)tick()
  assert.equal(cache.count,3)
  assert.equal(p.pickupAt,undefined)
  tick({commands:[{id:cache.id,op:'take',pickup:'drag',slot:5,count:1}]})
  for(let i=0;i<3;i++)tick()
  assert.equal(p.throwable,'frag')
  tick()
  assert.equal(p.throwable,'smoke')
  assert.equal(p.bag.smoke,1)
  assert.equal(cache.count,2)
})

test('manual scheduling does not get jumped by auto-pickup and F skips an uncarryable ground stack only',()=>{
  const {s,p,tick}=setup()
  p.pack=0
  p.bag.bandage=46
  const heavy=spawnLoot(s,p,'med',1)
  const light=spawnLoot(s,{...p,x:p.x+.3},'bandage',3)
  const cache=spawnLoot(s,{...p,x:p.x+.5},'bandage',1,'cache-rival')
  tick({actions:['interact'],autoPickup:true})
  assert.equal(light.count,3)
  tick({autoPickup:true})
  assert.equal(light.count,3)
  tick({autoPickup:true})
  assert.ok(light.count<3)
  assert.equal(heavy.count,1)
  assert.equal(cache.count,1)
})

test('death caches and care packages use the same four ticks for menu, drag and inventory quick pick',()=>{
  for(const container of ['cache-friend','drop60'])for(const pickup of ['menu','drag','key'] as const){
    const {s,p,tick}=setup()
    const loot=spawnLoot(s,p,'bandage',3,container)
    tick({actions:['interact']})
    assert.equal(loot.count,3)
    assert.equal(p.pickupAt,undefined)
    tick({commands:[{op:'take',id:loot.id,pickup,count:1}],moveZ:1,walk:true})
    const requested=s.time,pos=p.z
    for(let i=0;i<3;i++){
      tick({moveZ:1,walk:true})
      assert.equal(p.bag.bandage,undefined,container+' '+pickup)
    }
    tick({moveZ:1,walk:true})
    assert.equal(p.bag.bandage,1,container+' '+pickup)
    assert.ok(p.z<pos)
    assert.ok(Math.abs((s.time-requested)/dt-4)<1e-7)
  }
})
