import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorBlueprint,exteriorCampAlpha} from '@rift/game'
import {campAlphaGeometry,campAlphaSite} from '../src/exteriorCampAlpha.js'
import {FieldHall} from '../src/exteriorHall.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('both Camp Alpha LODs preserve door widths, the open canopy, roof height and the access steps',()=>{
  const site=campAlphaSite(),stone=new T.Texture(),grit=new T.Texture()
  const {mesh,shell}=campAlphaGeometry(site,light,stone,grit),g=mesh.geometry
  const {buildings,centre}=exteriorCampAlpha()
  assert.equal(site.sections.length,buildings.length)
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<4000&&shell/3<2400)
  for(const attr of Object.values(g.attributes)){
    assert.equal(attr.count,g.attributes.position.count)
    assert.ok(attr.array.every(Number.isFinite))
  }
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const [i,b] of buildings.entries()){
      for(const {entry,inside,width} of b.doors){
        const ux=inside.x-entry.x,uz=inside.z-entry.z,d=Math.hypot(ux,uz),dx=ux/d,dz=uz/d
        for(const side of [-1,0,1]){
          const step=side*(width/2-.09),x=entry.x-dz*step,z=entry.z+dx*step
          assert.equal(cast(x,b.base+1.55,z,dx,0,dz,d).length,0,b.id)
        }
      }
      const roof=b.roof,top=roof.y+roof.h/2
      const hit=cast(roof.x,top+1.6,roof.z,0,-1,0,2)[0]
      assert.ok(hit&&Math.abs(hit.point.y-top)<.001,b.id)
      for(const t of site.sections[i].steps){
        const y=t.y+t.h/2
        assert.ok(cast(t.x,y+.16,t.z,0,-1,0,.25).some(h=>Math.abs(h.point.y-y)<.001),b.id+' step')
      }
    }
    const shed=buildings.find(b=>b.finish==='corrugated')!
    assert.equal(cast(shed.roof.x+2.2,shed.base+1.57,centre.z-58.3,0,0,1,9).length,0)
    const work=buildings[0]
    assert.equal(cast(centre.x-63.99,work.roof.y+work.roof.h/2+.42,centre.z-29.94,0,0,-1,6).length,0)
  }
  g.dispose();mesh.material.dispose();stone.dispose();grit.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the local camp borrows two base textures and does not add a terrain or water sampler',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const site=campAlphaSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('sanhok',mask,depth)
  const ref=site.uniforms.sunHeight.value
  const hasImage=(m:T.ShaderMaterial)=>Object.values(m.uniforms).some(v=>v.value===ref)
  assert.ok(!hasImage(skin.land)&&!hasImage(skin.sea.material))
  assert.equal(ref.image.width,384)
  const count=loaded,scene=new T.Scene(),eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z)
  const camp=new FieldHall(site,light,campAlphaGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  camp.update(scene,eye)
  assert.equal(scene.children.length,1)
  assert.equal(camp.site.uniforms.sunHeight.value,ref)
  camp.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  camp.dispose()
  assert.equal(freed,0)
  skin.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,count)
})

test('the shared verge atlas changes only dry approach texels, not the old road, trees or map materials',()=>{
  const site=campAlphaSite(),baseline=landCover('sanhok',{...site,paleTracks:undefined})
  const next=landCover('sanhok',site)
  const {width,data:image}=next.mask.image
  const old=baseline.mask.image.data,extent=exteriorBlueprint.sanhok.extent,scale=width/extent
  assert.deepEqual(next.forest,baseline.forest)
  assert.equal(image.byteLength,old.byteLength)
  let changed=0
  for(let i=0;i<image.length;i+=2){
    assert.equal(image[i+1],old[i+1])
    if(image[i]===old[i])continue
    changed++
    assert.equal(old[i],0,'an existing road or shoulder received a new value')
    assert.ok(image[i]<=114)
    const k=i/2,x=(k%width+.5-width/2)/scale,z=(Math.floor(k/width)+.5-width/2)/scale
    assert.ok(site.paleTracks.some(r=>Math.max(Math.abs(r.x-x)-r.w/2,Math.abs(r.z-z)-r.d/2)<3.2))
  }
  assert.ok(changed>40&&changed<400)
  baseline.mask.dispose();next.mask.dispose();site.uniforms.sunHeight.value.dispose()
})
