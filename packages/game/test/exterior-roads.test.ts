import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorHeight,exteriorSurface} from '../src/exteriorElevation.js'
import {exteriorBridgeHeight,exteriorBridges,exteriorDeckHeight,exteriorRoadDistance,exteriorRoads} from '../src/exteriorRoads.js'

for(const [map,count] of [['br',6],['sanhok',6]] as const){
  test(map+': the entire metric road network is dry and graded at one-metre intervals',()=>{
    let metres=0
    for(const {id,width,points} of exteriorRoads(map))for(let n=1;n<points.length;n++){
      const a=points[n-1],b=points[n],dx=b.x-a.x,dz=b.z-a.z
      const length=Math.hypot(dx,dz),steps=Math.ceil(length)
      const side=(width/2-.5)/length
      assert.ok(length>0&&width>6)
      metres+=length
      let last=exteriorSurface(map,a.x,a.z)
      for(let i=1;i<=steps;i++){
        const x=a.x+dx*i/steps,z=a.z+dz*i/steps
        const y=exteriorSurface(map,x,z)
        assert.ok(y>0&&Math.abs(y-last)<.12*length/steps,id+' longitudinal grade')
        if(i%5===1){
          assert.ok(exteriorRoadDistance(map,x,z)<1e-6)
          for(const k of [-side,side]){
            const edge=exteriorHeight(map,x-k*dz,z+k*dx)
            assert.ok(edge>0&&Math.abs(edge-y)<.7,id+' road edge')
          }
        }
        last=y
      }
    }
    assert.ok(metres>(map==='br'?45000:18000))
  })

  test(map+': slanted spans have flush approaches, exact deck edges and a separate bed',()=>{
    const bridges=exteriorBridges(map)
    assert.equal(bridges.filter(b=>!b.lift).length,count)
    assert.equal(bridges.filter(b=>b.lift).length,map==='sanhok'?1:0)
    for(const b of bridges){
      assert.ok(Math.abs(Math.hypot(b.dx,b.dz)-1)<1e-8)
      const point=(s:number,t:number)=>[b.x+b.dx*s-b.dz*t,b.z+b.dz*s+b.dx*t] as const
      for(const k of [-1,1]){
        for(const t of [0,-b.width/2,b.width/2]){
          const [x,z]=point(k*b.length/2,t)
          assert.equal(exteriorDeckHeight(map,x,z),b.y)
          assert.ok(Math.abs(exteriorHeight(map,x,z)-b.y)<.03,b.id+' abutment')
          const outside=point(k*(b.length/2+.01),t)
          assert.equal(exteriorDeckHeight(map,...outside),undefined)
          assert.ok(Math.abs(exteriorSurface(map,...outside)-b.y)<.03,b.id+' approach lip')
        }
        const shoulder=point(0,k*(b.width/2+.1))
        assert.equal(exteriorDeckHeight(map,...shoulder),undefined)
        assert.ok(exteriorSurface(map,...shoulder)<-2)
      }
      for(let s=-b.length/2;s<b.length/2;s+=2){
        const [x,z]=point(s,0)
        assert.ok(Math.abs(exteriorSurface(map,x,z)-exteriorBridgeHeight(b,s))<1e-6)
        assert.ok(exteriorRoadDistance(map,x,z)<1e-6)
      }
      assert.ok(exteriorHeight(map,b.x,b.z)<-3,b.id+' water below')
    }
  })
}
