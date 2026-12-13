import assert from 'node:assert/strict'
import test from 'node:test'
import {InstancedMesh,MeshBasicMaterial,PlaneGeometry} from 'three'
import {inletBridge,roadDistance,type Box,type MapId} from '@rift/game'
import {plantField} from '../src/scene/foliage.js'
import {cutsNear} from '../src/scene/terrainCuts.js'

const flat=()=>10
function batch(cap:number){
  const mesh=new InstancedMesh(new PlaneGeometry(),new MeshBasicMaterial(),cap)
  mesh.count=0
  return mesh
}
function grow(x:number,z:number,high=false,surface:(x:number,z:number)=>number=flat,
  roofs:Box[]=[],cuts:ReturnType<typeof cutsNear>=[],mode:MapId='br'){
  const cover={mode,roofs,surface,field:batch(13000),shrubs:batch(1200),scree:batch(500)}
  plantField(cover,x,z,high,cuts)
  for(const m of [cover.field,cover.shrubs,cover.scree])assert.ok(m.count<m.instanceMatrix.count)
  return cover
}
function stems(m:InstancedMesh){
  const data=m.instanceMatrix.array
  return Array.from({length:m.count},(_,n)=>({x:data[n*16+12],z:data[n*16+14],h:data[n*16+5]}))
}

test('island vegetation has gaps and tall stands at identical positions on both presets',()=>{
  const low=grow(100,-96),high=grow(100,-96,true)
  assert.ok(low.scree.count<high.scree.count)
  for(const id of ['field','shrubs'] as const){
    assert.ok(low[id].count>0)
    assert.equal(low[id].count,high[id].count)
    assert.deepEqual(low[id].instanceMatrix.array,high[id].instanceMatrix.array)
    assert.deepEqual(low[id].instanceColor!.array,high[id].instanceColor!.array)
  }
  const blades=stems(low.field)
  assert.ok(blades.length>5000&&blades.length<10000)
  assert.ok(blades.every(t=>t.h<.801))
  assert.ok(blades.filter(t=>t.h<.39).length>200)
  assert.ok(blades.filter(t=>t.h>.66).length>200)
  const shifted=stems(grow(104,-96).field)
  const near=({x,z}:{x:number;z:number})=>Math.hypot(x-100,z+96)<12
  assert.deepEqual(blades.filter(near),shifted.filter(near))
})

test('vegetation does not stand in water, across roads, indoors or on fresh excavation rims',()=>{
  const roof={id:'house',kind:'roof',x:16,z:12,y:12,w:8,d:8,h:1}
  const cut={x:32,z:11,depth:.72,radius:3.2}
  const cover=grow(0,8,false,x=>x<0?0:12,[roof],cutsNear([cut],0,8,36))
  assert.ok(cover.field.count>0)
  for(const m of [cover.field,cover.shrubs,cover.scree]){
    for(const {x,z} of stems(m)){
      assert.ok(x>=0&&roadDistance('br',x,z)>=4)
      assert.ok(Math.abs(x-roof.x)>4.6||Math.abs(z-roof.z)>4.6)
      assert.ok(Math.hypot(x-cut.x,z-cut.z)>cut.radius+.6)
    }
  }
  const b=inletBridge,bank=grow(128,168)
  for(const {x,z} of stems(bank.field)){
    assert.ok(Math.abs(x-b.x)>b.length/2+11||Math.abs(z-b.z)>b.width/2+.6)
  }
})

test('the pre-existing low lawn remains in compact arenas and training',()=>{
  for(const map of ['tdm','foundry','training'] as const){
    const field=stems(grow(48,16,false,flat,[],[],map).field)
    assert.ok(field.length>0&&field.every(b=>b.h<.451))
  }
})
