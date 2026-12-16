import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorCave} from '@rift/game'
import {caveGeometry,caveSite} from '../src/exteriorCave.js'

test('the Cave lip contrasts with the inward face without repainting the passage, bridge or pool',()=>{
  const site=caveSite(),tex=new T.Texture(),{centre,pool}=exteriorCave()
  const {mesh,shell}=caveGeometry(site,{density:{value:.001},fogTint:{value:new T.Color()}},tex)
  const g=mesh.geometry,{color,surface}=g.attributes
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell)
  function sample(x:number,z:number,y=20,dx=0,dy=-1){
    const origin=new T.Vector3(centre.x+x,y,centre.z+z)
    const hit=new T.Raycaster(origin,new T.Vector3(dx,dy,0)).intersectObject(mesh)[0]
    assert.ok(hit?.face&&hit.barycoord)
    const {a,b,c}=hit.face,weights=hit.barycoord
    const rgb=new T.Vector3().fromBufferAttribute(color,a).multiplyScalar(weights.x)
    rgb.addScaledVector(new T.Vector3().fromBufferAttribute(color,b),weights.y)
    rgb.addScaledVector(new T.Vector3().fromBufferAttribute(color,c),weights.z)
    return {rgb,hex:new T.Color(...rgb.toArray()).getHex(),surface:surface.getX(a),y:hit.point.y}
  }
  for(const count of [shell,Infinity]){
    g.setDrawRange(0,count)
    const crown=sample(-9.1,9),far=sample(-15,9),wall=sample(0,9,13.5,-1,0)
    assert.ok(Math.abs(crown.y-far.y)<.001)
    assert.equal(far.hex,0x72705b)
    assert.ok(crown.rgb.y>far.rgb.y&&far.rgb.y>wall.rgb.y)
    assert.equal(sample(-8.5,9,11.5,0,1).hex,0x897e6a)
    const deck=sample(0,10),water=sample(0,7)
    assert.equal(deck.surface,1)
    assert.equal(deck.hex,0x926846)
    assert.equal(water.surface,2)
    assert.equal(water.hex,0xffffff)
    assert.ok(Math.abs(water.y-pool.level)<.001)
  }
  g.dispose();mesh.material.dispose();tex.dispose();site.uniforms.sunHeight.value.dispose()
})


test('both Cave draw ranges expose the same offset roof shelves and the uncovered shaft',()=>{
  const site=caveSite(),tex=new T.Texture(),{centre}=exteriorCave()
  const {mesh,shell}=caveGeometry(site,{density:{value:.001},fogTint:{value:new T.Color()}},tex)
  const g=mesh.geometry,{surface}=g.attributes
  for(const count of [shell,Infinity]){
    g.setDrawRange(0,count)
    for(const [x,z,top] of [
      [-4.55,13.04,14.07],[-4.08,13.04,null],[-4.55,14.40,null],
      [7.25,5.85,14.04],[6.80,5.85,null],[0,7,null],[0,10,null],
    ] as const){
      const hit=new T.Raycaster(new T.Vector3(centre.x+x,45,centre.z+z),new T.Vector3(0,-1,0))
        .intersectObject(mesh).find(i=>i.face&&i.face.normal.y>.999&&surface.getX(i.face.a)===0&&i.point.y>13.5)
      if(top===null)assert.equal(hit,undefined,'visible shaft at '+[x,z])
      else assert.ok(hit&&Math.abs(hit.point.y-top)<.001,'visible shelf at '+[x,z])
    }
  }
  g.dispose();mesh.material.dispose();tex.dispose();site.uniforms.sunHeight.value.dispose()
})
