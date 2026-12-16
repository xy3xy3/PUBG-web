import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorHeight,exteriorSchoolLayout,exteriorSchoolParts,exteriorTileSize} from '@rift/game'
import {schoolEastSite,schoolGeometry,schoolSite} from '../src/exteriorSchool.js'
import {FieldHall,hallTreeOverlap} from '../src/exteriorHall.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
const eye=1.55
const release=(s:ReturnType<typeof schoolSite>,v:ReturnType<typeof schoolGeometry>)=>{
  v.mesh.geometry.dispose();v.mesh.material.dispose();s.uniforms.sunHeight.value.dispose()
}
const at=(q:T.Mesh,x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
  new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz).normalize(),0,far).intersectObject(q)

test('two batched School districts use every exact roof tier and real, open doors in both LODs',()=>{
  const west=schoolSite(),east=schoolEastSite(),stone=new T.Texture()
  assert.equal(west.schoolParts.length,4);assert.equal(east.schoolParts.length,6)
  assert.equal(west.schoolParts.length+east.schoolParts.length,exteriorSchoolParts().length)
  for(const s of [west,east]){
    const view=schoolGeometry(s,light,stone),g=view.mesh.geometry
    assert.equal(g.groups.length,0)
    for(const a of ['surface','datum','style'])assert.equal(g.attributes[a].count,g.attributes.position.count)
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    for(const limit of [Infinity,view.shell]){
      g.setDrawRange(0,limit)
      for(const p of s.schoolParts){
        const caps=p.entryCanopy?[...p.roofPieces,p.entryCanopy]:p.roofPieces
        for(const b of caps){
          const top=b.y+b.h*.5
          const hit=at(view.mesh,b.x,top+.42,b.z,0,-1,0,.54)[0]
          assert.ok(hit&&Math.abs(hit.point.y-top)<1e-4,p.id+' '+JSON.stringify({b,hit:hit?.point.y}))
        }
        for(const d of p.doors){
          const dx=d.inside.x-d.entry.x,dz=d.inside.z-d.entry.z,l=Math.hypot(dx,dz)
          const hit=at(view.mesh,d.inside.x-dx/l*2.56,p.base+eye,d.inside.z-dz/l*2.56,dx,0,dz,2.56)[0]
          assert.equal(hit,undefined,p.id+' '+d.side+' is visually capped at a shared door')
        }
      }
    }
    const max=s===west?15000:10000
    assert.ok(g.index!.count>view.shell&&g.index!.count/3<max,JSON.stringify({near:g.index!.count/3,far:view.shell/3}))
    release(s,view)
  }
  stone.dispose()
})

test('the separately roofed annex has a genuinely dry, lower basin, visible return flights and an uninterrupted deck',()=>{
  const s=schoolSite(),stone=new T.Texture(),v=schoolGeometry(s,light,stone)
  const p=s.schoolParts.find(p=>p.basin)!,b=p.basin!
  const x=(b.interior[0].x+b.interior[2].x)/2,z=(b.interior[0].z+b.interior[2].z)/2
  assert.ok(b.bed>b.interior.reduce((h,q)=>Math.max(h,exteriorHeight('br',q.x,q.z)),0))
  assert.ok(b.deck-b.bed>1.44)
  for(const limit of [Infinity,v.shell]){
    v.mesh.geometry.setDrawRange(0,limit)
    const bed=at(v.mesh,x,b.deck+.1,z,0,-1,0,b.deck-b.bed+.2)[0]
    assert.ok(bed&&Math.abs(bed.point.y-b.bed)<1e-4,'no paint plane or false water above bed')
    for(const q of b.edge){
      const hit=at(v.mesh,q.x,b.deck+.27,q.z,0,-1,0,.32)[0]
      assert.ok(hit&&Math.abs(hit.point.y-b.deck)<1e-4)
    }
    for(const stair of b.steps){
      const section=s.sections.find(s=>s.model===p)!
      const runs=section.steps.filter(q=>Math.abs(q.x-stair.x)<stair.w*.5&&Math.abs(q.z-stair.z)<stair.d*.5)
      assert.equal(runs.length,Math.ceil((stair.high-stair.low)/.18))
      for(const q of runs){
        const y=q.y+q.h*.5,hit=at(v.mesh,q.x,y+.16,q.z,0,-1,0,.21)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y)<1e-4)
      }
    }
  }
  assert.ok(!v.mesh.material.transparent)
  assert.doesNotMatch(v.mesh.material.fragmentShader,/water|reflection/i)
  release(s,v);stone.dispose()
})

