import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,makeDelta,neutral,step,trajectory,world} from '../src/index.js'
import {ordnance} from '../src/combat.js'

function scene(){
  const s=createGame({mode:'training',seed:4,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'Pilot',team:0}])
  const p=s.players[0]
  Object.assign(p,{x:0,y:3.5,z:0,yaw:0,pitch:0,hp:100})
  const trigger=(kind:string,x=0,z=-2,y=4.2)=>{
    s.projectiles.push({kind,x,y,z,owner:p.id,vx:0,vy:0,vz:0,time:0,landed:true})
    ordnance(s,1/30)
  }
  const advance=(frames:number)=>{for(let i=0;i<frames;i++)step(s,{p:neutral()},1/30)}
  return {s,p,trigger,advance}
}

test('solid cargo hides every sample and blocks both effects',()=>{
  const {p,trigger}=scene()
  Object.assign(p,{x:-15,z:-12})
  trigger('frag',-11,-12)
  trigger('flash',-11,-12)
  assert.equal(p.hp,100)
  assert.equal(p.flash,0)
  assert.equal(p.ringing,undefined)
})

test('flash strength follows view direction, ringing outlasts the rear pulse',()=>{
  const front=scene(),back=scene()
  front.trigger('flash')
  back.p.yaw=Math.PI
  back.trigger('flash')
  assert.ok(front.p.flash>4)
  assert.ok(back.p.flash<1&&back.p.flash>0)
  back.advance(25)
  assert.equal(back.p.flash,0)
  assert.ok(back.p.ringing)
})

test('area growth, charring, lingering fire and smoke cleanup reach a remote client',()=>{
  const {s,p,trigger,advance}=scene()
  const prev=structuredClone(s)
  const door=world('training').boxes.find(b=>b.kind==='door'&&b.x===23)!
  Object.assign(p,{x:door.x,z:door.z+1,aim:'ads'})
  trigger('fire',door.x,door.z+.3)
  assert.equal(s.burntDoors?.[door.id],true)
  assert.equal(p.aim,'hip')
  assert.ok(p.burn)
  const remote=applyDelta(prev,JSON.parse(JSON.stringify(makeDelta(prev,s))))
  assert.deepEqual(remote.burntDoors,s.burntDoors)
  assert.deepEqual(remote.areas,s.areas)
  assert.equal(remote.players[0].burn,p.burn)
  advance(50)
  assert.ok(s.areas[0].radius>4)
  p.x+=6
  const hp=p.hp
  advance(25)
  assert.ok(p.burn&&p.burn<4&&p.hp<hp)
  trigger('smoke',door.x,door.z+1)
  assert.equal(p.burn,0)
  assert.deepEqual(s.areas.map(a=>a.kind),['smoke'])
})

test('timed zone waits for the ground, expands, ticks through cover and collapses',()=>{
  const {s,p,advance}=scene()
  Object.assign(p,{x:-15,z:-12})
  s.projectiles.push({x:-11,y:6,z:-12,vx:0,vy:0,vz:0,time:.1,kind:'rift',owner:'p'})
  advance(10)
  assert.equal(s.areas.length,0)
  advance(25)
  assert.ok(s.areas[0].radius>0&&s.areas[0].radius<2)
  assert.equal(p.hp,100)
  advance(140)
  assert.equal(s.areas[0].radius,10)
  assert.ok(p.hp<100&&p.hp%5===0)
  advance(153)
  assert.ok(s.areas[0].radius<10)
  advance(Math.ceil(s.areas[0].time*30)+2)
  assert.equal(s.areas.length,0)
})

test('preview inherits movement and produces no audio or side effects',()=>{
  const {s,p}=scene()
  const before=structuredClone(s.events)
  const high=trajectory(s,p)
  p.vx=3
  const shifted=trajectory(s,p)
  assert.ok(Math.abs(shifted[1].x-high[1].x-.1)<1e-6)
  p.lowToss=true
  const low=trajectory(s,p)
  assert.ok(low[0].y<high[0].y)
  assert.ok(low.length<high.length)
  assert.deepEqual(s.events,before)
})
