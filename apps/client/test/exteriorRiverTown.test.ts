import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {exteriorBridgeHeight,exteriorActiveBridges,exteriorHeight,exteriorPaiNan,exteriorPaiNanRoofHeight,paiNanToWorld,paiNanProfileBounds} from '@rift/game'
import {hallSite,hallTreeOverlap} from '../src/exteriorHall.js'
import {riverTownGeometry,riverTownRoofPieces,riverTownSite} from '../src/exteriorRiverTown.js'
import {bridges,islandSkin,landCover,treeWidth} from '../src/exteriorSkin.js'
import {planTiles} from '../src/exteriorGrid.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Pai Nan packs both rows in one oriented batch, with exact roof and clear apertures at both LODs',()=>{
  const site=riverTownSite()!,model=exteriorPaiNan()
  assert.deepEqual(new Set(model.map(b=>b.bank)),new Set(['west','east']))
  assert.ok(model.length>=22&&model.length<=26)
  assert.ok(model.filter(b=>!b.closed).length>=14)
  assert.equal(site.sections.length,model.length)
  assert.ok(site.uniforms.sunHeight.value.image.width<=768)
  const rock=new T.Texture(),wood=new T.Texture(),{mesh,shell}=riverTownGeometry(site,light,rock,wood)
  mesh.updateMatrixWorld(true)
  const {geometry:g}=mesh,ray=new T.Raycaster()
  assert.equal(g.groups.length,0)
  assert.ok(g.index!.count>shell&&g.index!.count/3<18000&&shell/3<15000)
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const b of model){
      const pieces=riverTownRoofPieces(b)
      assert.ok(pieces.every(({box})=>b.floors.includes(box)))
      for(const {box:r,role} of pieces)for(const u of [-.45,-.18,0,.23,.46])for(const v of [-.43,0,.43]){
        const x=r.x+r.w*u,z=r.z+r.d*v,p=paiNanToWorld(x,z)
        const y=exteriorPaiNanRoofHeight(r,x,z)
        assert.notEqual(y,undefined,b.id)
        ray.set(new T.Vector3(p.x,y!+.3,p.z),new T.Vector3(0,-1,0))
        ray.far=.51
        const hit=ray.intersectObject(mesh)[0]
        assert.ok(hit&&Math.abs(hit.point.y-y!)<.004,b.id+' '+role+' roof')
      }
      if(b.closed)continue
      for(const door of b.doors){
        const {entry,inside}=door,u=inside.x-entry.x,v=inside.z-entry.z,length=Math.hypot(u,v),x=u/length,z=v/length
        const origin=paiNanToWorld(entry.x,entry.z),end=paiNanToWorld(entry.x+x,entry.z+z)
        ray.set(new T.Vector3(origin.x,b.base+1.58,origin.z),new T.Vector3(end.x-origin.x,0,end.z-origin.z))
        ray.far=length
        assert.equal(ray.intersectObject(mesh).length,0,b.id+' doorway')
      }
    }
    const cover=model.flatMap(riverTownRoofPieces).filter(p=>p.role==='cover')
    assert.equal(cover.length,1)
    const {box}=cover[0],a=paiNanToWorld(box.x,box.z-box.d*.36),z=paiNanToWorld(box.x,box.z+box.d*.34)
    const floor=Math.max(...Array.from({length:13},(_,i)=>{
      const t=i/12
      return exteriorHeight('sanhok',a.x+(z.x-a.x)*t,a.z+(z.z-a.z)*t)
    }))
    const line=new T.Vector3(z.x-a.x,0,z.z-a.z)
    assert.ok(box.y-box.h*.5-floor>2.65)
    ray.set(new T.Vector3(a.x,floor+1.65,a.z),line.clone().normalize());ray.far=line.length()
    assert.equal(ray.intersectObject(mesh).length,0,'the dry covered route is not a visually sealed room')
  }
  rock.dispose();wood.dispose();g.dispose();mesh.material.dispose()
  site.uniforms.sunHeight.value.dispose()
})

test('rotated town clearing leaves other tropical trees and road pixels untouched',()=>{
  const camp=hallSite(),town=riverTownSite()!
  const before=landCover('sanhok',camp),after=landCover('sanhok',camp,town)
  const kept=before.forest.flat().filter(t=>!hallTreeOverlap(town.cleared,t.x,t.z,treeWidth('sanhok',t.h)*.5+1))
  assert.deepEqual(after.forest.flat(),kept)
  const a=before.mask.image.data,b=after.mask.image.data
  for(let i=0;i<a.length;i+=2)assert.equal(a[i],b[i])
  before.mask.dispose();after.mask.dispose()
  camp.uniforms.sunHeight.value.dispose();town.uniforms.sunHeight.value.dispose()
})

test('both visible short bridge styles retain the exact traversable arch',()=>{
  const active=exteriorActiveBridges('sanhok')
  const decks=active.filter(b=>b.id.startsWith('sanhok-painan-'))
  assert.equal(decks.length,2)
  assert.ok(!active.some(b=>b.id==='sanhok-walk-0'))
  const mesh=bridges('sanhok'),ray=new T.Raycaster()
  for(const deck of decks){
    const {x,y,z,dx,dz,length}=deck
    for(let i=0;i<=64;i++)for(const offset of [-.33,0,.33]){
      const s=(i/64-.5)*(length-.05),u=offset*deck.width
      ray.set(new T.Vector3(x+s*dx+u*dz,y+4,z+s*dz-u*dx),new T.Vector3(0,-1,0))
      const hit=ray.intersectObject(mesh)[0]
      assert.ok(hit,'bridge must be visible at '+s)
      assert.ok(Math.abs(hit.point.y-exteriorBridgeHeight(deck,s))<.008,deck.id+' '+s+': '+hit.point.y)
    }
  }
  mesh.geometry.dispose();mesh.material.dispose()
})

test('the river-specific lookups and higher-detail allowance are bounded to Pai Nan',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const school=hallSite(),town=riverTownSite()!,mask=new T.DataTexture(),depth=new T.DataTexture()
  const island=islandSkin('sanhok',mask,depth,school,town)
  const peer=islandSkin('sanhok',mask,depth,school)
  const local=island.landAt({x:-200,z:600})
  assert.equal(island.land.fragmentShader,peer.land.fragmentShader)
  assert.equal(island.sea.material.fragmentShader,peer.sea.material.fragmentShader)
  assert.notEqual(local,island.land)
  assert.equal(local.uniforms.sunHeightRiver.value,town.uniforms.sunHeight.value)
  assert.match(local.fragmentShader,/riverAxes/)
  assert.equal(island.landAt({x:800,z:200}),island.land)
  const p=paiNanProfileBounds
  const stands=planTiles('sanhok',p.x-385,p.z,new Map())
  const cell=stands.find(q=>q.column===9&&q.row===13)
  assert.ok(cell&&cell.lod<=1)
  island.dispose();peer.dispose();mask.dispose();depth.dispose()
  school.uniforms.sunHeight.value.dispose();town.uniforms.sunHeight.value.dispose()
})
