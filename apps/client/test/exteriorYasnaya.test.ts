import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorBlueprint,exteriorYasnaya,exteriorYasnayaRoofHeight} from '@rift/game'
import {yasnayaGeometry,yasnayaSite} from '../src/exteriorYasnaya.js'
import {FieldHall,hallTreeOverlap} from '../src/exteriorHall.js'
import {islandSkin,landCover,treeWidth} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}

test('Yasnaya renders one batch with true doors, stair opening and roof contact in both detail ranges',()=>{
  const clothes=new T.Texture(),site=yasnayaSite(),{mesh,shell}=yasnayaGeometry(site,light,clothes)
  const g=mesh.geometry,{buildings,centre}=exteriorYasnaya()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<9700&&shell/3<5500)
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
          const off=sign*(width*.5-.043)
          assert.equal(cast(entry.x-dz*off,b.base+1.5,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const t of site.sections[i].steps){
        const y=t.y+t.h/2,hit=cast(t.x,y+.15,t.z,0,-1,0,.24)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.001,b.id+' tread')
      }
      for(const dz of [-.3,0,.3])for(const dx of [-.3,0,.3]){
        const r=b.roof,x=r.x+r.w*dx,z=r.z+r.d*dz
        let y=exteriorYasnayaRoofHeight(r,x,z)??r.y+r.h*.5
        for(const t of b.walls){
          if(t.kind==='sill'&&Math.abs(x-t.x)<t.w/2&&Math.abs(z-t.z)<t.d/2)y=Math.max(y,t.y+t.h/2)
        }
        const hit=cast(x,y+.21,z,0,-1,0,.38)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.001,b.id+' roof')
      }
    }
    const upper=buildings[0].upper!,x=centre.x,z=centre.z
    assert.equal(cast(x-41.2,upper+.21,z+96.3,0,-1,0,.71).length,0,'stairwell')
    assert.equal(cast(x-36,upper+1.63,z+101.7,1,0,0,3.19).length,0,'open to balcony')
    assert.ok(cast(x-36,upper+.92,z+101.7,1,0,0,3.62).length>0,'balcony rail')
  }
  mesh.material.dispose();g.dispose();clothes.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the existing verge and tree atlases localize changes to Yasnaya; no texture load belongs to the building draw',t=>{
  let loaded=0,disposed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture()
    tex.addEventListener('dispose',()=>disposed++)
    loaded++
    return tex
  })
  const site=yasnayaSite(),before=landCover('br'),after=landCover('br',site),chart=site.uniforms.sunHeight.value,depth=new T.DataTexture()
  const skin=islandSkin('br',after.mask,depth),withTrees=after.forest.flat(),oldTrees=before.forest.flat()
  assert.deepEqual(withTrees,oldTrees.filter(b=>!hallTreeOverlap(site.cleared,b.x,b.z,treeWidth('br',b.h)*.5+1)))
  const {width,data}=after.mask.image,original=before.mask.image.data,extent=exteriorBlueprint.br.extent
  assert.equal(data.length,original.length)
  let painted=0
  for(let i=0;i<data.length;i+=2){
    if(data[i]===original[i])continue
    const k=i/2,x=((k%width+.5)/width-.5)*extent,z=((Math.floor(k/width)+.5)/width-.5)*extent
    assert.ok(site.paleTracks.some(r=>Math.max(Math.abs(r.x-x)-r.w/2,Math.abs(r.z-z)-r.d/2)<3.2))
    assert.ok(data[i]<=114)
    painted++
  }
  assert.ok(painted>45&&painted<700)
  for(const m of [skin.land,skin.sea.material])assert.ok(Object.values(m.uniforms).every(u=>u.value!==chart))
  assert.ok(chart.image.width<=640)
  const scene=new T.Scene(),eye=new T.Vector3(site.bounds.x,site.grade,site.bounds.z),count=loaded
  const field=new FieldHall(site,light,yasnayaGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  field.update(scene,eye)
  assert.equal(scene.children.length,1)
  field.update(scene,eye.setY(820))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  field.dispose()
  assert.equal(disposed,0)
  skin.dispose();depth.dispose();before.mask.dispose();after.mask.dispose()
  assert.equal(disposed,count)
})
