import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,MELEE_IDS,predict,step,weapon,trajectory,throwOrigin,nearby,world,terrainHeight,
  applyDelta,makeDelta,type Input,type Player,type Vec} from '../src/index.js'
import {take} from '../src/inventory.js'
import {handleToolThrow} from '../src/combat.js'

const dt=1/30
function scene(id='pan'){
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:1},[{id:'p',team:0,name:'P'}])
  const p=s.players[0]
  p.slot=4
  p.slots[4]=weapon(id)
  const tick=(input:Partial<Input>={},n=1)=>{for(let i=0;i<n;i++)step(s,{p:{...neutral(),...input}},dt)}
  const ready=()=>tick({actions:['readyThrow']})
  const hold=()=>tick({fire:true})
  const release=()=>{ready();hold();tick()}
  return {s,p,tick,ready,hold,release}
}

const xyz=({x,y,z}:Vec)=>({x,y,z})

test('all four tools follow the preview, leave slot four exactly once, replicate and can be recovered',()=>{
  for(const id of MELEE_IDS){
    const {p,s,tick,ready,hold}=scene(id)
    const bag=structuredClone(p.bag),before=structuredClone(s)
    ready()
    assert.equal(p.task?.kind,'meleeThrow')
    assert.equal(p.task?.target,id)
    tick({},160)
    assert.equal(p.task?.kind,'meleeThrow')
    hold()
    tick({fire:true},8)
    assert.equal(p.task?.held,true)
    assert.equal(s.projectiles.length,0)
    const held=structuredClone(s)
    const path=trajectory(s,p)
    assert.deepEqual(path[0],throwOrigin(s,p))
    assert.deepEqual(s,held)
    tick()
    assert.equal(p.slot,0)
    assert.equal(p.slots[4],null)
    assert.equal(p.task?.kind,'throw')
    assert.deepEqual(throwOrigin(s,p),path[0])
    assert.deepEqual(p.bag,bag)
    assert.equal(s.projectiles.length,1)
    assert.equal(s.projectiles[0].kind,id)
    assert.equal(s.projectiles[0].thrown,true)
    assert.deepEqual(xyz(s.projectiles[0]),xyz(path[1]))
    const echo=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.deepEqual(echo.projectiles,s.projectiles)
    assert.equal(echo.players[0].slots[4],null)
    tick({},170)
    assert.equal(s.projectiles.length,0)
    assert.deepEqual(s.events.filter(e=>e.kind==='throw').map(e=>e.item),[id])
    assert.equal(s.events.some(e=>['blast','melee','pin_pull','spoon_release'].includes(e.kind)),false)
    const impact=s.events.find(e=>e.kind==='impact')!
    assert.deepEqual(xyz(impact),xyz(path.at(-1)!))
    assert.equal(s.loot.length,before.loot.length+1)
    const loot=s.loot.at(-1)!
    assert.equal(loot.item,id)
    assert.equal(loot.count,1)
    assert.equal(loot.weapon?.id,id)
    assert.equal(loot.y,terrainHeight(s,loot.x,loot.z))
    const after=applyDelta(echo,JSON.parse(JSON.stringify(makeDelta(echo,s))))
    assert.equal(after.loot.at(-1)?.item,id)
    assert.equal(after.projectiles.length,0)
    Object.assign(p,xyz(loot))
    assert.ok(nearby(s,p).includes(loot))
    assert.equal(take(s,p,loot,1,4,true),false)
    assert.ok(take(s,p,loot,1,4))
    assert.deepEqual(p.slots[4],weapon(id))
    assert.equal(s.loot.length,before.loot.length)
  }
})

test('prediction updates only the local gesture and inventory, even for a click between frames',()=>{
  const {s,p,tick}=scene('crowbar')
  const local=structuredClone(p)
  for(const input of [{...neutral(),actions:['readyThrow'],fire:true},{...neutral()}] as Input[]){
    const before=structuredClone(s)
    predict(s,local,input,dt)
    assert.deepEqual(s,before)
    tick(input)
    assert.deepEqual(local.task,p.task)
    assert.deepEqual(local.slots,p.slots)
    assert.equal(local.slot,p.slot)
  }
  assert.equal(s.projectiles.length,1)
  assert.equal(s.projectiles[0].kind,'crowbar')
})

