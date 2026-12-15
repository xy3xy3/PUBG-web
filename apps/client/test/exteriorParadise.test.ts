import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorBlueprint,exteriorParadise,exteriorParadiseCourt,exteriorParadiseLayout,exteriorParadiseRoofHeight,exteriorTile,exteriorTileSize as side} from '@rift/game'
import {FieldHall,hallSite,hallTreeOverlap} from '../src/exteriorHall.js'
import {islandSkin,landCover,treeWidth} from '../src/exteriorSkin.js'
import {makeTerrainPage,pageHeight} from '../src/exteriorGrid.js'
import {riverTownSite} from '../src/exteriorRiverTown.js'
import {paradiseGeometry,paradiseSite} from '../src/exteriorParadise.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('terracotta roofs agree with flight landings and archways remain open at both LODs',()=>{
  const site=paradiseSite(),plaster=new T.Texture(),wood=new T.Texture()
  const {mesh,shell}=paradiseGeometry(site,light,plaster,wood)
  const g=mesh.geometry,ray=new T.Raycaster(),{floors,parts}=exteriorParadise()
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  assert.equal(exteriorParadise().parts.length,13)
  assert.ok(shell/3<17500)
  assert.ok(g.index!.count>shell&&g.index!.count/3<22000)
  assert.equal(g.groups.length,0)
  assert.ok(site.uniforms.sunHeight.value.image.width<=640)
  for(const range of [Infinity,shell]){
    g.setDrawRange(0,range)
    for(const b of floors.filter(b=>b.kind==='roof')){
      for(const [u,v] of [[0,0],[.18,.18],[.4,.04],[-.22,-.3],[.2,.45],[-.46,.4]]){
        const x=b.x+u*b.w,z=b.z+v*b.d
        ray.set(new T.Vector3(x,b.y+8,z),new T.Vector3(0,-1,0))
        ray.far=10
        const hit=ray.intersectObject(mesh)[0]
        assert.ok(hit&&Math.abs(hit.point.y-exteriorParadiseRoofHeight(b,x,z))<.001,JSON.stringify({b,u,v}))
      }
    }
    for(const part of parts)for(const door of part.doors){
      const dir=new T.Vector3(door.inside.x-door.entry.x,0,door.inside.z-door.entry.z).normalize()
      const origin=new T.Vector3(door.entry.x,part.base+1.42,door.entry.z)
      const length=Math.hypot(door.inside.x-door.entry.x,door.inside.z-door.entry.z)
      const side=new T.Vector3(-dir.z,0,dir.x)
      for(const off of [-.21,0,.21]){
        ray.set(origin.clone().addScaledVector(side,off*door.width),dir)
        ray.far=length
        assert.equal(ray.intersectObject(mesh).length,0,JSON.stringify({part:part.id,door,off}))
      }
    }
    // The lower east return keeps the wall where two pavilion wings meet.
    // A backed decorative high recess is not a passable doorway.
    const east=parts.find(p=>p.id==='east-deep-pavilion')!,joins=parts.find(p=>p.id==='east-court-return')!
    const seam=joins.roof.x+joins.roof.w*.5
    const recess=east.walls.find(b=>b.kind==='lintel'&&b.h>2&&Math.abs(b.x-seam-.125)<.03
      &&b.z>joins.roof.z-joins.roof.d*.5+.7&&b.z<joins.roof.z+joins.roof.d*.5-.7)
    assert.ok(recess)
    ray.set(new T.Vector3(recess.x-.38,recess.y-recess.h*.5-.53,recess.z),new T.Vector3(1,0,0))
    ray.far=.76
    assert.ok(ray.intersectObject(mesh).length>0,'the shared party wall is solid')
  }
  g.dispose();mesh.material.dispose();plaster.dispose();wood.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the layered tile finish stays on the three actual eastern caps at both draw distances',()=>{
  const site=paradiseSite(),tex=new T.Texture(),{mesh,shell}=paradiseGeometry(site,light,tex)
  const g=mesh.geometry,{position,surface,datum}=g.attributes
  const names=['east-deep-pavilion','east-court-return','east-outside-return']
  const east=exteriorParadise().parts.filter(p=>names.includes(p.id))
  assert.equal(east.length,3)
  const areas=new Map<string,number>()
  for(let i=0;i<g.index!.count;i+=3){
    const ids=[0,1,2].map(k=>g.index!.getX(i+k))
    if(!ids.some(k=>surface.getX(k)===10))continue
    assert.ok(i<shell&&ids.every(k=>surface.getX(k)===10))
    const [a,b,c]=ids.map(k=>new T.Vector3().fromBufferAttribute(position,k))
    const part=east.find(({roof:r})=>[a,b,c].every(v=>
      Math.abs(v.x-r.x)<=r.w/2+.001&&Math.abs(v.z-r.z)<=r.d/2+.001))
    assert.ok(part)
    const roof=part.roof,eave=roof.y+roof.h/2
    assert.ok(ids.every(k=>Math.abs(datum.getX(k)-eave)<.001))
    for(const v of [a,b,c])assert.ok(Math.abs(v.y-exteriorParadiseRoofHeight(roof,v.x,v.z))<.001)
    const area=Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))/2
    areas.set(part.id,(areas.get(part.id)??0)+area)
  }
  for(const {id,roof} of east)assert.ok(Math.abs((areas.get(id)??0)-roof.w*roof.d)<.01,id)
  g.dispose();mesh.material.dispose();tex.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the five exposed eastern gables turn up without adding a horizontal landing surface',()=>{
  const site=paradiseSite(),tex=new T.Texture(),{mesh,shell}=paradiseGeometry(site,light,tex)
  const g=mesh.geometry,{position,surface,uv,datum}=g.attributes
  const east=exteriorParadise().parts.filter(p=>p.id.startsWith('east-'))
  const ends=new Map<string,{low:number;tip:number}>()
  let triangles=0
  for(let i=0;i<g.index!.count;i+=3){
    const ids=[0,1,2].map(k=>g.index!.getX(i+k))
    if(!ids.some(k=>surface.getX(k)===11))continue
    assert.ok(i<shell&&ids.every(k=>surface.getX(k)===11))
    const [a,b,c]=ids.map(k=>new T.Vector3().fromBufferAttribute(position,k))
    assert.ok(Math.abs((b.x-a.x)*(c.z-a.z)-(c.x-a.x)*(b.z-a.z))<1e-6)
    triangles++
  }
  assert.ok(triangles>0&&triangles<=240)
  for(let k=0;k<position.count;k++){
    if(surface.getX(k)!==11)continue
    const part=east.find(({roof:r})=>Math.abs(datum.getX(k)-r.y-r.h/2)<.001)
    assert.ok(part)
    const r=part.roof,x=position.getX(k),z=position.getZ(k),t=uv.getX(k)
    const [u,v]=r.w>r.d?[(x-r.x)/r.w,(z-r.z)/r.d]:[(z-r.z)/r.d,(x-r.x)/r.w]
    assert.ok(Math.abs(Math.abs(u)-(.47+.03*t))<.0001&&Math.abs(Math.abs(v)-.5*t)<.0001)
    if(part.id==='east-court-return')assert.ok(u<0,'no scroll at the party wall')
    const y=position.getY(k),lift=y-exteriorParadiseRoofHeight(r,x,z)
    if(uv.getY(k)===0){assert.ok(Math.abs(lift)<.001);continue}
    assert.ok(lift>0&&lift<1.4)
    if(t===0)continue
    const key=[part.id,Math.sign(u),Math.sign(v)].join(':')
    const curve=ends.get(key)??{low:Infinity,tip:-Infinity}
    curve.low=Math.min(curve.low,y)
    if(t===1)curve.tip=y
    ends.set(key,curve)
  }
  assert.equal(ends.size,10)
  for(const {low,tip} of ends.values())assert.ok(tip>low+.15)
  g.dispose();mesh.material.dispose();tex.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the optical inner basin is bounded to its exact model, with native ground below and a dry stone rim',()=>{
  const site=paradiseSite(),tex=new T.Texture(),{mesh,shell}=paradiseGeometry(site,light,tex)
  const g=mesh.geometry,c=exteriorParadiseCourt().basin,ray=new T.Raycaster()
  const first=c.interior[0],last=c.interior[2],tiles=new Map<string,{t:ReturnType<typeof exteriorTile>;g:T.BufferGeometry}>()
  assert.ok(c.water>c.bed&&c.water<c.crest)
  const isFilm=(h:T.Intersection)=>h.face!==undefined&&h.face!==null&&g.attributes.surface.getX(h.face.a)===7
  for(const draw of [shell,Infinity]){
    g.setDrawRange(0,draw)
    for(let u=0;u<=10;u++)for(let v=0;v<=9;v++){
      const x=first.x+(last.x-first.x)*(.019+.962*u/10),z=first.z+(last.z-first.z)*(.019+.962*v/9)
      const i=Math.floor(10+x/side),j=Math.floor(10+z/side),key=i+':'+j
      if(!tiles.has(key)){const t=exteriorTile('sanhok',i,j,0);tiles.set(key,{t,g:makeTerrainPage(t,'sanhok')})}
      const {t,g:terrain}=tiles.get(key)!
      assert.ok(pageHeight(t,terrain,x,z)<c.water-.01)
      ray.set(new T.Vector3(x,c.water+.024,z),new T.Vector3(0,-1,0));ray.far=.041
      const hit=ray.intersectObject(mesh).find(isFilm)
      assert.ok(hit&&Math.abs(hit.point.y-c.water)<.001)
    }
  }
  for(const rim of c.rims){
    const y=rim.y+rim.h*.5
    ray.set(new T.Vector3(rim.x,y+.01,rim.z),new T.Vector3(0,-1,0));ray.far=.03
    assert.ok(ray.intersectObject(mesh).some(h=>Math.abs(h.point.y-c.crest)<.001&&!isFilm(h)))
  }
  ray.set(new T.Vector3(first.x-.48,c.water+.025,(first.z+last.z)*.5),new T.Vector3(0,-1,0));ray.far=.055
  assert.ok(!ray.intersectObject(mesh).some(isFilm))
  for(const {g} of tiles.values())g.dispose()
  g.dispose();mesh.material.dispose();tex.dispose();site.uniforms.sunHeight.value.dispose()
})

