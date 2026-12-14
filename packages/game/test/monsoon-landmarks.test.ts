import {quarryLabel} from '../src/monsoonQuarry.js'
import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,BLUE_ZONE_CLOSE_TIME,createGame,ground,nearby,neutral,predict,promptFor,
  step,world,zonePlan} from '../src/index.js'
import {clear} from '../src/collision.js'

const map=world('sanhok')
const names=['Bootcamp','Pai Nan','Quarry','Paradise Resort']

test('Monsoon: four populated landmarks, without steering final circles into the channel or pit',()=>{
  const labels=[...map.places,...(map.landmarks??[])]
  for(const name of names){
    const matches=labels.filter(p=>p.name===name)
    assert.equal(matches.length,1,name)
    const {x,z}=matches[0]
    assert.ok(map.loot.filter(p=>Math.hypot(p.x-x,p.z-z)<55).length>=6,name+' has no nearby supplies')
    assert.ok(!world('br').places.some(p=>p.name===name))
  }
  assert.deepEqual(map.landmarks?.map(p=>p.name).sort(),['Ban Tai','Cave','Docks','Lakawi','Na Kham','Pai Nan','Quarry','Tambang','Tat Mok'])
  // Visual-only pins must not become randomly selected endgame destinations.
  const s=match(),sampled=new Set<string>()
  for(let seed=1;seed<=512;seed++){
    const {x,z}=zonePlan(seed,BLUE_ZONE_CLOSE_TIME,'sanhok').current
    const district=map.places.find(p=>Math.hypot(p.x-x,p.z-z)<=20.1)
    const y=ground('sanhok',x,z)
    assert.ok(district&&y>0&&clear(s,x,y,z,1.82),'unsafe final circle for seed '+seed)
    sampled.add(district.name)
  }
  assert.equal(sampled.size,map.places.length)
})

function match(){
  const s=createGame({mode:'br',brMap:'sanhok',seed:71,bots:false,difficulty:'normal',teamSize:1},
    [{id:'p',name:'Visitor',team:0},{id:'q',name:'Other',team:1}])
  s.phase='playing'
  s.time=0
  return s
}

test('Monsoon: approach every doorway, open it through Interact, walk inside and reach the supplies',()=>{
  const s=match(),p=s.players[0]
  for(const b of architecture('sanhok')){
    const door=b.parts.find(part=>part.kind==='door')!
    const yaw=b.front===1?0:Math.PI
    const location='room '+b.x+','+b.z
    Object.assign(p,{x:door.x,z:door.z+1.25*b.front,y:b.y,motion:'ground',vx:0,vy:0,vz:0,yaw})
    assert.ok(clear(s,p.x,p.y,p.z,1.82),location)
    assert.equal(promptFor(s,p),'Open door',location)
    step(s,{p:{...neutral(),yaw,actions:['interact']}},1/30)
    assert.ok(s.doors[door.id],location)
    for(let i=0;i<120&&(p.z-b.z)*b.front>.15;i++)
      predict(s,p,{...neutral(),yaw,moveZ:1},1/30)
    assert.ok(Math.hypot(p.x-b.x,p.z-b.z)<.2,location+' blocked')
    assert.ok(nearby(s,p).some(l=>l.x===b.x&&l.z===b.z),location+' inaccessible loot')
  }
})

test('Monsoon: walk the Pai Nan road bridge and the dry quarry ramps with the whole fleet parked',()=>{
  const s=match(),p=s.players[0]
  function cross(x:number,z:number,u:number,v:number) {
    Object.assign(p,{x,z,y:ground('sanhok',x,z),motion:'ground',vx:0,vy:0,vz:0})
    assert.ok(clear(s,x,p.y,z,1.82))
    const input={...neutral(),moveZ:1,yaw:Math.atan2(u-x,z-v)}
    const distance=()=>Math.hypot(p.x-u,p.z-v)
    const ticks=Math.ceil(distance()*12+30)
    for(let i=0;i<ticks&&distance()>.2;i++){
      predict(s,p,input,1/30)
      assert.ok(p.y>0&&p.motion==='ground','not a dry crossing at '+p.x+','+p.z)
    }
    assert.ok(distance()<=.2,'route blocked at '+p.x+','+p.z)
  }
  // The haul road follows a diagonal grade, not a flat overlay.
  cross(-106,90,-30,90)
  cross(-30,90,-106,90)
  const {x,z}=quarryLabel
  cross(x-40,z+40,x+33,z-33)
  cross(x+33,z-33,x-40,z+40)
})
