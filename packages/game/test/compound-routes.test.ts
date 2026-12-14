import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture,createGame,ground,neutral,predict,promptFor,roadDistance,step,world} from '../src/index.js'
import {clear,floor,overlapsCar} from '../src/collision.js'

const map=world('br')
const dt=1/30

// Route waypoints use the named place as their origin. Exercise the player
// controller (including its real inertia) rather than ray-testing centre lines.
function visit(name:string,dx:number,dz:number) {
  const {x,z}=map.places.find(p=>p.name===name)!
  const y=ground('br',x,z)
  const s=createGame({mode:'br',bots:false,seed:37,difficulty:'normal',teamSize:1},[
    {id:'p',name:'Visitor',team:0},{id:'q',name:'Other',team:1}
  ])
  s.phase='playing'
  s.time=0
  const p=s.players[0]
  Object.assign(p,{x:x+dx,z:z+dz,y,vx:0,vy:0,vz:0,motion:'ground'})
  assert.ok(clear(s,p.x,y,p.z,1.82))
  function walk(u:number,v:number) {
    const distance=()=>Math.hypot(x+u-p.x,z+v-p.z)
    const limit=Math.ceil((distance()/2+1)/dt)
    let peak=p.y
    for(let n=0;n<limit&&distance()>.16;n++){
      const yaw=Math.atan2(x+u-p.x,p.z-z-v)
      predict(s,p,{...neutral(),yaw,moveZ:1},dt)
      peak=Math.max(peak,p.y)
      assert.ok(clear(s,p.x,p.y,p.z,1.82),'overlap on '+name+' route')
    }
    assert.ok(distance()<.2,name+' stopped at '+[p.x-x,p.z-z]+' before '+[u,v])
    return peak-y
  }
  function enterWarehouse() {
    const home=architecture('br').find(b=>b.home==='warehouse'&&b.x===x+17&&b.z===z-15)!
    const door=home.parts.find(part=>part.kind==='door')!
    walk(home.x-x,-5)
    walk(home.x-x,door.z-z+1.25)
    assert.equal(promptFor(s,p),'Open door')
    step(s,{p:{...neutral(),actions:['interact']}},dt)
    assert.ok(s.doors[door.id])
    walk(home.x-x,home.z-z)
    assert.ok(s.loot.some(item=>Math.hypot(item.x-p.x,item.z-p.z)<1))
  }
  return {s,p,x,y,z,walk,enterWarehouse}
}

test('North Array: climb the high walk both ways; cross underneath to the warehouse',()=>{
  const deck=map.boxes.find(b=>b.kind==='gantry')!
  const atop=visit('North Array',-18,-31)
  assert.equal(atop.walk(18,-31),3.25)
  assert.equal(atop.p.y,atop.y)
  assert.equal(atop.walk(-18,-31),3.25)
  assert.equal(atop.p.y,atop.y)
  assert.equal(floor(atop.s,deck.x,deck.z,100),deck.y+deck.h)
  const lane=visit('North Array',0,-36)
  assert.equal(lane.walk(0,-5),0)
  lane.enterWarehouse()
})

test('Cinder Port: walk both freight arches, the cross aisle and the two exterior lanes',()=>{
  const lane=visit('Cinder Port',1.8,-33)
  assert.equal(lane.walk(1.8,-21),0)
  assert.equal(lane.walk(-1.8,-21),0)
  assert.equal(lane.walk(-1.8,-5),0)
  lane.enterWarehouse()
  for(const dir of [-1,1]){
    const side=visit('Cinder Port',dir*6.75,-33)
    side.walk(dir*6.75,-21)
    side.walk(-dir*6.75,-21)
    side.walk(-dir*6.75,-5)
  }
  for(const offset of [-14.5,-28]){
    assert.equal(clear(lane.s,lane.x,lane.y,lane.z+offset,1.82),false)
  }
})

test('new structures sit on level pads clear of streets, vehicles and spawn anchors',()=>{
  const {s}=visit('North Array',0,-36)
  const first=map.boxes.findIndex(b=>b.kind==='gantry')
  const additions=map.boxes.slice(first,first+41)
  assert.equal(additions.filter(b=>b.kind==='cargo').length,6)
  const anchors=[...map.loot,...map.spawns,...map.vehicles,...s.loot.filter(l=>l.item==='bike')]
  for(const b of additions){
    for(const u of [-.5,.5])for(const v of [-.5,.5]){
      const x=b.x+b.w*u,z=b.z+b.d*v
      assert.equal(ground('br',x,z),ground('br',b.x,b.z))
      assert.ok(roadDistance('br',x,z)>5)
    }
    assert.ok(!s.cars.some(c=>overlapsCar(c,b)))
    for(const point of anchors){
      assert.ok(Math.abs(point.x-b.x)>b.w/2+.5||Math.abs(point.z-b.z)>b.d/2+.5)
    }
  }
})