test('School materials reuse the existing local atlas and preserve the active road channel',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture();loaded++;tex.addEventListener('dispose',()=>freed++);return tex
  })
  const west=schoolSite(),east=schoolEastSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  // Other existing territory calls need no new argument or sampler.
  const args:Parameters<typeof islandSkin>=['br',mask,depth,west]
  args[27]=east
  const skin=islandSkin(...args)
  const usual=islandSkin('br',mask,depth,west)
  const cell=(q:{x:number;z:number})=>({x:Math.floor(q.x/exteriorTileSize)*exteriorTileSize,z:Math.floor(q.z/exteriorTileSize)*exteriorTileSize})
  assert.notEqual(skin.landAt(cell(west.bounds)),skin.land)
  assert.equal(skin.landAt(cell(west.bounds)).uniforms.sunHeight.value,west.uniforms.sunHeight.value)
  assert.equal(skin.land.fragmentShader,usual.land.fragmentShader)
  assert.doesNotMatch(skin.land.fragmentShader,/schoolRoad/)
  assert.match(skin.landAt(cell(west.bounds)).fragmentShader,/schoolRoad/)
  assert.equal(usual.landAt(cell(west.bounds)),usual.land)
  assert.notEqual(skin.landAt(cell(east.bounds)),skin.land)
  assert.equal(skin.landAt(cell(east.bounds)).uniforms.sunHeight.value,east.uniforms.sunHeight.value)
  assert.equal(skin.landAt({x:-2000,z:-2000}),skin.land)
  assert.equal(skin.sea.material.fragmentShader,usual.sea.material.fragmentShader)
  assert.equal(skin.sea.material.uniforms.sunHeight,undefined)
  assert.equal(skin.land.uniforms.sunHeight.value,west.uniforms.sunHeight.value)
  assert.equal(Object.keys(skin.landAt(cell(east.bounds)).uniforms).length,Object.keys(skin.land.uniforms).length)
  const e=east.uniforms.sunHeight.value.image,w=west.uniforms.sunHeight.value.image
  assert.ok(e.width<=512&&w.width<=640)
  assert.ok(e.data.byteLength+w.data.byteLength<=2*(512**2+640**2))
  const plain=landCover('br'),withSchool=landCover('br',west,east)
  const a=plain.mask.image.data,c=withSchool.mask.image.data
  let differences=0
  for(let k=0;k<a.length;k+=2){assert.equal(a[k],c[k]);if(a[k+1]!==c[k+1])differences++}
  assert.ok(differences>0&&differences<5500,differences.toString())
  for(const p of [...west.schoolParts,...east.schoolParts])assert.ok(hallTreeOverlap([...west.cleared,...east.cleared],p.bounds.x,p.bounds.z,0))
  const {centre}=exteriorSchoolLayout()
  assert.ok(!hallTreeOverlap([...west.cleared,...east.cleared],centre.x+7,centre.z,0))
  const n=loaded,scene=new T.Scene(),forests=[west,east].map(site=>new FieldHall(site,light,schoolGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value}))
  // Point well west of the centre: the east batch is absent even though
  // the western batch is live. Both later coexist with independent bounds.
  const camera=new T.Vector3(west.bounds.x-455,west.grade,west.bounds.z)
  for(const f of forests)f.update(scene,camera)
  assert.equal(scene.children.length,1)
  for(const f of forests)f.update(scene,camera.set(west.bounds.x,west.grade,west.bounds.z))
  assert.equal(scene.children.length,2)
  for(const f of forests)f.update(scene,camera.setY(800))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,n)
  for(const f of forests)f.dispose()
  assert.equal(freed,0)
  plain.mask.dispose();withSchool.mask.dispose();skin.dispose();usual.dispose();mask.dispose();depth.dispose()
  assert.equal(freed,n)
})

