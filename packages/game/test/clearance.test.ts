import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,guns,modelEnds,neutral,predict,step,weapon,world,type Input} from '../src/index.js'

const dt=1/30
function fixture(id='pulse',mods:string[]=[],gap=.48){
  const s=createGame({mode:'training',difficulty:'normal',seed:87,teamSize:1,bots:false},[{id:'user',team:0,name:'Pilot'}])
  const p=s.players[0],w=weapon(id,mods)
  Object.assign(p,{x:13,y:3.5,z:-8+gap,slot:guns[id].slot})
  p.slots[p.slot]=w
  const tick=(options:Partial<Input>={})=>{
    const input={...neutral(),...options},copy=structuredClone(p)
    predict(s,copy,input,dt)
    step(s,{user:input},dt)
    assert.equal(copy.wallPose,p.wallPose)
    assert.equal(copy.aim,p.aim)
    assert.equal(copy.slots[p.slot]?.ammo,p.slots[p.slot]?.ammo)
  }
  return {s,p,w,tick}
}

test('clearance follows each game model and accounts for the longer tip',()=>{
  for(const [key,g] of Object.entries(guns)){
    if(g.mag)assert.ok(modelEnds[key]>0,key)
  }
  for(const [id,gap,mods,expected] of [
    ['surge',.78,[],-1],['bolt',.78,[],undefined],['bolt',.44,[],1],
    ['pulse',1.1,[],undefined],['pulse',1.1,['suppressor'],-1],['blade',.4,[],undefined]
  ] as const){
    const {p,tick}=fixture(id,[...mods],gap)
    tick()
    assert.equal(p.wallPose,expected,id)
  }
})

test('close contact diverts game shots vertically, preserving held aim over the edge',()=>{
  for(const aim of ['ads','hip'] as const)for(const pitch of [0,.35]){
    const {p,s,tick}=fixture()
    const held={aim,pitch,fire:true}
    tick(held)
    assert.equal(p.wallPose,pitch===0?-1:1)
    assert.notEqual(p.aim,'ads')
    const first=s.events.find(e=>e.kind==='shot')!
    assert.ok(first.aimY! * p.wallPose! >1.49)
    if(pitch===0)assert.ok(s.events.some(e=>e.kind==='impact'&&e.y<p.y+.2))
    for(let n=0;n<43;n++)tick({...held,moveX:1})
    assert.equal(p.wallPose,undefined)
    assert.equal(p.aim,aim)
    const last=s.events.filter(e=>e.kind==='shot').at(-1)!
    assert.ok(last.x>14.25&&Math.abs(last.aimY!)<1.2)
  }
})

test('shoulder stays in its regular pose while moving out from and back behind cover',()=>{
  const {s,p,tick}=fixture()
  tick()
  assert.equal(p.wallPose,-1)
  const held={aim:'shoulder' as const,fire:true}
  tick(held)
  assert.equal(p.wallPose,undefined)
  assert.ok(s.events.some(e=>e.kind==='impact'&&e.surface&&Math.abs(e.z+8)<.01))
  for(const moveX of [1,-1]){
    for(let n=0;n<35;n++){
      tick({...held,moveX})
      assert.equal(p.aim,'shoulder')
      assert.equal(p.wallPose,undefined)
    }
    assert.equal(p.x>14.25,moveX===1)
  }
  assert.ok(s.events.some(e=>e.kind==='shot'&&e.x>14.25))
  tick()
  assert.equal(p.wallPose,-1)
})

test('opened doors release the pose and switching equipment clears stale obstruction',()=>{
  const {s,p,tick}=fixture()
  const door=world('training').boxes.find(b=>b.kind==='door'&&b.x===23)!
  Object.assign(p,{x:door.x,z:door.z+.56})
  tick()
  assert.ok(p.wallPose)
  s.doors[door.id]=true
  tick()
  assert.equal(p.wallPose,undefined)
  s.doors[door.id]=false
  tick()
  assert.ok(p.wallPose)
  tick({actions:['holster']})
  assert.equal(p.wallPose,undefined)
})
