import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,hasSidearm,makeDelta,neutral,predict,repairTarget,step,vehicleSpec,weapon,world,type Input} from '../src/index.js'
import {take,command,validSetup} from '../src/inventory.js'
import {damage} from '../src/combat.js'
import {clear} from '../src/collision.js'
const dt=1/30
const action:Partial<Input>={actions:['repair']}
function setup(){
  const s=createGame({mode:'training',seed:42,bots:false,difficulty:'normal',teamSize:1},
    [{id:'a',name:'Pilot',team:0},{id:'b',name:'Friend',team:0}])
  const [p,b]=s.players,c=s.cars[0]
  p.slots[3]=weapon('repairKit')
  p.slot=3
  b.x=p.x+2
  const tick=(a:Partial<Input>={},q:Partial<Input>={})=>step(s,{a:{...neutral(),yaw:p.yaw,pitch:p.pitch,...a},b:{...neutral(),yaw:b.yaw,pitch:b.pitch,...q}},dt)
  function finish(){for(let i=0;i<250&&p.task;i++)tick()}
  function atCar(){
    Object.assign(p,{x:c.x-2.7,y:c.y,z:c.z,pitch:-.38,yaw:Math.PI/2})
    c.hp=110
  }
  return {s,p,b,c,tick,finish,atCar}
}

test('repair kits are obtainable in practice and each BR district without becoming a sidearm or armory preset',()=>{
  const {s,p,tick}=setup()
  const boxes=s.loot.filter(l=>l.item==='repairKit')
  assert.equal(boxes.length,2)
  assert.equal(validSetup('repairKit',[]),false)
  assert.equal(hasSidearm(p),false)
  assert.ok(take(s,p,boxes[0],1,3))
  assert.equal(p.slots[3]?.uses,3)
  p.task=null
  tick({fire:true,aim:'ads',actions:['reload']})
  assert.equal(p.task,null)
  assert.equal(p.aim,'hip')
  assert.equal(s.projectiles.length,0)
  for(const seed of [1,7,42,9001]){
    const state=createGame({...s.config,mode:'br',seed},[])
    const loot=state.loot.filter(l=>l.item==='repairKit')
    assert.equal(loot.length,world('br').places.length)
    assert.ok(loot.every(l=>clear(state,l.x,l.y,l.z,1.82,.22)))
  }
})

test('repairs select the most damaged part proportionally and spend three successful services only',()=>{
  const {s,p,tick,finish}=setup()
  tick(action)
  assert.equal(p.task,null)
  p.helmet={level:1,hp:20}
  p.armor={level:3,hp:90}
  assert.equal(repairTarget(s,p)?.part,'helmet')
  const before=structuredClone(s)
  tick(action)
  assert.equal(s.players[0].task?.duration,6)
  assert.equal(p.slots[3]?.uses,3)
  for(let i=0;i<179;i++)tick()
  assert.equal(p.helmet.hp,20)
  tick()
  assert.equal(p.helmet.hp,50)
  assert.equal(p.armor.hp,90)
  assert.equal(p.slots[3]?.uses,2)
  const snapshot=applyDelta(before,makeDelta(before,s))
  assert.equal(snapshot.players[0].slots[3]?.uses,2)
  tick(action);finish()
  assert.equal(p.armor.hp,150)
  assert.equal(p.slots[3]?.uses,1)
  tick(action)
  assert.equal(p.task,null)
  p.helmet.hp=1
  tick(action);finish()
  assert.equal(p.helmet.hp,50)
  assert.equal(p.slots[3],null)
  assert.equal(p.slot,0)
})

test('the selected ally has priority over self; turning away, movement, interruption and competing changes cannot retarget or charge',()=>{
  const {s,p,b,tick,finish}=setup()
  p.helmet.hp=28
  Object.assign(b,{x:p.x,z:p.z-2})
  b.armor={level:2,hp:25}
  assert.equal(repairTarget(s,p)?.id,b.id)
  tick(action);tick({yaw:Math.PI/2})
  assert.equal(p.task,null)
  assert.equal(p.helmet.hp,28)
  p.yaw=0
  tick(action);tick({actions:['cancel']})
  assert.equal(p.task,null)
  tick(action);damage(s,p,1,'','fall')
  assert.equal(p.task,null)
  tick(action);b.armor.hp=22;tick()
  assert.equal(p.task,null)
  tick(action);b.x+=.25;tick()
  assert.equal(p.task,null)
  b.x=p.x
  assert.equal(p.slots[3]?.uses,3)
  tick(action);finish()
  assert.equal(b.armor.hp,100)
  assert.equal(p.helmet.hp,28)
  assert.equal(p.slots[3]?.uses,2)
  b.team=1;b.armor.hp=3
  assert.equal(repairTarget(s,p)?.id,p.id)
  p.helmet.hp=0
  assert.equal(repairTarget(s,p),undefined)
})

