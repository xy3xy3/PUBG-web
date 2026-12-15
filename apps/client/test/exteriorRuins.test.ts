import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorRuinsLayout,exteriorRuinsParts,exteriorRuinsReliefTop,exteriorTileSize} from '@rift/game'
import {FieldHall,hallSite,hallTreeOverlap} from '../src/exteriorHall.js'
import {islandSkin,landCover,treeWidth} from '../src/exteriorSkin.js'
import {riverTownSite} from '../src/exteriorRiverTown.js'
import {paradiseSite} from '../src/exteriorParadise.js'
import {ruinsGeometry,ruinsReliefMesh,ruinsSite} from '../src/exteriorRuins.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
const cast=(q:T.Mesh,x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
  new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz).normalize(),0,far).intersectObject(q)
const dispose=(site:ReturnType<typeof ruinsSite>,v:ReturnType<typeof ruinsGeometry>,stone:T.Texture)=>{
  v.mesh.geometry.dispose();v.mesh.material.dispose();site.uniforms.sunHeight.value.dispose();stone.dispose()
}

test('real covered arcade, both small skylights, visitor stairs and detached slabs are preserved in both LODs',()=>{
  const site=ruinsSite(),stone=new T.Texture(),v=ruinsGeometry(site,light,stone)
  const g=v.mesh.geometry,[core,...outer]=exteriorRuinsParts()
  assert.ok(outer.length>=3&&outer.every(p=>p.group==='outwork'))
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  for(const name of ['surface','datum'])assert.equal(g.attributes[name].count,g.attributes.position.count)
  assert.ok(g.index!.count>v.shell&&g.index!.count/3<16500&&v.shell/3<12800)
  assert.equal(g.groups.length,0)
  for(const range of [Infinity,v.shell]){
    g.setDrawRange(0,range)
    for(const [i,p] of site.ruinsParts.entries()){
      for(const d of p.doors){
        const dx=d.inside.x-d.entry.x,dz=d.inside.z-d.entry.z,span=Math.hypot(dx,dz)
        const from=Math.min(5.2,span)
        const hits=cast(v.mesh,d.inside.x-dx/span*from,p.base+1.56,d.inside.z-dz/span*from,dx,0,dz,from)
        assert.equal(hits.length,0,p.id+' '+d.side+' portal must be an open real aperture')
      }
      for(const b of p.roofPieces){
        const top=b.y+b.h*.5
        assert.ok(cast(v.mesh,b.x,top+.11,b.z,0,-1,0,.14).some(h=>Math.abs(h.point.y-top)<.0025),p.id)
      }
      for(const b of site.sections[i].steps){
        const top=b.y+b.h*.5
        assert.ok(cast(v.mesh,b.x,top+.12,b.z,0,-1,0,.15).some(h=>Math.abs(h.point.y-top)<.0025))
      }
    }
    for(const b of exteriorRuinsLayout().daylight){
      const hit=cast(v.mesh,b.x,core.upper!+.16,b.z,0,-1,0,5.2)[0]
      assert.ok(hit&&Math.abs(hit.point.y-core.base)<.002,'sky light should genuinely expose lower floor')
    }
  }
  dispose(site,v,stone)
})

test('barrels and the rounded outwork share continuous drop-support height without a separate mesh draw',()=>{
  const site=ruinsSite(),stone=new T.Texture(),v=ruinsGeometry(site,light,stone)
  const reliefs=exteriorRuinsParts().flatMap(p=>p.reliefs)
  assert.deepEqual(reliefs.map(p=>p.profile).sort(),['barrel-x','barrel-z','dome'])
  for(const p of reliefs){
    const mesh=ruinsReliefMesh(p),a=mesh.attributes.position,b=p.box
    const y0=b.y+b.h*.5
    assert.ok(mesh.index!.count/3<1700)
    for(let i=0;i<a.count;i++){
      const x=a.getX(i),y=a.getY(i),z=a.getZ(i),top=exteriorRuinsReliefTop(b,x,z)!
      // End-cap fan has a lower centre while filling exactly to the
      // curved visible edge. Float32 rim rounding is bounded.
      assert.ok(Math.abs(y-y0)<.001||Math.abs(y-top)<.027)
    }
    for(const range of [Infinity,v.shell]){
      v.mesh.geometry.setDrawRange(0,range)
      for(let i=0;i<=40;i++)for(let j=0;j<=40;j++){
        const x=b.x+(i/40-.5)*b.w*.994,z=b.z+(j/40-.5)*b.d*.994
        const want=exteriorRuinsReliefTop(b,x,z)!
        const hit=cast(v.mesh,x,y0+p.rise+.21,z,0,-1,0,p.rise+.257)[0]
        assert.ok(hit&&Math.abs(hit.point.y-want)<.12,JSON.stringify({id:p.id,x,z,want,observed:hit?.point.y}))
      }
      const crest=cast(v.mesh,b.x,y0+p.rise+.21,b.z,0,-1,0,p.rise+.25)[0]
      assert.ok(crest&&Math.abs(crest.point.y-y0-p.rise)<.0005)
    }
    mesh.dispose()
  }
  dispose(site,v,stone)
})

