import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {architecture,windowOpening,type Building} from '@rift/game'
import {DistrictBatch} from '../src/scene/architecture.js'
import {facadeWindow,homeDoor,homePaint,roofCover,roofProfile} from '../src/scene/homes.js'
import {slideShutter,shutter} from '../src/scene/industry.js'
import type {SiteMaterials} from '../src/scene/surfaces.js'
import {windowTrim} from '../src/scene/windowTrim.js'
import {havenShop,shopPaint} from '../src/scene/havenShop.js'

const material=new T.MeshBasicMaterial({side:T.DoubleSide})
const buildings=architecture('br')
const residential=(b:Building)=>b.home==='townhouse'||b.home==='cottage'

test('only island homes use residential entryways; dedicated warehouses retain rolling shutters',()=>{
  const classes=new Set<string>()
  for(const b of buildings){
    const site=new DistrictBatch()
    site.building(b)
    classes.add(b.home+':'+b.levels)
    assert.equal(!!site.signs.vertexCount,!residential(b))
    assert.equal(!!roofProfile(b),residential(b)&&b.levels<=2)
    assert.equal(site.panes.vertexCount===0,residential(b))
  }
  for(const key of ['cottage:1','townhouse:2','townhouse:3','warehouse:1'])assert.ok(classes.has(key))
  for(const b of architecture('training')){
    assert.equal(b.home,undefined)
    assert.equal(roofProfile(b),undefined)
  }
})

test('paired doors retract through existing jambs and close exactly, while warehouse slats lift',()=>{
  const eye=new T.Vector3()
  for(const home of ['townhouse','cottage','warehouse']){
    const b=buildings.find(b=>b.home===home)!
    const box=b.parts.find(part=>part.kind==='door')!
    const mesh=residential(b)?homeDoor(box,material,homePaint(b).accent):shutter(box,material)
    eye.copy(mesh.position)
    const position=mesh.geometry.attributes.position,original=position.array.slice()
    slideShutter(mesh,true,.12,eye,45)
    for(let n=0;n<position.count;n++){
      const x=position.getX(n),y=position.getY(n)
      if(residential(b)){
        assert.ok(Math.abs(x)<=box.w/2+.001)
        assert.ok(Math.abs(x)>=Math.abs(original[n*3]))
        assert.equal(y,original[n*3+1])
      }else{
        assert.equal(x,original[n*3])
        assert.ok(y>=original[n*3+1])
      }
    }
    slideShutter(mesh,true,1,eye,45)
    assert.equal(mesh.geometry.drawRange.count,0)
    slideShutter(mesh,false,1,eye,45)
    assert.deepEqual(position.array,original)
    assert.equal(mesh.geometry.drawRange.count,Infinity)
  }
})

test('both grades of opening are clear from sill to lintel, for front, rear and side walls',()=>{
  const profiles=new Set<string>()
  for(const b of buildings){
    for(const a of b.parts.filter(a=>a.kind==='sill')){
      const [lip,jamb]=windowTrim(a)
      assert.equal(jamb.h,windowOpening(a))
      assert.ok(lip.y+lip.h<=a.y+a.h+.011)
      const side=a.w<a.d,len=side?a.d:a.w
      const key=[b.home,b.levels,a.h,side,Math.sign(side?a.x-b.x:a.z-b.z),len].join(':')
      if(profiles.has(key))continue
      profiles.add(key)
      const site=new DistrictBatch()
      facadeWindow(b,a,site,homePaint(b).accent)
      const parts=[site.trim.mesh(material),site.fittings.mesh(material)]
      const axis=side?new T.Vector3(1,0,0):new T.Vector3(0,0,1)
      for(const t of [-1,0,1])for(const v of [.046,windowOpening(a)/2,windowOpening(a)-.045]){
        const offset=t*(len/2-.065)
        const origin=new T.Vector3(a.x+(side?0:offset),a.y+a.h+v,a.z+(side?offset:0)).addScaledVector(axis,-.5)
        const ray=new T.Raycaster(origin,axis,0,1)
        assert.equal(ray.intersectObjects(parts).length,0,key)
      }
    }
  }
  assert.ok(profiles.size>12)
})