test('stationary vehicles are restored once, with a final check for a moving or destroyed vehicle',()=>{
  const {s,p,c,tick,finish,atCar}=setup()
  atCar()
  assert.equal(repairTarget(s,p)?.id,c.id)
  tick(action)
  assert.equal(p.task?.duration,8)
  c.speed=4;tick()
  assert.equal(p.task,null)
  assert.equal(p.slots[3]?.uses,3)
  c.speed=0
  tick(action);finish()
  assert.equal(c.hp,vehicleSpec(c).hp)
  assert.equal(p.slots[3]?.uses,2)
  c.hp=0
  assert.equal(repairTarget(s,p),undefined)
})

test('prediction cannot service the live world; dropped and recovered kits keep exactly their remaining uses',()=>{
  const {s,p,b,tick,finish}=setup()
  b.z=p.z-2;b.x=p.x;b.armor.hp=8
  const local=structuredClone(p)
  predict(s,local,{...neutral(),...action},dt)
  for(let k=0;k<185;k++)predict(s,local,neutral(),dt)
  assert.equal(b.armor.hp,8)
  assert.equal(p.slots[3]?.uses,3)
  assert.equal(local.slots[3]?.uses,3)
  tick(action);finish()
  command(s,p,{op:'drop',id:'repairKit',slot:3})
  const loot=s.loot.at(-1)!
  assert.equal(loot.weapon?.uses,2)
  assert.ok(take(s,b,loot,1,3))
  assert.equal(b.slots[3]?.uses,2)
  for(const uses of [0,-1,1.5,4])assert.equal(take(s,p,{...loot,weapon:{...weapon('repairKit'),uses}}),false)
})

function atHub(){
  const game=setup()
  const {p,c}=game
  Object.assign(p,{x:c.x-2.3,y:c.y,z:c.z-1.31,pitch:-.72,yaw:Math.PI/2})
  c.tires![0]=69
  return game
}

test('a wheel is transferred once, retains wear, and can be fitted to its vacant hub without a kit',()=>{
  const {s,p,c,tick,finish}=atHub()
  const state=structuredClone(s)
  assert.equal(repairTarget(s,p)?.part,'removeTire')
  tick(action)
  assert.equal(p.task?.duration,4)
  for(let i=0;i<119;i++)tick()
  assert.equal(c.tires?.[0],69)
  tick()
  assert.equal(c.tires?.[0],0)
  assert.equal(c.missingTires,1)
  assert.equal(p.slots[4]?.id,'spareTire')
  assert.equal(p.slots[4]?.tireHp,69)
  assert.equal(p.slots[3]?.uses,2)
  const frame=applyDelta(state,makeDelta(state,s))
  assert.equal(frame.cars[0].missingTires,1)
  assert.equal(frame.players[0].slots[4]?.tireHp,69)
  p.slot=4
  p.slots[3]=null
  tick({fire:true,actions:['readyThrow']})
  assert.equal(p.task,null)
  assert.equal(p.melee,undefined)
  assert.equal(s.projectiles.length,0)
  assert.equal(repairTarget(s,p)?.part,'installTire')
  tick(action);finish()
  assert.equal(c.missingTires,0)
  assert.equal(c.tires?.[0],69)
  assert.equal(p.slots[4],null)
  assert.equal(p.slot,0)
})

test('empty the carry slot before removal; verify other wheels and the exact hub throughout',()=>{
  const {s,p,c,tick,finish}=atHub()
  p.slots[4]=weapon('pan')
  assert.equal(repairTarget(s,p)?.blocked,'empty')
  tick(action);finish()
  assert.equal(p.slots[4]?.id,'pan')
  p.slots[4]=null
  tick(action)
  c.tires![3]-=1
  tick()
  assert.equal(p.task,null)
  tick(action)
  c.speed=-2
  tick()
  assert.equal(p.task,null)
  assert.equal(c.tires?.[0],69)
  assert.equal(p.slots[4],null)
  assert.equal(p.slots[3]?.uses,3)
  c.speed=0
  c.tires![0]=0
  assert.equal(repairTarget(s,p)?.blocked,'spare')
  tick(action);finish()
  assert.equal(p.slots[4],null)
  p.slots[4]=weapon('spareTire')
  tick(action);finish()
  assert.equal(p.slots[4],null)
  assert.equal(c.tires[0],80)
  assert.equal(p.slots[3]?.uses,3)
})

test('an exhausted kit leaves a carryable tire; dropping and recovering a worn tire cannot mint a new one',()=>{
  const {s,p,c,tick,finish}=atHub()
  p.slots[3]!.uses=1
  tick(action);finish()
  assert.equal(p.slots[3],null)
  assert.equal(p.slot,0)
  assert.equal(c.tires![0],0)
  command(s,p,{op:'drop',id:'spareTire',slot:4})
  const tire=s.loot.at(-1)!
  assert.equal(tire.weapon?.tireHp,69)
  assert.equal(take(s,p,{...tire,weapon:undefined}),false)
  assert.equal(take(s,p,{...tire,weapon:{...tire.weapon!,tireHp:0}}),false)
  assert.equal(take(s,p,tire),true)
  assert.equal(p.slots[4]?.tireHp,69)
})