test('paving, shade and forest clearance stay around the five pieces; global road, ordinary pages and sea are unchanged',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const peers=[hallSite(),riverTownSite()!,paradiseSite()],ruins=ruinsSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const args:Parameters<typeof islandSkin>=['sanhok',mask,depth,peers[0],peers[1],peers[2]]
  const bare=islandSkin(...args)
  args[28]=ruins
  const override=islandSkin(...args)
  const cell=(q:{x:number;z:number})=>({x:Math.floor(q.x/exteriorTileSize)*exteriorTileSize,z:Math.floor(q.z/exteriorTileSize)*exteriorTileSize})
  const q=override.landAt(cell(exteriorRuinsLayout().coreCentre))
  assert.equal(q.uniforms.sunHeight.value,ruins.uniforms.sunHeight.value)
  assert.equal(Object.keys(q.uniforms).length,Object.keys(override.land.uniforms).length)
  assert.equal(override.land.fragmentShader,bare.land.fragmentShader)
  assert.equal(override.landAt({x:-1400,z:-200}),override.land)
  assert.equal(override.sea.material.fragmentShader,bare.sea.material.fragmentShader)
  assert.ok(ruins.uniforms.sunHeight.value.image.data.byteLength<=2*768**2)
  const before=landCover('sanhok',...peers),after=landCover('sanhok',...peers,ruins)
  const b=before.mask.image.data,a=after.mask.image.data
  for(let k=0;k<a.length;k+=2)assert.equal(a[k],b[k])
  const kept=before.forest.flat().filter(t=>!hallTreeOverlap(ruins.cleared,t.x,t.z,treeWidth('sanhok',t.h)*.5+1))
  assert.deepEqual(after.forest.flat(),kept)
  before.mask.dispose();after.mask.dispose();bare.dispose();override.dispose();mask.dispose();depth.dispose()
  for(const s of [...peers,ruins])s.uniforms.sunHeight.value.dispose()
})

test('the one streamed batch retains borrowed stone/turf across upload, release and distance LOD',()=>{
  const site=ruinsSite(),base=new T.Texture(),detail=new T.Texture(),scene=new T.Scene()
  const court=new FieldHall(site,light,ruinsGeometry,true,{base,detail})
  let freed=0,charts=0
  for(const t of [base,detail])t.addEventListener('dispose',()=>freed++)
  site.uniforms.sunHeight.value.addEventListener('dispose',()=>charts++)
  const move=(d:number)=>court.update(scene,new T.Vector3(site.bounds.x+d,site.grade,site.bounds.z))
  for(let i=0;i<2;i++){
    move(100)
    assert.equal(scene.children.length,1)
    const mesh=scene.children[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
    assert.equal(mesh.material.uniforms.stone.value,base)
    assert.equal(mesh.material.uniforms.lichen.value,detail)
    assert.equal(mesh.geometry.drawRange.count,Infinity)
    move(633)
    assert.equal(scene.children[0],mesh)
    assert.ok(mesh.geometry.drawRange.count<mesh.geometry.index!.count)
    move(655)
    assert.equal(scene.children.length,0)
  }
  assert.equal(charts,0)
  court.dispose()
  assert.equal(freed,0)
  assert.equal(charts,1)
  base.dispose();detail.dispose()
})
