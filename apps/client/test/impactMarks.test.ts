import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,Texture,Vector3} from 'three'
import {createGame,world,type State} from '@rift/game'
import {ordnance} from '../../../packages/game/src/combat.js'
import {ImpactMarks} from '../src/scene/impactMarks.js'

function fixture(){
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:8},[{id:'pilot',team:0,name:'Player'}])
  const marks=new ImpactMarks(new Texture())
  return {s,marks}
}
function hit(s:State,x:number,z:number){
  s.projectiles.push({x,y:5,z,owner:'pilot',kind:'pulse',vx:0,vy:0,vz:-300,time:1})
  ordnance(s,1/30)
  return s.events.findLast(e=>e.kind==='impact')!
}
test('actual impacts leave one visible mark on a static face beyond the event buffer lifetime',()=>{
  const {s,marks}=fixture()
  const event=hit(s,1.48,-30)
  assert.equal(world('training').boxes[Number(event.surface)].kind,'wall')
  marks.update(s)
  marks.update(s)
  assert.equal(marks.mesh.count,1)
  const m=new Matrix4()
  marks.mesh.getMatrixAt(0,m)
  assert.ok(new Vector3().setFromMatrixPosition(m).distanceTo(event)<.01)
  assert.ok(new Vector3(0,0,1).transformDirection(m).z>.99)
  s.time=240
  s.events=[]
  marks.update(s)
  assert.equal(marks.mesh.count,1)
  s.matchId='next'
  marks.update(s)
  assert.equal(marks.mesh.count,0)
})
test('doors hide their marks while open, and show them again when closed',()=>{
  const {s,marks}=fixture()
  const e=hit(s,0,-30)
  assert.equal(world('training').boxes[Number(e.surface)].kind,'door')
  marks.update(s)
  assert.equal(marks.mesh.count,1)
  s.doors[e.surface!]=true
  marks.update(s)
  assert.equal(marks.mesh.count,0)
  s.doors[e.surface!]=false
  marks.update(s)
  assert.equal(marks.mesh.count,1)
})
test('a player or solid car body before a wall occludes it and generates no decal',()=>{
  for(const actor of ['car','player']){
    const {s,marks}=fixture()
    Object.assign(actor==='car'?s.cars[0]:s.players[1],{x:1.48,y:actor==='car'?4:3.5,z:-29})
    const event=hit(s,1.48,-26)
    assert.equal(event.surface,undefined)
    marks.update(s)
    assert.equal(marks.mesh.count,0)
  }
})
test('a visible fence through the Jeep window remains a decal candidate',()=>{
  const {s,marks}=fixture()
  Object.assign(s.cars[0],{x:1.48,y:3.5,z:-29,yaw:0})
  const e=hit(s,1.48,-26)
  assert.equal(world('training').boxes[Number(e.surface)].kind,'fence')
  marks.update(s)
  assert.equal(marks.mesh.count,1)
})

test('training retains a bounded set of marks while team matches expire old ones',()=>{
  const {s,marks}=fixture()
  const e=hit(s,1.48,-30)
  s.events=Array.from({length:1000},(_,id)=>({...e,id:id+1}))
  marks.update(s)
  assert.equal(marks.mesh.count,768)
  const team=fixture()
  team.s.config.mode='tdm'
  const box=world('tdm').boxes.find(b=>b.kind==='cargo')!
  team.s.events=[{...e,x:box.x,y:box.y+1,z:box.z+box.d/2,surface:box.id}]
  team.marks.update(team.s)
  assert.equal(team.marks.mesh.count,1)
  team.s.time=91
  team.marks.update(team.s)
  assert.equal(team.marks.mesh.count,0)
})