test('cancel, second ready, slot, holster, sprint, jump, item switch and invalid contexts never release',()=>{
  for(const input of [
    {actions:['cancel']},{actions:['readyThrow']},{actions:['slot1']},{actions:['slot5']},{actions:['holster']},
    {moveZ:1,sprint:true},{actions:['jump']},{commands:[{op:'equip',id:'smoke'}]}
  ] as Partial<Input>[]){
    const {s,p,ready,hold,tick}=scene()
    ready();hold();tick(input);tick({},25)
    assert.equal(p.slots[4]?.id,'pan')
    assert.equal(p.task,null)
    assert.equal(s.projectiles.length,0)
    assert.equal(s.events.some(e=>e.kind==='melee'||e.kind==='throw'),false)
  }
  const {s,p}=scene()
  for(const override of [
    {slot:1},{slot:2},{slot:3},{slot:0},{slot:5},{down:true},{alive:false},{car:'car0'},
    {motion:'vault'},{motion:'chute'},{motion:'drive'},{motion:'air'},{motion:'swim'},{launched:1},
    {slots:[null,null,null,null,weapon('pulse')]},{slots:[null,null,null,null,null]}
  ] as Partial<Player>[]){
    const local={...structuredClone(p),...override}
    handleToolThrow(s,local,{...neutral(),actions:['readyThrow'],fire:true},false)
    assert.equal(local.task,null)
  }
  assert.equal(s.projectiles.length,0)
})

test('a thrown tool stops on first actor, never hits a second one or cuts terrain',()=>{
  const {s,p,tick,release}=scene('pickaxe')
  for(const [i,other] of s.players.slice(1,3).entries())Object.assign(other,{x:p.x+.15,z:p.z-1-i})
  release()
  tick({},90)
  assert.ok(s.players[1].hp<100)
  assert.equal(s.players[2].hp,100)
  assert.equal(s.events.filter(e=>e.kind==='impact').length,1)
  assert.equal(s.loot.at(-1)!.item,'pickaxe')
  const mountain=scene('pickaxe')
  mountain.s.config.mode='br'
  mountain.s.zone.radius=350
  Object.assign(mountain.p,{x:-80,z:-86,y:terrainHeight(mountain.s,-80,-86)})
  const aim={pitch:-1.3}
  mountain.tick({...aim,actions:['readyThrow']})
  mountain.tick({...aim,fire:true})
  mountain.tick(aim,15)
  assert.ok(mountain.s.events.some(e=>e.kind==='impact'&&e.item==='pickaxe'))
  assert.equal(mountain.s.terrainCuts,undefined)
})

test('near a closed door both hand arcs start on the reachable side; a flying tool cannot cross it',()=>{
  for(const slot of [4,5]){
    const {s,p,tick}=scene()
    const door=world('training').boxes.find(b=>b.kind==='door')!
    Object.assign(p,{x:door.x,z:door.z+door.d/2+.325,slot})
    const boundary=door.z+door.d/2
    if(slot===4)tick({actions:['readyThrow']})
    tick({fire:true})
    const start=throwOrigin(s,p),path=trajectory(s,p)
    assert.ok(start.z>=boundary+.1)
    assert.deepEqual(start,path[0])
    assert.ok(path.every(v=>v.z>=boundary))
    tick()
    assert.deepEqual(xyz(s.events.find(e=>e.kind==='throw')!),xyz(start))
    if(slot===4){
      assert.equal(s.projectiles.length,0)
      const loot=s.loot.at(-1)!
      assert.equal(loot.item,'pan')
      assert.ok(loot.z>boundary&&nearby(s,p).includes(loot))
    }else assert.ok(s.projectiles[0].vz>0)
  }
})
