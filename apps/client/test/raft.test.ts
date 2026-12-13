import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {type Car,type State} from '@rift/game'
import {vehicleMeters} from '../src/vehicleMeters.js'
import {variantFrame,variantDistant} from '../src/scene/vehicleBodies.js'
import {Paddles,paddleRig} from '../src/scene/raft.js'
import {type Fleet} from '../src/scene/fleet.js'
import {cabinView,cabin} from '../src/scene/rides.js'

test('soft hull has an open cockpit, no fuel cluster, and independent paddles that stop with the occupant',()=>{
  const material=new T.MeshBasicMaterial({side:T.DoubleSide})
  const body=variantFrame('raft').mesh(material),inside=cabin('raft').mesh(material)
  const lod=variantDistant('raft').mesh(material)
  assert.ok(lod.geometry.index!.count/3<480)
  const c={id:'raft:1',kind:'raft',hp:500,rowing:1} as Car
  assert.equal(vehicleMeters(c),'')
  for(let n=0;n<4;n++){
    const ray=new T.Raycaster(cabinView(n,'raft'),new T.Vector3(0,-.11,-1).normalize(),0,4)
    assert.equal(ray.intersectObjects([body,inside]).length,0)
  }
  const rig=paddleRig().mesh(material)
  const group=new T.Group(),paddles=new Paddles(group,{get:()=>rig.clone()} as unknown as Fleet)
  const s={players:[{id:'a',car:c.id,seat:0,alive:true,aim:'hip'},{id:'b',car:c.id,seat:1,alive:true,aim:'hip'}],time:.15} as State
  paddles.update(s,c,3)
  assert.deepEqual(group.children.map(o=>o.visible),[true,true,false,false])
  const right=group.children[1].rotation.x
  c.strokes=[{id:'b',seat:1,left:.45,held:true}]
  paddles.update(s,c,3)
  assert.notEqual(group.children[1].rotation.x,right)
  assert.equal(group.children[1].scale.x,-group.children[0].scale.x)
  s.players[1].car=''
  paddles.update(s,c,3)
  assert.equal(group.children[1].visible,false)
  c.hp=0
  paddles.update(s,c,3)
  assert.ok(group.children.every(o=>!o.visible))
})
