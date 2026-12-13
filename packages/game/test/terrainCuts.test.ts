import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,ground,inletBridge,landingHeight,makeDelta,neutral,predict,terrainHeight,terrainOffset,terrainRoadHeight,trace,world,type Mode,type State} from '../src/index.js'
import {carveTerrain} from '../src/terrain.js'
import {ordnance} from '../src/combat.js'
import {control} from '../src/controller.js'
import {spawnLoot} from '../src/inventory.js'
import {drive,ride,settleVehicles} from '../src/movement.js'

function room(mode:Mode='br'){
  const s=createGame({mode,bots:false,difficulty:'normal',teamSize:1,seed:41},[{id:'a',name:'Miner',team:0}])
  s.phase='playing'
  s.time=22
  return s
}
const at=(s:State,x=140,z=-244)=>({x,z,y:terrainHeight(s,x,z)})
const wire=<T>(state:T):T=>JSON.parse(JSON.stringify(state))
const close=(a:number,b:number,tolerance=1e-6)=>assert.ok(Math.abs(a-b)<tolerance,a+' vs '+b)

test('mountain cuts are room-local, bounded, smooth, immutable and carried by real deltas',()=>{
  const s=room(),other=room(),before=wire(s)
  const {x,y,z}=at(s)
  const map=world('br')
  assert.equal(carveTerrain(s,at(s),'pickaxe'),true)
  const first=s.terrainCuts!
  close(terrainHeight(s,x,z),y-.24)
  assert.equal(carveTerrain(s,at(s,x+.3,z),'frag'),true)
  assert.notEqual(s.terrainCuts,first)
  assert.equal(first[0].depth,.24)
  assert.deepEqual(s.terrainCuts,[{x,z,radius:3.2,depth:.72}])
  assert.equal(carveTerrain(s,at(s),'pickaxe'),false)
  assert.equal(carveTerrain(s,at(s,x+3,z),'frag'),false)
  close(terrainOffset(s,x+1.6,z),-.72*.75**2)
  close(terrainOffset(s,x+3.2,z),0)
  close(terrainOffset(s,x-4,z),0)
  close(terrainHeight(other,x,z),y)
  assert.equal(world('br'),map)
  assert.equal(ground('br',x,z),y)
  const client=applyDelta(before,wire(makeDelta(before,s)))
  assert.deepEqual(client.terrainCuts,s.terrainCuts)
  assert.equal(makeDelta(client,s).terrainCuts,undefined)
  close(terrainHeight(wire(s),x,z),terrainHeight(client,x,z))
  close(landingHeight(client,x,z),y-.72)
  close(trace(client,{x,y:y+2,z},{x,y:y-2,z}),2.72,.003)
})

test('water, lowlands, roads, settlements, trees, parked vehicles and invalid or remote contacts are protected',()=>{
  const s=room()
  const tree=world('br').boxes.find(b=>b.kind==='pine'&&b.y>24)!
  for(const site of [at(s,0,0),at(s,179,-199),at(s,inletBridge.x,inletBridge.z),
    at(s,410,-80),at(s,tree.x,tree.z),{...at(s),y:NaN},{...at(s),x:Infinity},
    {...at(s),y:at(s).y+2},{...at(s),y:at(s).y-2}]){
    assert.equal(carveTerrain(s,site,'frag'),false)
  }
  assert.equal(terrainRoadHeight(s,inletBridge.x,inletBridge.z),inletBridge.y)
  for(const mode of ['training','tdm','ffa'] as const){
    const arena=room(mode)
    assert.equal(carveTerrain(arena,at(arena),'pickaxe'),false)
    arena.terrainCuts=[{x:0,z:0,radius:3.2,depth:.72}]
    assert.equal(terrainOffset(arena,0,0),0)
  }
  s.phase='countdown'
  assert.equal(carveTerrain(s,at(s),'pickaxe'),false)
  s.phase='playing'
  Object.assign(s.cars[0],at(s))
  assert.equal(carveTerrain(s,at(s),'pickaxe'),false)
  assert.equal(s.terrainCuts,undefined)
})

test('only the eligible game impact changes land; dropped items settle but airborne drops do not teleport',()=>{
  const s=room()
  const pos=at(s)
  const item=spawnLoot(s,pos,'med'),crate=spawnLoot(s,pos,'aid',1,'crate-a')
  const falling=spawnLoot(s,{...pos,y:pos.y+20},'drink',1,'drop42')
  function trigger(kind:string,above:number){
    s.projectiles.push({...pos,kind,owner:'a',vx:0,vy:0,vz:0,y:pos.y+above,time:0})
    ordnance(s,1/30)
  }
  trigger('smoke',.1)
  trigger('flash',.1)
  trigger('frag',4)
  assert.equal(s.terrainCuts,undefined)
  trigger('frag',.1)
  close(at(s).y,pos.y-.48)
  close(item.y,at(s).y)
  close(crate.y,item.y)
  close(falling.y,pos.y+20)
})

test('pedestrian and vehicle predictions replay the authoritative profile without getting stuck or creating a cut',()=>{
  const s=room(),p=s.players[0]
  const {x,z}=at(s)
  carveTerrain(s,at(s),'frag')
  carveTerrain(s,at(s),'pickaxe')
  const cuts=wire(s.terrainCuts)
  Object.assign(p,at(s),{motion:'ground',yaw:0,pitch:0,vx:0,vy:0,vz:0})
  const client=wire(s)
  const forward={...neutral(),moveZ:1},dt=1/30
  for(let tick=0;tick<55;tick++){
    predict(client,client.players[0],forward,dt)
    control(s,p,forward,dt)
    close(client.players[0].y,p.y)
    close(client.players[0].z,p.z)
  }
  assert.ok(p.z<z-3.2)
  const car=s.cars[0]
  Object.assign(car,at(s,x,z+4),{yaw:0,speed:7})
  assert.equal(ride(s,p,car,0),true)
  const rider=wire(s)
  for(let tick=0;tick<32;tick++){
    const next=drive(rider,rider.players[0],forward,dt,true)!
    rider.cars[0]=next
    settleVehicles(s,{a:forward},dt)
    close(next.y,car.y)
    close(next.z,car.z)
  }
  assert.ok(car.z<z-3.2)
  assert.deepEqual(client.terrainCuts,cuts)
  assert.deepEqual(rider.terrainCuts,cuts)
  assert.deepEqual(s.terrainCuts,cuts)
})

test('per-match cap never evicts an occupied patch or lets a new cut replace one',()=>{
  const s=room()
  for(let x=-300;x<300;x+=8){
    for(let z=-300;z<300;z+=8){
      if(!carveTerrain(s,at(s,x,z),'pickaxe'))continue
      if(s.terrainCuts!.length===48){
        const cuts=s.terrainCuts
        assert.equal(carveTerrain(s,at(s),'frag'),false)
        assert.equal(s.terrainCuts,cuts)
        return
      }
    }
  }
  assert.fail('not enough eligible sites')
})