test('each side of the rendered pitch tracks the actual walking surface, including the ridge',()=>{
  const materials={get:()=>material} as unknown as SiteMaterials
  const roofs=[1,2].map(levels=>buildings.find(b=>b.levels===levels&&residential(b))!)
  for(const b of [...roofs,buildings.find(havenShop)!]){
    const site=new DistrictBatch()
    roofCover(b,site)
    site.surfaces.seal(b)
    const slope=b.parts.filter(p=>p.kind==='roofSlope')
    const meshes=[site.trim.mesh(material),...site.surfaces.meshes(materials)]
    const {half,ridge}=roofProfile(b)!
    for(let i=-80;i<=80;i++){
      const dz=i*half/80
      const ray=new T.Raycaster(new T.Vector3(b.x,ridge+1,b.z+dz),new T.Vector3(0,-1,0))
      const surface=ray.intersectObjects(meshes)[0]
      const top=slope.filter(t=>Math.abs(dz)<=t.d/2+1e-6).at(-1)!
      assert.ok(surface,'visible roof cannot have gaps')
      assert.ok(Math.abs(surface.point.y-top.y-top.h)<top.h/2+.021,JSON.stringify({i,dz,y:surface.point.y,top}))
    }
  }
})

test('the Haven shop keeps its door and five map-authored window openings free of static parts',()=>{
  const shops=buildings.filter(havenShop)
  assert.equal(shops.length,1)
  const [b]=shops
  assert.equal(homePaint(b),shopPaint)
  const site=new DistrictBatch()
  site.building(b)
  const surfaces=[...site.surfaces.meshes({get:()=>material} as unknown as SiteMaterials)]
  const meshes=[...surfaces,site.trim.mesh(material),site.fittings.mesh(material),site.lamps.mesh(material)]
  const holes=b.parts.filter(part=>part.kind==='door'||part.kind==='sill')
  assert.equal(holes.length,6)
  for(const a of holes){
    const side=a.w<a.d,door=a.kind==='door'
    const axis=side?new T.Vector3(Math.sign(a.x-b.x),0,0):new T.Vector3(0,0,Math.sign(a.z-b.z))
    const width=side?a.d:a.w,bottom=door?a.y:a.y+a.h,height=door?a.h:windowOpening(a)
    // From just inside the wall through the full exterior trim. An existing
    // locker sits further inside, behind the high front window.
    for(const t of [-1,-.5,0,.5,1])for(const v of [.06,height*.5,height-.06]){
      const offset=t*(width*.5-.07)
      const start=new T.Vector3(a.x+(side?0:offset),bottom+v,a.z+(side?offset:0)).addScaledVector(axis,-.33)
      assert.equal(new T.Raycaster(start,axis,0,1).intersectObjects(meshes).length,0,a.kind+' '+a.id)
    }
  }
})

test('ground-floor trim and wall have just one exterior skin at every sampled height',()=>{
  // Front faces only: an almost coplanar second face can win depth testing
  // as the camera moves, even when it cannot be seen at close range.
  const skin=new T.MeshBasicMaterial()
  const materials={get:()=>skin} as unknown as SiteMaterials
  for(const map of ['training','tdm','foundry','br','sanhok'] as const){
    for(const b of architecture(map)){
      const site=new DistrictBatch()
      site.building(b)
      const meshes=[site.trim.mesh(skin),...site.surfaces.meshes(materials)]
      for(const p of b.parts){
        if(p.y!==b.y||(p.kind!=='wall'&&p.kind!=='sill'))continue
        const side=p.w<p.d
        const normal=side?new T.Vector3(Math.sign(p.x-b.x),0,0):new T.Vector3(0,0,Math.sign(p.z-b.z))
        const origin=new T.Vector3(p.x,p.y,p.z).addScaledVector(normal,(side?p.w:p.d)/2+.04)
        const ray=new T.Raycaster(origin,normal.negate(),0,.08)
        for(const h of [.106,.272,.395,.615]){
          ray.ray.origin.y=p.y+h
          const hits=ray.intersectObjects(meshes,false)
          const label:string=map+' '+b.style+' '+p.kind+' '+p.id+' at '+h
          assert.equal(hits.length,1,label)
          assert.ok(Math.abs(hits[0].distance-.04)<.00005,label)
        }
      }
      for(const mesh of meshes)mesh.geometry.dispose()
    }
  }
  skin.dispose()
})
