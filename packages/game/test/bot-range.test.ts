import test from 'node:test'
import assert from 'node:assert/strict'
import {botInput,canSee,createGame,ground,NETWORK_HZ,step,weapon} from '../src/index.js'

const dt=1/NETWORK_HZ
function encounter(first:string,second:string,d:number){
  const s=createGame({mode:'br',bots:false,difficulty:'normal',teamSize:1,seed:5},[
    {id:'bot',team:0,name:'Bot'},{id:'other',team:1,name:'Other'}])
  s.loot=[]
  s.time=0
  s.phase='playing'
  const [p,other]=s.players
  const x=-54,z=48
  Object.assign(p,{bot:true,motion:'ground',x,z,y:ground('br',x,z),yaw:0,slot:1,bag:{}})
  p.slots[1]=weapon(first)
  p.slots[2]=weapon(second)
  function place(distance:number){
    Object.assign(other,{motion:'ground',x,y:ground('br',x,z-distance),z:z-distance,hp:1000})
    assert.ok(canSee(s,p,other))
  }
  place(d)
  return {s,p,other,place,input:()=>botInput(s,p,dt)}
}

test('distance preferences work in either slot and across game families',t=>{
  t.mock.method(Math,'random',()=>.5)
  for(const close of ['frost','flux'])for(const far of ['pulse','storm','prism','surge']){
    for(const [d,best] of [[6,close],[78,far]] as const){
      const {p,input}=encounter(close,far,d)
      p.slot=best===far?1:2
      const i=input()
      assert.ok(i.actions.includes(best===far?'slot2':'slot1'),[close,far,d].join('/'))
      assert.equal(i.fire,false)
      assert.ok(!i.actions.includes('reload'))
    }
  }
  assert.ok(encounter('frost','flux',18).input().actions.includes('slot2'))
  assert.ok(encounter('flux','pulse',36).input().actions.includes('slot2'))
  assert.ok(encounter('surge','storm',36).input().actions.includes('slot2'))
  assert.ok(encounter('storm','surge',78).input().actions.includes('slot2'))
})

test('actual BR controller draws the selected item before first use',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {s,p}=encounter('frost','storm',78)
  const first=p.slots[1]!.ammo
  step(s,{},dt)
  assert.equal(p.slot,2)
  assert.equal(p.task?.kind,'switch')
  for(let n=0;n<60&&!s.events.some(e=>e.kind==='shot');n++)step(s,{},dt)
  assert.equal(s.events.find(e=>e.kind==='shot')?.item,'storm')
  assert.equal(p.slots[1]!.ammo,first)
})

test('minor distance changes, brief reversed contact and lost sight do not oscillate',t=>{
  t.mock.method(Math,'random',()=>.5)
  for(const slot of [1,2]){
    const {p,s,place,input}=encounter('flux','pulse',22)
    p.slot=slot
    for(const d of [22,23,22,23]){
      place(d)
      s.time+=.25
      assert.ok(!input().actions.some(a=>a.startsWith('slot')))
    }
  }
  const {s,p,other,input,place}=encounter('surge','frost',6)
  assert.ok(input().actions.includes('slot2'))
  p.slot=2
  place(78)
  s.time=1.1
  assert.ok(!input().actions.includes('slot1'))
  other.motion='plane'
  s.time=2
  assert.ok(!input().actions.includes('slot1'))
  other.motion='ground'
  s.time=2.25
  assert.ok(input().actions.includes('slot1'))
})

test('dry slots never fire or reload while switching, and a refill is possible after contact',t=>{
  t.mock.method(Math,'random',()=>.5)
  const {p,s,other,input}=encounter('pulse','flux',78)
  p.slots[1]!.ammo=0
  p.bag.cell=10
  const i=input()
  assert.ok(i.actions.includes('slot2'))
  assert.ok(!i.actions.includes('reload'))
  assert.equal(i.fire,false)
  p.slot=2
  other.motion='plane'
  s.time=2
  assert.ok(input().actions.includes('slot1'))
  p.slot=1
  assert.ok(input().actions.includes('reload'))
  p.bag={}
  p.slots[2]=weapon('orb')
  p.slots[3]=weapon('repairKit')
  p.slots[4]=weapon('spareTire')
  other.motion='ground'
  s.time=3
  const empty=input()
  assert.equal(empty.fire,false)
  assert.ok(!empty.actions.some(a=>a.startsWith('slot')||a==='reload'))
})
