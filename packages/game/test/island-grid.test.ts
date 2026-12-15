import assert from 'node:assert/strict'
import test from 'node:test'
import {world} from '../src/world.js'
import type {Box,World} from '../src/types.js'
import {DOOR_REACH,doorCandidates,overlapsStatic,worldGrid} from '../src/worldGrid.js'

test('door prompts at either side of a cell seam keep map order and centre distance',()=>{
  for(const id of ['br','sanhok','training','tdm','foundry'] as const){
    const map=world(id),doors=map.boxes.filter(b=>b.kind==='door')
    for(const b of doors)for(const dx of [-2.41,-2.39,-.5,0,.5,2.39,2.41]){
      const x=b.x+dx,z=b.z+.03
      const matches=(d:Box)=>Math.hypot(d.x-x,d.y-b.y,d.z-z)<DOOR_REACH
      const nearby=doorCandidates(map,x,z)??[]
      assert.deepEqual(nearby.filter(matches),doors.filter(matches))
      assert.ok(nearby.every(d=>d.kind==='door'))
    }
  }
})

test('terrain clearance preserves strict edges on both islands including negative cells',()=>{
  for(const id of ['br','sanhok'] as const){
    const map=world(id)
    for(let i=0;i<map.boxes.length;i+=59){
      const b=map.boxes[i],r=3.7
      for(const x of [b.x,b.x+b.w/2+r,b.x-b.w/2-r]){
        const expected=map.boxes.some(other=>Math.abs(other.x-x)<r+other.w/2&&Math.abs(other.z-b.z)<r+other.d/2)
        assert.equal(overlapsStatic(map,x,b.z,r),expected)
      }
    }
  }
})

test('sparse 4/8 km fixtures leave unpopulated sectors empty and isolated across maps',()=>{
  for(const radius of [2000,4000]){
    const map:World={radius,boxes:[],places:[],loot:[],spawns:[],vehicles:[]}
    for(const x of [-radius+10,radius-10])for(const z of [-radius+10,radius-10]){
      map.boxes.push({id:String(map.boxes.length),kind:'door',x,y:1,z,w:1,d:.2,h:2})
    }
    assert.equal(worldGrid(map).solids.size,16)
    assert.equal(doorCandidates(map,0,0),undefined)
    for(const b of map.boxes){
      assert.deepEqual(doorCandidates(map,b.x-1,b.z-1),[b])
      assert.ok(overlapsStatic(map,b.x,b.z,.1))
      assert.equal(overlapsStatic(map,b.x,b.z-4,.2),false)
    }
  }
})
