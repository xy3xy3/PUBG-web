import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorCampCharlie,exteriorTileSize as side} from '@rift/game'
import {campCharlieGeometry,campCharlieSite} from '../src/exteriorCampCharlie.js'
import {campBravoSite} from '../src/exteriorCampBravo.js'
import {FieldHall,hallSite} from '../src/exteriorHall.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('both Charlie LODs leave the true entries, stairs, balcony and flat roof heights intact',()=>{
  const site=campCharlieSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=campCharlieGeometry(site,light,stone,grit),g=mesh.geometry
  const {buildings,centre}=exteriorCampCharlie()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<5300&&shell/3<3000)
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const [i,b] of buildings.entries()){
      for(const {entry,inside,width} of b.doors){
        const ux=inside.x-entry.x,uz=inside.z-entry.z,d=Math.hypot(ux,uz),dx=ux/d,dz=uz/d
        for(const sign of [-1,0,1]){
          const off=sign*(width/2-.044)
          assert.equal(cast(entry.x-dz*off,b.base+1.53,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const t of [...site.sections[i].steps,b.roof]){
        const y=t.y+t.h/2,hit=cast(t.x,y+.15,t.z,0,-1,0,.25)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.001,b.id+' level')
      }
    }
    const u=buildings[0].upper!,x=centre.x,z=centre.z
    assert.equal(cast(x-62.9,u+.095,z-54.2,0,-1,0,.73).length,0,'stairwell')
    assert.equal(cast(x-58.1,u+1.62,z-51.40,1,0,0,3.12).length,0,'balcony access')
    assert.ok(cast(x-58.1,u+.93,z-51.40,1,0,0,3.12).length>0,'balcony safety rail')
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('Sanhok reuses the clay shader on just the Charlie yard pages without changing Bravo or water',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=campCharlieSite(),bravo=campBravoSite(),hall=hallSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('sanhok',mask,depth,hall,undefined,undefined,undefined,undefined,undefined,undefined,bravo)
  const after=islandSkin('sanhok',mask,depth,hall,undefined,undefined,undefined,undefined,undefined,undefined,bravo,local)
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.equal(after.landAt({x:1400,z:-600}).uniforms.sunHeight.value,bravo.uniforms.sunHeight.value)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
  let pages=0
  for(let a=-2000;a<2000;a+=side)for(let b=-2000;b<2000;b+=side){
    const old=before.landAt({x:a,z:b}),next=after.landAt({x:a,z:b})
    const localPage=x<a+side&&x+size>a&&z<b+side&&z+size>b
    if(!localPage){
      assert.equal(next.fragmentShader,old.fragmentShader)
      assert.notEqual(next.uniforms.sunHeight.value,chart)
      continue
    }
    pages++
    assert.equal(next.uniforms.sunHeight.value,chart)
    assert.equal(Object.keys(next.uniforms).length,Object.keys(old.uniforms).length)
    assert.equal(next.uniforms.stone.value,after.land.uniforms.stone.value)
  }
  assert.ok(pages>0&&pages<=4)
  assert.ok(chart.image.width<=512)
  const eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z),scene=new T.Scene()
  const district=new FieldHall(local,light,campCharlieGeometry,true,
    {base:after.land.uniforms.stone.value,detail:after.land.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(760));assert.equal(scene.children.length,0)
  district.dispose();before.dispose();after.dispose();mask.dispose();depth.dispose()
  for(const s of [bravo,hall])s.uniforms.sunHeight.value.dispose()
})
