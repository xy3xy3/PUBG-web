import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorMongnai,exteriorMongnaiRoofHeight,exteriorHeight,exteriorTileSize as side} from '@rift/game'
import {mongnaiSite,mongnaiGeometry} from '../src/exteriorMongnai.js'
import {FieldHall,hallSite} from '../src/exteriorHall.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Mongnai houses, grove and fence retain visible collision and a single indexed draw at both LODs',()=>{
  const site=mongnaiSite(),stone=new T.Texture(),{mesh,shell}=mongnaiGeometry(site,light,stone),g=mesh.geometry
  const grove=exteriorMongnai()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<8200&&shell/3<5900)
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  const cast=(x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
    new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz),0,far).intersectObject(mesh)
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const [i,b] of grove.buildings.entries()){
      for(const {entry,inside,width} of b.doors){
        const ux=inside.x-entry.x,uz=inside.z-entry.z,d=Math.hypot(ux,uz),dx=ux/d,dz=uz/d
        for(const sign of [-1,0,1]){
          const off=sign*(width*.5-.08)
          assert.equal(cast(entry.x-dz*off,b.base+1.58,entry.z+dx*off,dx,0,dz,d).length,0,b.id)
        }
      }
      for(const t of site.sections[i].steps){
        const y=t.y+t.h*.5,hit=cast(t.x,y+.13,t.z,0,-1,0,.21)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.004,b.id+' tread')
      }
      const r=b.roof
      for(const u of [-.31,0,.31])for(const v of [-.31,0,.31]){
        const x=r.x+r.w*u,z=r.z+r.d*v
        const y=exteriorMongnaiRoofHeight(r,x,z)??r.y+r.h*.5
        const hit=cast(x,y+.16,z,0,-1,0,.31)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<.003,b.id+' roof')
      }
    }
    for(const {trunk:b} of grove.palms){
      const y=exteriorHeight('sanhok',b.x,b.z)+1.66
      const hit=cast(b.x-b.w*.5-.23,y,b.z,1,0,0,b.w+.37)[0]
      assert.ok(hit&&Math.abs(hit.point.x-(b.x-b.w*.5))<.125,'visible shared stem')
    }
    for(const f of grove.fences){
      const horizontal=f.w>f.d
      const hit=horizontal?cast(f.x,f.y,f.z-.33,0,0,1,.44):cast(f.x-.33,f.y,f.z,1,0,0,.44)
      assert.ok(hit.length,'visible closed fence')
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose();site.uniforms.sunHeight.value.dispose()
})

test('Mongnai rebinds an existing terrain chart only on touching pages; water, global paths and geometry are unchanged',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=mongnaiSite(),hall=hallSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('sanhok',mask,depth,hall)
  const after=islandSkin('sanhok',mask,depth,hall,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,size=local.uniforms.sunSize.value
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.ok(chart.image.width<=640)
  const grove=exteriorMongnai(),a=grove.palms[0].trunk,b=grove.palms[4].trunk
  const p=grove.palms[1].trunk
  const sample=(a:number,b:number)=>{
    const j=Math.floor((b-z)/local.uniforms.sunStep.value),i=Math.floor((a-x)/local.uniforms.sunStep.value)
    return Number(chart.image.data[2*(j*chart.image.width+i)+1])
  }
  assert.ok(sample(p.x,p.z)>65,'dry edge at an established row')
  assert.equal(sample((a.x+b.x)*.5,(a.z+b.z)*.5),0,'grass between cultivated strips')
  let pages=0
  for(let a=-2000;a<2000;a+=side)for(let b=-2000;b<2000;b+=side){
    const selected=after.landAt({x:a,z:b})
    const intersects=x<a+side&&x+size>a&&z<b+side&&z+size>b
    if(intersects){
      assert.equal(selected.uniforms.sunHeight.value,chart)
      assert.equal(Object.keys(selected.uniforms).length,Object.keys(after.land.uniforms).length)
      pages++
    }else assert.equal(selected,after.land)
  }
  assert.ok(pages>0&&pages<=2)
  const original=landCover('sanhok',hall),withGrove=landCover('sanhok',hall,local)
  const tiles=original.forest.length
  // Red road channel is bitwise unchanged on the whole island. The only
  // tree pruning is near explicit micro-clearings, not on its old roads.
  const first=original.mask.image.data,second=withGrove.mask.image.data
  for(let i=0;i<first.length;i+=2)assert.equal(first[i],second[i])
  assert.equal(tiles,withGrove.forest.length)
  original.mask.dispose();withGrove.mask.dispose()
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,mongnaiGeometry,true,{base:after.land.uniforms.stone.value,detail:after.land.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(810));assert.equal(scene.children.length,0)
  district.dispose();before.dispose();after.dispose();mask.dispose();depth.dispose();hall.uniforms.sunHeight.value.dispose()
})
