import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorHeight,exteriorNovorepnoye,exteriorNovorepnoyeRoofHeight,exteriorTileSize as side} from '@rift/game'
import {novorepnoyeSite,novorepnoyeGeometry} from '../src/exteriorNovorepnoye.js'
import {FieldHall} from '../src/exteriorHall.js'
import {schoolSite} from '../src/exteriorSchool.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Novorepnoye roof forms, warehouse aisles, closed cargo and gantry match the shared solid geometry',()=>{
  const site=novorepnoyeSite(),stone=new T.Texture(),{mesh,shell}=novorepnoyeGeometry(site,light,stone),g=mesh.geometry
  const port=exteriorNovorepnoye()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<5100&&shell/3<2900)
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const [i,b] of port.buildings.entries()){
      for(const {entry,inside,width} of b.doors){
        const ux=inside.x-entry.x,uz=inside.z-entry.z,d=Math.hypot(ux,uz),dx=ux/d,dz=uz/d
        for(const sign of [-1,0,1]){
          const off=sign*(width/2-.067)
          assert.equal(cast(entry.x-dz*off,b.base+1.58,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const t of site.sections[i].steps){
        const y=t.y+t.h/2,hit=cast(t.x,y+.15,t.z,0,-1,0,.24)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.003,b.id+' tread')
      }
      const r=b.roof
      for(const ix of [-.3,0,.3])for(const iz of [-.3,0,.3]){
        const x=r.x+r.w*ix,z=r.z+r.d*iz
        const y=exteriorNovorepnoyeRoofHeight(r,x,z)??r.y+r.h*.5
        const hit=cast(x,y+.18,z,0,-1,0,.31)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.002,b.id+' roof')
      }
    }
    const beam=port.gantry.parts.at(-1)!
    const h=exteriorHeight('br',beam.x,beam.z)+1.64
    assert.equal(cast(beam.x-3,h,beam.z,1,0,0,6).length,0,'unblocked gantry')
    assert.ok(cast(beam.x,port.gantry.top+.18,beam.z,0,-1,0,.4).some(h=>Math.abs(h.point.y-port.gantry.top)<.003),'visible gantry contact')
    for(const {shell:b} of port.cargo){
      const y=b.y+b.h/2
      assert.ok(cast(b.x,y+.18,b.z,0,-1,0,.4).some(h=>Math.abs(h.point.y-y)<.003),'visible crate contact')
      assert.ok(cast(b.x-b.w/2-.2,b.y,b.z,1,0,0,.35).length,'crate side must be closed')
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the only material override is the local atlas footprint; water and all other Erangel pages retain their shader',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=novorepnoyeSite(),school=schoolSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('br',mask,depth,school)
  const after=islandSkin('br',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
  const page=after.landAt({x:2000,z:1800})
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.equal(page.uniforms.sunHeight.value,chart)
  assert.equal(after.land.uniforms.sunHeight.value,school.uniforms.sunHeight.value)
  assert.equal(Object.keys(page.uniforms).length,Object.keys(after.land.uniforms).length)
  assert.ok(chart.image.width<=576)
  let pages=0
  for(let a=-4000;a<4000;a+=side)for(let b=-4000;b<4000;b+=side){
    const selected=after.landAt({x:a,z:b})
    const intersects=x<a+side&&x+size>a&&z<b+side&&z+size>b
    assert.equal(selected,intersects?page:after.land)
    if(intersects)pages++
  }
  assert.ok(pages>0&&pages<=2)
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,novorepnoyeGeometry,true,{base:page.uniforms.stone.value,detail:page.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(810));assert.equal(scene.children.length,0)
  district.dispose();before.dispose();after.dispose();mask.dispose();depth.dispose();school.uniforms.sunHeight.value.dispose()
})
