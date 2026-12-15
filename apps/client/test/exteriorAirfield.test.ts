import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorAirfield} from '@rift/game'
import {airfieldGeometry,airfieldSite} from '../src/exteriorAirfield.js'
import {FieldHall} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('both airfield LODs keep hangar and workshop routes open, the stepped roof and all treads aligned',()=>{
  const site=airfieldSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=airfieldGeometry(site,light,stone,grit)
  const {centre:{x,z},hangar,service,apron,strip}=exteriorAirfield(),g=mesh.geometry
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  assert.equal(g.attributes.position.count,g.attributes.surface.count)
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<6400&&shell/3<3000)
  g.computeBoundingBox()
  assert.ok(g.boundingBox!.max.x<strip.x-strip.w*.5)
  const cast=(u:number,y:number,v:number,dx:number,dy:number,dz:number,far:number)=>{
    const ray=new T.Raycaster(new T.Vector3(x+u,y,z+v),new T.Vector3(dx,dy,dz),0,far)
    return ray.intersectObject(mesh)
  }
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    assert.equal(cast(-110,hangar.level+1.6,60.5,-1,0,0,45).length,0)
    assert.equal(cast(-137.04,hangar.level+4.1,50,0,0,1,5).length,0)
    assert.ok(cast(-137.04,hangar.level+1.58,50,0,0,1,5).length>0)
    assert.equal(cast(-109.48,service.level+1.65,73,0,0,1,12).length,0)
    assert.equal(cast(-100,service.level+1.65,80.55,-1,0,0,9).length,0)
    for(const [u,v,y] of [[-136.3,60.5,14.22],[-125,53,13.70],[-111,78,service.roof],
      [-120.3,82.13,service.roof],[-108,60.5,apron.level]]){
      const hit=cast(u,21,v,0,-1,0,16)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.001,JSON.stringify({u,v,y,actual:hit?.point.y}))
    }
    const steps=site.sections[0].steps
    assert.ok(steps.length>20)
    for(const b of steps){
      const cap=b.y+b.h/2
      // The last exterior tread overlaps the level landing by design.
      const y=Math.max(cap,...exteriorAirfield().floors.filter(f=>
        Math.abs(f.x-b.x)<=f.w*.5&&Math.abs(f.z-b.z)<=f.d*.5&&f.y+f.h*.5<=cap+.18
      ).map(f=>f.y+f.h*.5))
      const hit=cast(b.x-x,y+.17,b.z-z,0,-1,0,.26)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.001,JSON.stringify({b,hit:hit?.point.y}))
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('only the exposed service roof carries the runoff finish in both LODs',()=>{
  const site=airfieldSite(),stone=new T.Texture()
  const {mesh,shell}=airfieldGeometry(site,light,stone)
  const {position,normal,surface}=mesh.geometry.attributes
  const {service,floors}=exteriorAirfield()
  const deck=floors.find(b=>b.kind==='roof'&&Math.abs(b.y+b.h/2-service.roof)<.001)!
  assert.deepEqual(mesh.material.uniforms.roofDeck.value.toArray(),[deck.x,deck.z,deck.w/2,deck.d/2])
  const marked=[]
  for(let i=0;i<surface.count;i++)if(surface.getX(i)===6){
    marked.push(i)
    assert.equal(normal.getY(i),1)
    assert.ok(Math.abs(position.getY(i)-service.roof)<.001)
    assert.ok(Math.abs(Math.abs(position.getX(i)-deck.x)-deck.w/2)<.001)
    assert.ok(Math.abs(Math.abs(position.getZ(i)-deck.z)-deck.d/2)<.001)
  }
  assert.equal(marked.length,4)
  const far=new Set(mesh.geometry.index!.array.subarray(0,shell))
  assert.ok(marked.every(i=>far.has(i)))
  mesh.geometry.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('airfield reuses the garden chart and the ground materials; leaving evicts its geometry',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=airfieldSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('br',mask,depth,undefined,undefined,site)
  assert.equal(skin.land.uniforms.sunHeightGarden.value,site.uniforms.sunHeight.value)
  assert.equal(skin.land.uniforms.sunHeight,undefined)
  assert.equal(skin.land.uniforms.sunHeightRiver,undefined)
  assert.equal(skin.sea.material.uniforms.sunHeight,undefined)
  assert.ok(site.uniforms.sunHeight.value.image.width<=384)
  const count=loaded,scene=new T.Scene()
  const yard=new FieldHall(site,light,airfieldGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  const eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z)
  yard.update(scene,eye)
  assert.equal(scene.children.length,1)
  yard.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  yard.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})
