import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,predict,previewMotion,promptFor,step,type Input,type Player} from '../src/index.js'
import {clear,height} from '../src/collision.js'
import {move} from '../src/movement.js'

const dt=1/30
const forward={...neutral(),moveZ:1,sprint:true}
const gap=(a:Player,b:Player)=>Math.hypot(a.x-b.x,a.z-b.z)

function pair(team=1){
  const s=createGame({mode:'training',bots:false,teamSize:1,seed:8,difficulty:'normal'},
    [{id:'a',name:'Alice',team:0},{id:'b',name:'Bob',team}])
  s.players=s.players.slice(0,2)
  s.phase='playing'
  const [a,b]=s.players
  Object.assign(a,{x:0,z:21,slot:0})
  Object.assign(b,{x:0,z:18,slot:0})
  return {s,a,b}
}

test('teammates, enemies and bots stop a walking or running player without being pushed',()=>{
  for(const team of [0,1])for(const bot of [false,true])for(const walk of [true,false]){
    const {s,a,b}=pair(team)
    b.bot=bot
    const still=structuredClone(b)
    for(let j=0;j<90;j++)move(s,a,{...forward,sprint:!walk,walk},dt,false)
    assert.ok(Math.abs(a.z-b.z-.64)<1e-6)
    assert.ok(Math.abs(a.vz)<1e-6)
    assert.deepEqual(b,still)
    move(s,a,{...neutral(),moveZ:-1},dt,false)
    assert.ok(gap(a,b)>.64)
  }
})

test('opposing runners never swap sides in either seat order, even across a long movement segment',()=>{
  for(const hz of [30,60,90])for(const reverse of [false,true]){
    const {s,a,b}=pair()
    if(reverse)s.players.reverse()
    for(let n=0;n<hz;n++){
      step(s,{a:forward,b:{...forward,yaw:Math.PI}},1/hz)
      assert.ok(a.z-b.z>=.64-1e-6)
    }
    assert.ok(gap(a,b)<.641)
  }
  const {s,a,b}=pair()
  a.vz=-60
  move(s,a,forward,.12,false)
  assert.ok(Math.abs(a.z-b.z-.64)<1e-6)
})

test('prediction, repeated replay and sub-tick preview use the same obstacle and skip the local snapshot ID',()=>{
  const {s,a,b}=pair(0)
  const copy=structuredClone(a),snapshot=structuredClone(s)
  for(let i=0;i<25;i++)predict(s,copy,forward,dt)
  assert.deepEqual(s,snapshot)
  for(let i=0;i<25;i++)step(s,{a:forward},dt)
  assert.ok(Math.abs(a.z-copy.z)<1e-7)
  assert.ok(Math.abs(a.z-b.z-.64)<1e-6)
  const view=previewMotion(s,copy,forward,dt/2).actor
  assert.ok(Math.abs(view.z-copy.z)<1e-7)
})

test('players may leave overlapping spawns or exits without being pulled or passing deeper through',()=>{
  const {s,a,b}=pair()
  a.z=b.z
  move(s,a,neutral(),dt,false)
  assert.equal(gap(a,b),0)
  move(s,a,forward,dt,false)
  assert.ok(a.z<b.z)
  Object.assign(a,{z:b.z+.15,vz:0})
  move(s,a,forward,dt,false)
  assert.ok(Math.abs(a.z-b.z-.15)<1e-6)
  for(let i=0;i<20;i++)move(s,a,{...neutral(),moveZ:-1},dt,false)
  assert.ok(a.z-b.z>.64)
})

test('different floors, vehicles, dead players and flight do not block, but low bodies still do',()=>{
  for(const change of [{alive:false},{car:'test'},{motion:'drive'},{motion:'plane'},{motion:'chute'},
      {motion:'fall'},{motion:'swim'},{launched:.13},{motion:'air',chuteReleased:true},{y:6.5}] as Partial<Player>[]){
    const {s,a,b}=pair()
    Object.assign(b,change)
    for(let i=0;i<30;i++)move(s,a,forward,dt,false)
    assert.ok(a.z<b.z-.64,JSON.stringify(change))
  }
  for(const low of [false,true]){
    const {s,a,b}=pair(0)
    b.down=low
    b.stance=low?'stand':'prone'
    for(let i=0;i<30;i++)move(s,a,forward,dt,false)
    assert.ok(Math.abs(a.z-b.z-.64)<1e-6)
    if(low)assert.equal(promptFor(s,a),'Revive Bob')
    Object.assign(a,{motion:'air',jumping:true,y:b.y+.7,vz:-4,vy:1})
    move(s,a,forward,dt,false)
    assert.ok(a.z-b.z<.64)
  }
})

test('glancing contact slides around a player, and redirection never enters a wall',()=>{
  const {s,a,b}=pair()
  a.x=.22
  for(let i=0;i<32;i++){
    move(s,a,forward,dt,false)
    assert.ok(gap(a,b)>=.64-1e-6)
  }
  assert.ok(a.z<b.z&&a.x>.64)
  Object.assign(a,{x:12.51,z:20,vx:0,vz:0})
  Object.assign(b,{x:12.29,z:18})
  const away:Input={...forward,moveX:-1}
  for(let i=0;i<72;i++){
    move(s,a,i<27?forward:away,dt,false)
    assert.ok(clear(s,a.x,a.y,a.z,height(a)))
    assert.ok(gap(a,b)>=.64-1e-6)
  }
  assert.ok(a.z<b.z&&a.x<b.x-.64)
})