test('School gym spectator rows have matching top surfaces in both render ranges',()=>{
  const s=schoolSite(),stone=new T.Texture(),v=schoolGeometry(s,light,stone)
  const wing=s.schoolParts.find(p=>p.id==='west-teaching-wing')!,rows=wing.spectatorTreads!
  const {centre}=exteriorSchoolLayout()
  assert.equal(rows.length,3)
  for(const limit of [v.shell,Infinity]){
    v.mesh.geometry.setDrawRange(0,limit)
    for(const row of rows){
      const top=row.y+row.h*.5
      const hit=at(v.mesh,row.x,top+.06,row.z,0,-1,0,.09)[0]
      assert.ok(hit&&Math.abs(hit.point.y-top)<1e-4)
    }
    const floor=at(v.mesh,centre.x-98.8,wing.base+.12,centre.z-57,0,-1,0,.2)[0]
    assert.ok(floor?.face&&Math.abs(floor.point.y-wing.base)<1e-4)
    assert.equal(v.mesh.geometry.attributes.surface.getX(floor.face.a),9)
    const top=wing.roof.y+wing.roof.h*.5
    const roof=at(v.mesh,wing.roof.x,top+.08,wing.roof.z,0,-1,0,.12)[0]
    assert.ok(roof?.face)
    assert.equal(v.mesh.geometry.attributes.surface.getX(roof.face.a),2)
  }
  release(s,v);stone.dispose()
})

test('School pool gallery renders the same floor, steps and open guard at both ranges',()=>{
  const s=schoolSite(),stone=new T.Texture(),v=schoolGeometry(s,light,stone)
  const p=s.schoolParts.find(p=>p.poolGallery)!,gallery=p.poolGallery!,b=gallery.deck
  const level=b.y+b.h*.5
  const section=s.sections.find(s=>s.model===p)!
  for(const limit of [v.shell,Infinity]){
    v.mesh.geometry.setDrawRange(0,limit)
    const up=at(v.mesh,b.x,level+.12,b.z,0,-1,0,.22)[0]
    assert.ok(up&&Math.abs(up.point.y-level)<1e-4)
    const below=at(v.mesh,b.x,p.base+.14,b.z,0,-1,0,.22)[0]
    assert.ok(below&&Math.abs(below.point.y-p.base)<1e-4)
    const tread=section.steps.find(t=>
      Math.abs(t.x-gallery.stair.x)<.001&&Math.abs(t.z-gallery.stair.z)<.31)!
    const y=tread.y+tread.h*.5
    assert.ok(at(v.mesh,tread.x,y+.01,tread.z,0,-1,0,.02)[0])
    for(const q of gallery.rails.slice(0,2)){
      const top=q.y+q.h*.5,dx=Math.sign(q.x-b.x)
      const rails=at(v.mesh,b.x,top-.053,b.z,dx,0,0,b.w*.5+.024)
      assert.ok(rails.some(r=>Math.abs(r.point.x-q.x)<.06),'missing elevated side railing')
    }
  }
  release(s,v);stone.dispose()
})

test('School: rooftop blocks and open guards match their collision bounds in both LODs',()=>{
  const s=schoolSite(),stone=new T.Texture(),v=schoolGeometry(s,light,stone)
  const p=s.schoolParts.find(p=>p.id==='teaching-block')!,{blocks,rails}=p.rooftop!
  for(const limit of [v.shell,Infinity]){
    v.mesh.geometry.setDrawRange(0,limit)
    for(const {cap,body} of blocks){
      const y=cap.y+cap.h*.5,z=body.z+body.d*.5
      const roof=at(v.mesh,cap.x,y+.1,cap.z,0,-1,0,.15)[0]
      assert.ok(roof&&Math.abs(roof.point.y-y)<1e-4)
      const side=at(v.mesh,body.x,body.y,z+.2,0,0,-1,.3)[0]
      assert.ok(side&&Math.abs(side.point.z-z)<1e-4)
    }
    for(const rail of rails){
      // Between two posts: see the handrail but not an opaque wall underneath.
      const x=rail.x-rail.w*.5+.44,z=rail.z-rail.d*.5
      const edge=at(v.mesh,x,rail.y+rail.h*.5-.05,z-.2,0,0,1,.35)[0]
      assert.ok(edge&&Math.abs(edge.point.z-z)<1e-4)
      assert.equal(at(v.mesh,x,rail.y,z-.2,0,0,1,.35).length,0)
    }
  }
  release(s,v);stone.dispose()
})
