import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorShelter,exteriorShelterRoofHeight,exteriorTileSize as side} from '@rift/game'
import {shelterSite,shelterGeometry} from '../src/exteriorShelter.js'
import {FieldHall} from '../src/exteriorHall.js'
import {schoolSite} from '../src/exteriorSchool.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Shelter shares exact rising roof/top crest and open breezeway surfaces in both render ranges',()=>{
  const site=shelterSite(),stone=new T.Texture(),{mesh,shell}=shelterGeometry(site,light,stone),g=mesh.geometry
  const model=exteriorShelter(),h=model.buildings[0],roof=h.roof
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<=3600&&shell/3<=2200)
  for(const a of Object.values(g.attributes))assert.ok(a.count===g.attributes.position.count&&a.array.every(Number.isFinite))
  const ray=(x:number,y:number,z:number,dx:number,dy:number,dz:number,len:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,len).intersectObject(mesh)
  const top=(x:number,y:number,z:number,label:string)=>{
    const hit=ray(x,y+.14,z,0,-1,0,.23)[0]
    assert.ok(hit&&Math.abs(hit.point.y-y)<.003,label)
  }
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const door of h.doors){
      const {entry,inside,width}=door,dx=inside.x-entry.x,dz=inside.z-entry.z,len=Math.hypot(dx,dz)
      const ux=dx/len,uz=dz/len
      for(const k of [-1,0,1]){
        const off=k*(width*.5-.088)
        assert.equal(ray(entry.x-uz*off,h.base+1.64,entry.z+ux*off,ux,0,uz,len).length,0,door.side)
      }
    }
    const ramp=site.sections[0].steps
    for(const t of ramp)top(t.x,t.y+t.h*.5,t.z,'stair top')
    for(const u of [-.48,-.25,0,.31,.48])for(const v of [-.43,0,.43]){
      const x=roof.x+roof.w*u,z=roof.z+roof.d*v,y=exteriorShelterRoofHeight(roof,x,z)
      assert.ok(y!==undefined);top(x,y,z,'inclined exposed roof')
    }
    const canopy=h.floors.find(q=>q.kind==='roof'&&q!==roof)!
    assert.ok(canopy)
    top(canopy.x,canopy.y+canopy.h*.5,canopy.z,'separate lower canopy')
    for(const {shell:b} of model.rocks)for(const u of [-.49,-.20,0,.25,.49])for(const v of [-.49,0,.49]){
      top(b.x+b.w*u,b.y+b.h*.5,b.z+b.d*v,'no hidden ledge edge')
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the Shelter grass track uses one Erangel page and adds no sampler, road, or Sanhok changes',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=shelterSite(),school=schoolSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('br',mask,depth,school)
  const after=islandSkin('br',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const tropical=islandSkin('sanhok',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.ok(chart.image.width<=512)
  assert.ok(x>=1600&&x+size<=1800&&z>=-200&&z+size<=0)
  const at=(p:{x:number,z:number})=>{
    const u=Math.floor((p.x-x)/local.uniforms.sunStep.value),v=Math.floor((p.z-z)/local.uniforms.sunStep.value)
    return chart.image.data[2*(v*chart.image.width+u)+1]
  }
  for(const p of exteriorShelter().trail)assert.ok(at(p)>76,'worn path follows shared trail')
  const trail=exteriorShelter().trail.at(-2)!
  assert.ok(at({x:trail.x+2.9,z:trail.z+1.7})<=24,'nearby native grass remains')
  let pages=0
  for(let a=-4000;a<4000;a+=side)for(let b=-4000;b<4000;b+=side){
    const selected=after.landAt({x:a,z:b})
    const intersects=x<a+side&&x+size>a&&z<b+side&&z+size>b
    if(intersects){
      assert.equal(selected.uniforms.sunHeight.value,chart)
      assert.equal(Object.keys(selected.uniforms).length,Object.keys(after.land.uniforms).length)
      pages++
    }else assert.equal(selected,after.land)
    assert.equal(tropical.landAt({x:a,z:b}),tropical.land)
  }
  assert.equal(pages,1)
  const original=landCover('br',school),withHut=landCover('br',school,local)
  const first=original.mask.image.data,second=withHut.mask.image.data
  for(let i=0;i<first.length;i+=2)assert.equal(first[i],second[i])
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const walk=new FieldHall(local,light,shelterGeometry,true,{base:after.land.uniforms.stone.value,detail:after.land.uniforms.grit.value})
  walk.update(scene,eye);assert.equal(scene.children.length,1)
  walk.update(scene,eye.setY(local.grade+860));assert.equal(scene.children.length,0)
  walk.dispose();original.mask.dispose();withHut.mask.dispose()
  before.dispose();after.dispose();tropical.dispose();mask.dispose();depth.dispose();school.uniforms.sunHeight.value.dispose()
})