test('native court and outer pads use distinct tones while the active road atlas and global sea stay unchanged',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const site=paradiseSite(),layout=exteriorParadiseLayout(),map='sanhok'
  const mapCover=landCover(map),after=landCover(map,site),depth=new T.DataTexture()
  const old=islandSkin(map,mapCover.mask,depth),newer=islandSkin(map,mapCover.mask,depth,undefined,undefined,site)
  assert.equal(old.sea.material.fragmentShader,newer.sea.material.fragmentShader)
  for(let k=0;k<mapCover.mask.image.data.length;k+=2)assert.equal(mapCover.mask.image.data[k],after.mask.image.data[k])
  const {sunHeight,sunOrigin,sunStep}=site.uniforms,{width:n,data}=sunHeight.value.image
  function g(u:number,v:number){
    const x=layout.centre.x+u,z=layout.centre.z+v
    const i=Math.floor((x-sunOrigin.value.x)/sunStep.value),j=Math.floor((z-sunOrigin.value.z)/sunStep.value)
    assert.ok(i>=0&&j>=0&&i<n&&j<n)
    return data[2*(j*n+i)+1]
  }
  assert.ok(g(9,8)>145&&g(9,8)<180&&g(-42,-8)>222)
  assert.ok(g(-65,-110)>=73&&g(-84,-70)<28)
  const {width:coverN,data:cover}=mapCover.mask.image,scale=coverN/exteriorBlueprint[map].extent
  const col=(value:number)=>Math.floor(value*scale+coverN/2)
  for(const b of exteriorParadise().parts){
    const r=b.roof
    for(const u of [-.33,0,.33])for(const v of [-.33,0,.33]){
      const x=col(r.x+u*r.w),z=col(r.z+v*r.d)
      assert.ok(cover[2*(z*coverN+x)]<95,'retired road must not paint beneath '+b.id)
    }
  }
  old.dispose();newer.dispose();mapCover.mask.dispose();after.mask.dispose();depth.dispose();site.uniforms.sunHeight.value.dispose()
})

