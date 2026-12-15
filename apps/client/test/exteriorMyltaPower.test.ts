import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorMyltaPower,exteriorMyltaPowerRoofHeight,exteriorTileSize as side} from '@rift/game'
import {myltaPowerSite,myltaPowerGeometry} from '../src/exteriorMyltaPower.js'
import {FieldHall} from '../src/exteriorHall.js'
import {schoolSite} from '../src/exteriorSchool.js'
import {islandSkin} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Mylta both near and far shells preserve the door widths, route under the catwalk and the two roof forms',()=>{
  const site=myltaPowerSite(),stone=new T.Texture(),{mesh,shell}=myltaPowerGeometry(site,light,stone)
  const g=mesh.geometry,{centre,buildings,towers}=exteriorMyltaPower()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<6000&&shell/3<3800)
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
          const off=sign*(width/2-.052)
          assert.equal(cast(entry.x-dz*off,b.base+1.58,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const t of site.sections[i].steps){
        const y=t.y+t.h/2,hit=cast(t.x,y+.15,t.z,0,-1,0,.24)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.002,b.id+' tread')
      }
      const r=b.roof
      for(const u of [-.31,0,.31])for(const v of [-.31,0,.31]){
        const x=r.x+r.w*u,z=r.z+r.d*v
        let y=exteriorMyltaPowerRoofHeight(r,x,z)??r.y+r.h*.5
        for(const cap of b.walls)
          if(cap.kind==='sill'&&cap.y>r.y&&Math.abs(x-cap.x)<cap.w/2&&Math.abs(z-cap.z)<cap.d/2)y=Math.max(y,cap.y+cap.h/2)
        const hit=cast(x,y+.18,z,0,-1,0,.31)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.002,b.id+' roof')
      }
    }
    for(const tower of towers){
      const {x,z,base,height,radius}=tower
      const foot=cast(x-radius-1,base+.18,z,1,0,0,2)[0]
      assert.ok(foot&&Math.abs(foot.point.x-x+radius)<.23,'rendered landmark base')
      for(const a of [-.318,0,.318])for(const b of [-.318,0,.318]){
        const cap=cast(x+radius*a,base+height+.9,z+radius*b,0,-1,0,1.1)[0]
        assert.ok(cap&&Math.abs(cap.point.y-base-height)<.003,'all four corners of the landing core have a visible top')
      }
    }
    const [b]=buildings,u=b.upper!,{x,z}=centre
    assert.equal(cast(x-15,b.base+1.65,z-57,1,0,0,4).length,0,'lower aisle')
    assert.ok(cast(x-17,u+.14,z-56.6,0,-1,0,.22).some(h=>Math.abs(h.point.y-u)<.002),'catwalk support')
    assert.equal(cast(x-11,u+2.15,z-56.5,0,0,1,4.75).length,0,'all roof beams are above walking headroom')
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the Mylta apron and high-bay shade stay on a single Erangel page using the existing school shader',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=myltaPowerSite(),school=schoolSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('br',mask,depth,school)
  const after=islandSkin('br',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value
  const page=after.landAt({x:3000,z:200})
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.equal(page.fragmentShader,before.land.fragmentShader)
  assert.equal(page.uniforms.sunHeight.value,chart)
  assert.equal(after.land.uniforms.sunHeight.value,school.uniforms.sunHeight.value)
  assert.ok(Object.values(after.sea.material.uniforms).every(v=>v.value!==chart))
  assert.ok(chart.image.width<=576)
  for(let x=-4000;x<4000;x+=side)for(let z=-4000;z<4000;z+=side)
    assert.equal(after.landAt({x,z}),x===3000&&z===200?page:after.land)
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,myltaPowerGeometry,true,{base:page.uniforms.stone.value,detail:page.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(780));assert.equal(scene.children.length,0)
  district.dispose();before.dispose();after.dispose();mask.dispose();depth.dispose();school.uniforms.sunHeight.value.dispose()
})
