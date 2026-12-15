import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame} from '../src/simulation.js'
import {makeDelta,applyDelta} from '../src/protocol.js'
import {neutral,type Input,type Player,type State,type Mode} from '../src/types.js'
import {ground} from '../src/world.js'
import {nearby,items} from '../src/items.js'
import {clear} from '../src/collision.js'
import {spawnLoot,take} from '../src/inventory.js'
import {foldableBike,portableAction,portablePlacement,settlePortableVehicles} from '../src/portableVehicles.js'

function match(mode:Mode='training'){
  const s=createGame({mode,seed:5,teamSize:1,difficulty:'normal',bots:false},[
    {id:'a',name:'Rider',team:0},{id:'b',name:'Peer',team:1}])
  s.phase='playing'
  s.time=1
  s.players.length=2
  const [a,b]=s.players
  place(s,a,0,24)
  place(s,b,-11,-9)
  return {s,a,b}
}
function place(s:State,p:Player,x:number,z:number,yaw=0){
  Object.assign(p,{motion:'ground',x,y:ground(s.config.mode==='br'?'br':'training',x,z),z,yaw,
    vx:0,vy:0,vz:0,car:'',task:null,pack:1,bag:{},air:15,protection:0})
}
const use=(id:string):Input=>({...neutral(),commands:[{op:'use',id}]})
function advance(s:State,p:Player,count:number,command=neutral(),predicted=false){
  for(let i=0;i<count;i++){
    portableAction(s,p,command,1/30,predicted)
    if(!predicted)settlePortableVehicles(s)
  }
}
const wire=<T>(v:T):T=>JSON.parse(JSON.stringify(v))

test('island and training anchors are reachable and admit at least one safe placement',()=>{
  for(const mode of ['training','br','tdm','ffa'] as const){
    const {s,a}=match(mode)
    const props=s.loot.filter(l=>items[l.item].kind==='portable')
    assert.equal(props.length,mode==='br'?17:mode==='training'?2:0)
    for(const l of props){
      // A submerged anchor can pass the footprint check in every direction
      // but is not reachable by a player standing on the shore.
      if(mode==='br'&&l.item==='raft')assert.ok(ground('br',l.x,l.z)>0,`raft underwater at ${l.x},${l.z}`)
      place(s,a,l.x,l.z)
      assert.ok(clear(s,l.x,l.y,l.z,1.82))
      assert.ok(nearby(s,a).includes(l))
      assert.ok(Array.from({length:24},(_,i)=>i*Math.PI/12).some(yaw=>{
        a.yaw=yaw
        return !!portablePlacement(s,a,'deploy:'+l.id)
      }))
      assert.equal(take(s,a,l,1,0,true),false)
      assert.ok(take(s,a,l))
      assert.equal(a.bag[l.item],1)
    }
  }
})

test('only authority consumes one folded item, never replay or duplicate input',()=>{
  const {s,a}=match()
  a.bag.bike=2
  const request=use('bike')
  request.commands.push(...request.commands)
  const before=wire(s)
  advance(s,a,55,request,true)
  assert.equal(s.cars.length,before.cars.length)
  assert.equal(a.bag.bike,2)
  a.task=null
  advance(s,a,46,request)
  const bike=s.cars.at(-1)!
  assert.equal(bike.kind,'bike')
  assert.equal(s.cars.length,before.cars.length+1)
  assert.equal(a.bag.bike,1)
  assert.equal(bike.fuel,undefined)
  assert.equal(bike.tires,undefined)
  const remote=applyDelta(before,wire(makeDelta(before,s)))
  assert.deepEqual(remote.cars,wire(s.cars))
  advance(s,a,60,request)
  assert.equal(a.bag.bike,1)
  assert.equal(s.cars.length,before.cars.length+1)
  const recover=use('fold:'+bike.id)
  advance(s,a,31,recover)
  assert.equal(a.bag.bike,2)
  assert.deepEqual(applyDelta(remote,wire(makeDelta(remote,s))).cars,before.cars)
  advance(s,a,31,recover)
  assert.equal(a.bag.bike,2)
  advance(s,a,46,request)
  assert.notEqual(s.cars.at(-1)!.id,bike.id)
})

