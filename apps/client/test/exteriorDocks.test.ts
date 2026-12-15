import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorDocksLayout,exteriorDocksParts,exteriorHeight,exteriorTileSize} from '@rift/game'
import {docksGeometry,docksSite} from '../src/exteriorDocks.js'
import {FieldHall,hallTreeOverlap} from '../src/exteriorHall.js'
import {islandSkin,landCover,treeWidth} from '../src/exteriorSkin.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
const cast=(q:T.Mesh,x:number,y:number,z:number,dx:number,dy:number,dz:number,far:number)=>
  new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz).normalize(),0,far).intersectObject(q)

test('three warehouse shapes preserve their true openings and all tier/berth floor heights in both LODs',()=>{
  const s=docksSite(),stone=new T.Texture(),grit=new T.Texture(),v=docksGeometry(s,light,stone,grit)
  const g=v.mesh.geometry,parts=exteriorDocksParts(),[north,middle,south]=parts
  assert.equal(parts.filter(p=>p.group==='warehouse').length,3)
  assert.ok(north.roofPieces[0].w>north.roofPieces[0].d)
  assert.ok(middle.roofPieces[0].d>middle.roofPieces[0].w)
  assert.equal(south.roofPieces.length,2)
  assert.notEqual(south.roofPieces[0].y,south.roofPieces[1].y)
  assert.ok(g.attributes.position.array.every(Number.isFinite))
  for(const a of ['surface','datum'])assert.equal(g.attributes[a].count,g.attributes.position.count)
  assert.ok(g.index!.count>v.shell&&g.index!.count/3<14500&&v.shell/3<10200,
    JSON.stringify({near:g.index!.count/3,far:v.shell/3}))
  assert.equal(g.groups.length,0)
  for(const range of [Infinity,v.shell]){
    g.setDrawRange(0,range)
    for(const [i,p] of parts.entries()){
      for(const d of p.doors){
        const dx=d.inside.x-d.entry.x,dz=d.inside.z-d.entry.z,length=Math.hypot(dx,dz)
        const from=Math.min(2.6,length)
        const hit=cast(v.mesh,d.inside.x-from*dx/length,d.level+1.6,d.inside.z-from*dz/length,dx,0,dz,from)[0]
        assert.equal(hit,undefined,p.id+' '+d.side+' cannot be covered by cosmetic frames')
      }
      for(const b of [...p.roofPieces,...p.berth?.deckPieces??[]]){
        const top=b.y+b.h*.5,hit=cast(v.mesh,b.x,top+.18,b.z,0,-1,0,.20)[0]
        assert.ok(hit&&Math.abs(hit.point.y-top)<.0015,p.id+' shared top')
      }
      for(const b of s.sections[i].steps){
        const top=b.y+b.h*.5,hit=cast(v.mesh,b.x,top+.18,b.z,0,-1,0,.205)[0]
        assert.ok(hit&&Math.abs(hit.point.y-top)<.003)
      }
    }
    const {centre,berths}=exteriorDocksLayout()
    assert.equal(berths.length,2)
    // Mid-sea remains unroofed and both swim start points are native.
    assert.ok(exteriorHeight('sanhok',centre.x+56,centre.z-5)<0)
    assert.equal(cast(v.mesh,centre.x+56,10,centre.z-5,0,-1,0,30).length,0)
    for(const b of berths){
      const [outer]=b.wetJourney
      assert.ok(exteriorHeight('sanhok',outer.x,outer.z)<0)
      assert.equal(cast(v.mesh,outer.x,7,outer.z,0,-1,0,22).length,0,'wet stairs start with freestanding native water')
    }
  }
  g.dispose();v.mesh.material.dispose();stone.dispose();grit.dispose();s.uniforms.sunHeight.value.dispose()
})

test('the existing Docks chart protects road and sea defaults, and binds dry tint only on touching native pages',t=>{
  let loaded=0,freed=0
  t.mock.method(T.TextureLoader.prototype,'load',()=>{
    const tex=new T.Texture();loaded++;tex.addEventListener('dispose',()=>freed++)
    return tex
  })
  const s=docksSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const skin=islandSkin('sanhok',mask,depth,undefined,undefined,undefined,s)
  const blank=islandSkin('sanhok',mask,depth),other=islandSkin('br',mask,depth,undefined,undefined,undefined,s)
  const cell=(q:{x:number;z:number})=>({x:Math.floor(q.x/exteriorTileSize)*exteriorTileSize,z:Math.floor(q.z/exteriorTileSize)*exteriorTileSize})
  const q=skin.landAt(cell(s.bounds))
  assert.notEqual(q,skin.land)
  assert.equal(q.uniforms.sunHeight.value,s.uniforms.sunHeight.value)
  assert.equal(skin.land.fragmentShader,blank.land.fragmentShader)
  assert.equal(skin.land.fragmentShader.includes('tideRoad'),false)
  assert.equal(skin.sea.material.uniforms.sunHeight.value,s.uniforms.sunHeight.value)
  assert.equal(skin.sea.material.fragmentShader.includes('tideRoad'),false)
  assert.equal(skin.landAt({x:-1200,z:0}),skin.land)
  assert.equal(other.landAt(cell(s.bounds)),other.land)
  assert.ok(s.uniforms.sunHeight.value.image.data.byteLength<=2*768**2)
  const b=landCover('sanhok'),a=landCover('sanhok',s)
  for(let i=0;i<a.mask.image.data.length;i+=2)assert.equal(a.mask.image.data[i],b.mask.image.data[i])
  assert.deepEqual(a.forest.flat(),b.forest.flat().filter(t=>!hallTreeOverlap(s.cleared,t.x,t.z,treeWidth('sanhok',t.h)*.5+1)))
  const count=loaded,scene=new T.Scene()
  const docks=new FieldHall(s,light,docksGeometry,true,
    {base:skin.land.uniforms.stone.value,detail:skin.land.uniforms.grit.value})
  const eye=new T.Vector3(s.bounds.x,4,s.bounds.z)
  docks.update(scene,eye)
  assert.equal(scene.children.length,1)
  docks.update(scene,eye.setY(700))
  assert.equal(scene.children.length,0)
  assert.equal(loaded,count)
  docks.dispose()
  assert.equal(freed,0)
  skin.dispose();blank.dispose();other.dispose();mask.dispose();depth.dispose();a.mask.dispose();b.mask.dispose()
  assert.equal(freed,count)
})
