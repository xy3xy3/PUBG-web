import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorGeorgopolNorth,exteriorGeorgopolNorthRoofHeight} from '@rift/game'
import {northBankGeometry,northBankSite} from '../src/exteriorGeorgopolNorth.js'
import {FieldHall} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('north street has clear doors and balcony, real steps and the same roof planes at both LODs',()=>{
  const site=northBankSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=northBankGeometry(site,light,stone,grit),g=mesh.geometry
  const {houses,centre}=exteriorGeorgopolNorth()
  assert.equal(site.sections.length,houses.length)
  assert.equal(houses.length,5)
  for(const attr of Object.values(g.attributes)){
    assert.equal(attr.count,g.attributes.position.count)
    assert.ok(attr.array.every(Number.isFinite))
  }
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<8000&&shell/3<4300)
  function hit(x:number,y:number,z:number,dy:number,dz:number,far:number){
    return new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,dy,dz),0,far).intersectObject(mesh)[0]
  }
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const [index,h] of houses.entries()){
      for(const {entry,inside,width} of h.doors){
        const dz=inside.z-entry.z
        for(const offset of [0,width/2-.08,.08-width/2])
          assert.ok(!hit(entry.x+offset,h.base+1.60,entry.z,0,Math.sign(dz),Math.abs(dz)),h.id)
      }
      const roof=h.roof
      for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const x=roof.x+roof.w*i/7,z=roof.z+roof.d*j/7
        const top=exteriorGeorgopolNorthRoofHeight(roof,x,z)??roof.y+roof.h/2
        const cast=hit(x,25,z,-1,0,16)
        assert.ok(cast&&Math.abs(cast.point.y-top)<.001,h.id+' roof')
      }
      for(const b of site.sections[index].steps){
        const top=b.y+b.h/2
        const cast=hit(b.x,top+.17,b.z,-1,0,.27)
        assert.ok(cast&&Math.abs(cast.point.y-top)<.001,h.id+' tread')
      }
    }
    for(const [id,z] of [['court-flats',-162],['lantern-flats',-197]] as const){
      const y=houses.find(h=>h.id===id)!.upper!
      assert.ok(!hit(centre.x+70,y+1.5,centre.z+z-1.8,0,1,3.65),id+' balcony opening')
      assert.ok(hit(centre.x+70,y+.944,centre.z+z+1,0,1,2),id+' balcony rail')
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the shell keeps each exposed wall face, including partly covered reveals',()=>{
  const site=northBankSite(),stone=new T.Texture()
  const {mesh,shell}=northBankGeometry(site,light,stone),g=mesh.geometry
  const verts=new Set<string>()
  const key=(p:T.Vector3,n:T.Vector3)=>[...p.toArray().map(Math.fround),...n.toArray().map(Math.round)].join()
  for(let k=0;k<shell;k++){
    const i=g.index!.getX(k)
    verts.add(key(new T.Vector3().fromBufferAttribute(g.attributes.position,i),
      new T.Vector3().fromBufferAttribute(g.attributes.normal,i)))
  }
  for(const {model} of site.sections){
    const solids=[...model.walls,...model.floors].map(b=>new T.Box3().setFromCenterAndSize(
      new T.Vector3(b.x,b.y,b.z),new T.Vector3(b.w,b.h,b.d)).expandByScalar(1e-6))
    for(const b of model.walls)for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
      const n=new T.Vector3().setComponent(axis,sign),corners:T.Vector3[]=[]
      for(const u of [-1,1])for(const v of [-1,1]){
        const p=n.clone().setComponent((axis+1)%3,u).setComponent((axis+2)%3,v)
        corners.push(p.multiply(new T.Vector3(b.w,b.h,b.d)).multiplyScalar(.5).add(new T.Vector3(b.x,b.y,b.z)))
      }
      if(corners.every(c=>verts.has(key(c,n))))continue
      // A missing face must have one neighbour extending beyond all four
      // corners. Checking only its midpoint misses partial gaps at openings.
      for(const c of corners)c.addScaledVector(n,.0001)
      assert.ok(solids.some(box=>corners.every(c=>box.containsPoint(c))),b.kind+' face at '+[b.x,b.y,b.z])
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('a separate ground-only chart follows the north lane and the homes do not retain scene textures',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=northBankSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('br',mask,depth,undefined,undefined,undefined,undefined,undefined,site)
  const {street:s,uniforms:u}=site,tex=u.sunHeight.value
  assert.deepEqual(skin.land.uniforms.northLane.value.toArray(),[s.x,s.z,s.w/2,s.d/2])
  assert.equal(skin.land.uniforms.sunHeightNorth.value,tex)
  assert.equal(skin.land.uniforms.sunHeightRiver,undefined)
  assert.equal(skin.sea.material.uniforms.sunHeightNorth,undefined)
  assert.ok(tex.image.width<=512)
  const {centre,houses}=exteriorGeorgopolNorth(),rear=houses.find(h=>h.id==='lantern-flats')!
  const origin=u.sunOrigin.value,step=u.sunStep.value
  function sample(x:number,z:number,channel:number){
    const i=Math.floor((x-origin.x)/step),j=Math.floor((z-origin.z)/step)
    assert.ok(i>=0&&j>=0&&i<tex.image.width&&j<tex.image.height)
    return tex.image.data[2*(j*tex.image.width+i)+channel]
  }
  const height=rear.roof.y+rear.roof.h/2-origin.y
  assert.ok(sample(rear.roof.x+.74*height,rear.roof.z+.47*height,0)>0,'rear roof in sun chart')
  assert.equal(sample(centre.x+70,centre.z-195,1),255,'short approach')
  assert.equal(sample(centre.x+61,centre.z-186,1),0,'west grass lane')
  assert.equal(sample(centre.x+85,centre.z-186,1),0,'east grass lane')
  const count=loaded,scene=new T.Scene()
  const block=new FieldHall(site,light,northBankGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  const eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z)
  block.update(scene,eye)
  assert.equal(scene.children.length,1)
  block.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  block.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})
