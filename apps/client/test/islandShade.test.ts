import test from 'node:test'
import assert from 'node:assert/strict'
import type {Box} from '@rift/game'
import {bakeIslandShade} from '../src/scene/islandShade.js'

const n=48,step=1
const receiver=(x:number,z:number)=>n*(z+n/2)+x+n/2
const caster:Box={kind:'roof',x:.5,z:.5,y:13.5,w:6,h:.5,d:4,id:'roof'}
function fixture(){
  const data=new Uint8Array(n*n*4)
  const heights=new Float32Array(n*n).fill(4)
  for(let i=0;i<data.length;i++)data[i]=(7*i+31)%256
  return {data,heights}
}

test('the directional bake preserves all sea depths and all non-red terrain masks',()=>{
  const {data,heights}=fixture()
  for(let z=1;z<8;z++)for(let x=0;x<8;x++){
    const i=receiver(x,z)
    heights[i]=-z*.8
    data[4*i]=Math.max(0,Math.round(128+20*heights[i]))
  }
  const original=data.slice()
  bakeIslandShade(data,heights,n,step,[caster])
  for(let i=0;i<data.length;i++){
    if(i%4||heights[i/4]<0)assert.equal(data[i],original[i])
    else assert.ok(data[i]>=128)
  }
})

test('terrain, eaves and tree shade fall away from the sun without wrapping at the border',()=>{
  const {data,heights}=fixture()
  const sample=(x:number,z:number)=>data[4*receiver(x,z)]
  bakeIslandShade(data,heights,n,step,[caster,{...caster,x:22.5,z:21.5}])
  assert.equal(sample(-7,-4),128)
  assert.equal(sample(-23,-23),128)
  assert.equal(sample(17,10),128)
  assert.ok(sample(7,4)>240)
  const pine={...caster,kind:'pine',y:4,h:10,w:.5,d:.5}
  bakeIslandShade(data,heights,n,step,[pine])
  assert.ok(sample(7,4)>sample(0,0))
  assert.equal(sample(-7,-4),128)
  heights[receiver(0,0)]=15
  bakeIslandShade(data,heights,n,step,[])
  assert.ok(sample(5,3)>220)
  assert.equal(sample(-5,-3),128)
})

test('shade overlaps are order-independent and do not accumulate on restart',()=>{
  const {data,heights}=fixture()
  const second={...caster,kind:'rock',x:4.5,y:4,h:4}
  bakeIslandShade(data,heights,n,step,[caster,second])
  const baseline=data.slice()
  bakeIslandShade(data,heights,n,step,[second,caster,caster])
  assert.deepEqual(data,baseline)
})