test('the garden removes only encroaching tropical trees, preserving the two other districts',()=>{
  const camp=hallSite(),town=riverTownSite()!,resort=paradiseSite()
  const before=landCover('sanhok',camp,town),after=landCover('sanhok',camp,town,resort)
  const kept=before.forest.flat().filter(t=>!hallTreeOverlap(resort.cleared,t.x,t.z,treeWidth('sanhok',t.h)*.5+1))
  assert.deepEqual(after.forest.flat(),kept)
  before.mask.dispose();after.mask.dispose()
  for(const s of [camp,town,resort])s.uniforms.sunHeight.value.dispose()
})

test('the resort is a single streamed mesh; its edge band avoids texture churn and disposes on exit',t=>{
  let loaded=0,released=0
  t.mock.method(T.TextureLoader.prototype,'load',(url:string)=>{
    assert.match(url,/^\/art\/(rough_plaster_broken|old_wooden_floor_01)_diff_1k\.jpg$/)
    loaded++
    const texture=new T.Texture()
    texture.addEventListener('dispose',()=>released++)
    return texture
  })
  const site=paradiseSite(),hall=new FieldHall(site,light,paradiseGeometry,true),scene=new T.Scene()
  const move=(distance:number)=>hall.update(scene,new T.Vector3(site.bounds.x+distance,site.grade,site.bounds.z))
  move(630)
  assert.equal(loaded,0)
  move(540)
  const mesh=scene.children[0] as T.Mesh
  assert.equal(scene.children.length,1)
  assert.ok(mesh.geometry.drawRange.count<mesh.geometry.index!.count)
  move(35)
  assert.equal(mesh.geometry.drawRange.count,Infinity)
  move(638)
  assert.equal(scene.children[0],mesh)
  assert.equal(loaded,2)
  move(652)
  assert.equal(scene.children.length,0)
  assert.equal(released,2)
  move(0);hall.dispose()
  assert.equal(scene.children.length,0)
  assert.equal(released,4)
})
