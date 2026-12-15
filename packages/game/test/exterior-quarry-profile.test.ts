import assert from 'node:assert/strict'
import test from 'node:test'
import {
  exteriorHeight,exteriorNetwork,exteriorQuarryAccess,exteriorQuarryBounds,
  exteriorQuarryPonds,exteriorQuarryWater,exteriorSurface,
} from '../src/exteriorElevation.js'

const map='sanhok'
const ground=(x:number,z:number)=>exteriorHeight(map,x,z)
const water=(x:number,z:number)=>exteriorQuarryWater(map,x,z)
const {minX,maxX,minZ,maxZ}=exteriorQuarryBounds

test('the quarry has two independent shallow ponds and remains above the sea datum',()=>{
  const width=maxX-minX+1,depth=maxZ-minZ+1
  const wet=new Uint8Array(width*depth)
  const levels=exteriorQuarryPonds.map(p=>p.water)
  const areas:number[]=[],maxDepth=[0,0]
  for(let z=minZ;z<=maxZ;z++)for(let x=minX;x<=maxX;x++){
    const y=ground(x,z),surface=water(x,z)
    assert.ok(y>0)
    if(surface===undefined)continue
    const i=levels.indexOf(surface)
    assert.ok(i>=0)
    assert.ok(surface>y&&surface-y<2.25)
    maxDepth[i]=Math.max(maxDepth[i],surface-y)
    wet[(z-minZ)*width+x-minX]=i+1
  }
  for(let i=0;i<wet.length;i++){
    if(!wet[i])continue
    const label=wet[i],queue=[i]
    wet[i]=0
    for(let j=0;j<queue.length;j++){
      const k=queue[j]
      for(const next of [k%width?k-1:-1,k%width!==width-1?k+1:-1,k-width,k+width]){
        if(wet[next]!==label)continue
        wet[next]=0
        queue.push(next)
      }
    }
    areas.push(queue.length)
  }
  assert.equal(areas.length,2)
  assert.ok(areas[0]>350&&areas[0]*3<areas[1],'short northern pond and long southern pond')
  assert.ok(maxDepth[0]>1&&maxDepth[1]>1.5)
  assert.equal(exteriorQuarryWater('br',620,360),undefined)
  assert.equal(water(663,416),undefined,'the highway remains between the ponds')
})

test('the excavation is bounded and leaves the graded road and shoulders unchanged',()=>{
  const old=exteriorNetwork(map)
  let road=0,cuts=0
  for(let z=minZ-1;z<=maxZ+1;z++)for(let x=minX-1;x<=maxX+1;x++){
    const baseline=old.height(x,z),y=ground(x,z)
    const onGrade=old.roadDistance(x,z)<=13.5
    if(onGrade||x<=minX||x>=maxX||z<=minZ||z>=maxZ)
      assert.equal(y,baseline,'changed protected terrain at '+[x,z])
    if(onGrade)road++
    if(baseline-y>3)cuts++
    assert.equal(y,exteriorSurface(map,x,z))
  }
  assert.ok(road>5000&&cuts>1200)
  for(const [x,z] of [[620,360],[663,512]]){
    assert.equal(exteriorHeight('br',x,z),exteriorNetwork('br').height(x,z))
  }
})

test('wide dry tracks descend smoothly from the road into both quarry cuts',()=>{
  for(const route of exteriorQuarryAccess){
    const a=route[0],b=route.at(-1)!
    assert.ok(ground(a.x,a.z)-ground(b.x,b.z)>.15)
    for(let j=1;j<route.length;j++){
      const start=route[j-1],end=route[j],dx=end.x-start.x,dz=end.z-start.z
      const distance=Math.hypot(dx,dz),n=Math.ceil(distance/.25)
      for(const side of [-2,0,2]){
        let last:number|undefined
        for(let i=0;i<=n;i++){
          const x=start.x+dx*i/n-dz*side/distance,z=start.z+dz*i/n+dx*side/distance
          const height=ground(x,z)
          assert.equal(water(x,z),undefined)
          if(last!==undefined)assert.ok(Math.abs(height-last)<.12*distance/n)
          last=height
        }
      }
    }
  }
})
