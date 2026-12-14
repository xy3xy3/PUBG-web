import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {architecture} from '@rift/game'
import {contactCount,roomLight} from '../src/scene/roomLight.js'
import {Surfaces,type SiteMaterials} from '../src/scene/surfaces.js'

test('window spill follows facade orientation and only appears where sills exist',()=>{
  for(const mode of ['training','tdm','foundry','br','sanhok'] as const){
    for(const b of architecture(mode)){
      const {openings:[x,front,side,rear],feet}=roomLight(b)
      const windows=b.parts.filter(a=>a.kind==='sill')
      const rearWindow=windows.find(a=>a.w>a.d&&(a.z-b.z)*b.front<0)
      assert.equal(!!rear,!!rearWindow)
      assert.equal(!!side,windows.some(a=>a.w<a.d))
      if(windows.length){
        assert.equal(Math.sign(x),b.front)
        for(const p of windows){
          const across=p.w<p.d
          const frontWall=!across&&(p.z-b.z)*b.front>0
          if(frontWall)assert.ok(Math.abs(Math.abs(p.x-b.x)-Math.abs(x/8))<.064)
          assert.ok(Math.abs((across?side:frontWall?front:rear)/16-Math.max(p.w,p.d)*.5)<.032)
        }
      }else assert.deepEqual([x,front,side,rear],[0,0,0,0])
      for(const row of feet){
        assert.ok(row.length<=contactCount)
        for(const rect of row)assert.ok(rect.every(n=>n>=-127&&n<=127))
      }
    }
  }
})

test('floor contacts are local to each storey and do not add surfaces or cover the roof',()=>{
  const buildings=architecture('training').slice(0,2)
  const builder=new Surfaces()
  const expected:number[][]=[]
  for(const b of buildings){
    const plan=roomLight(b)
    for(let l=0;l<b.levels;l++){
      builder.get('cement').box(0xffffff,b.x,b.y+b.h*l-.05,b.z,b.w,.1,b.d)
      expected.push(plan.feet[l][0])
    }
    builder.get('sheet').box(0xffffff,b.x,b.y+b.h*b.levels+.33,b.z,b.w,.08,b.d)
    builder.seal(b)
  }
  const material=new T.MeshBasicMaterial()
  const [slab,roof,...rest]=[...builder.meshes({get:()=>material} as unknown as SiteMaterials)]
  assert.equal(rest.length,0)
  assert.equal(slab.geometry.index!.count,expected.length*36)
  const {foot0,normal}=slab.geometry.attributes
  assert.ok(foot0.array instanceof Int8Array)
  let count=0
  for(let n=0;n<foot0.count;n++){
    const top=normal.getY(n)>.9
    assert.deepEqual(Array.from(foot0.array.slice(n*4,n*4+4)),top?expected[Math.floor(count++/4)]:[0,0,0,0])
  }
  assert.equal(count,4*expected.length)
  const cover=roof.geometry.attributes
  assert.equal(cover.foot0,undefined)
  for(let i=0;i<cover.story.count;i++)assert.ok(cover.story.getY(i)<0)
  material.dispose();roof.geometry.dispose();slab.geometry.dispose()
})