test('cancel, movement, last-tick collision, mode transitions and loss of material abort for free',()=>{
  for(const why of ['cancel','move','busy','traffic','knocked','lost','ended','switched']){
    const {s,a,b}=match()
    const n=s.cars.length
    a.bag.bike=1
    advance(s,a,1,use('bike'))
    advance(s,a,44)
    assert.equal(a.task?.kind,'deploy')
    const input=neutral()
    if(why==='cancel')input.actions=['cancel']
    if(why==='move')input.moveZ=1
    if(why==='busy')input.commands=[{op:'drop',id:'spark'}]
    portableAction(s,a,input,1/30)
    if(why==='traffic')place(s,b,0,21.2)
    if(why==='knocked')a.down=true
    if(why==='lost')delete a.bag.bike
    if(why==='ended')s.phase='over'
    if(why==='switched')a.motion='air'
    settlePortableVehicles(s)
    assert.equal(a.task,null,why)
    assert.equal(a.bag.bike,why==='lost'?undefined:1,why)
    assert.equal(s.cars.length,n,why)
  }
})

test('competing loose-item deployments and last-tick theft never fall back to an owner bag',()=>{
  const {s,a,b}=match()
  place(s,b,1,24,Math.PI)
  const source=spawnLoot(s,a,'bike')
  const cmd=use('deploy:'+source.id)
  a.bag.bike=b.bag.bike=1
  for(const p of [a,b]){portableAction(s,p,cmd,1/30);assert.equal(p.task?.kind,'deploy')}
  for(const p of [a,b])portableAction(s,p,neutral(),1.5)
  settlePortableVehicles(s)
  assert.equal(s.cars.filter(c=>c.kind==='bike').length,1)
  assert.equal(s.loot.includes(source),false)
  assert.equal(a.bag.bike,1)
  assert.equal(b.bag.bike,1)
  assert.equal(b.task,null)
  const stolen=spawnLoot(s,b,'bike')
  advance(s,b,1,use('deploy:'+stolen.id))
  assert.equal(s.players[1].task?.kind,'deploy')
  assert.ok(take(s,a,stolen))
  advance(s,b,45)
  assert.equal(s.cars.filter(c=>c.kind==='bike').length,1)
  assert.equal(b.bag.bike,1)
  const cache=spawnLoot(s,b,'bike',1,'cache-X')
  assert.equal(portablePlacement(s,b,'deploy:'+cache.id),undefined)
})

test('a bike must still be stopped, empty, reachable and fit the pack at commit time',()=>{
  for(const why of ['occupied','moving','full','far','cargo']){
    const {s,a,b}=match()
    a.bag.bike=1
    advance(s,a,46,use('bike'))
    const c=foldableBike(s,a)!
    assert.ok(c)
    advance(s,a,1,use('fold:'+c.id))
    portableAction(s,a,neutral(),1)
    if(why==='occupied')b.car=c.id
    if(why==='moving')c.speed=-1
    if(why==='full')a.bag.bandage=60
    if(why==='far')c.x+=8
    if(why==='cargo')c.trunk=[s.loot[0]]
    settlePortableVehicles(s)
    assert.ok(s.cars.includes(c))
    assert.equal(a.bag.bike,undefined)
    assert.equal(a.task,null)
    assert.equal(foldableBike(s,a),undefined)
  }
})

test('a raft can launch from shore or the surface, never on dry ground, while diving, or back into a bag',()=>{
  const {s,a}=match()
  a.bag.raft=1
  advance(s,a,61,use('raft'))
  assert.equal(a.bag.raft,1)
  place(s,a,0,51.5,Math.PI)
  a.bag.raft=1
  advance(s,a,61,use('raft'))
  const raft=s.cars.at(-1)!
  assert.equal(raft.kind,'raft')
  assert.equal(raft.y,-.21)
  assert.equal(raft.fuel,undefined)
  assert.equal(a.bag.raft,undefined)
  Object.assign(a,{motion:'swim',x:raft.x+2,z:raft.z,y:-1.22})
  advance(s,a,40,use('fold:'+raft.id))
  assert.ok(s.cars.includes(raft))
  assert.equal(a.bag.raft,undefined)
  Object.assign(a,{x:0,z:-59,y:-2,yaw:Math.PI/2,bag:{raft:1,bike:1}})
  assert.equal(portablePlacement(s,a,'raft'),undefined)
  a.y=-1.22
  assert.equal(portablePlacement(s,a,'bike'),undefined)
  assert.ok(portablePlacement(s,a,'raft'))
})
