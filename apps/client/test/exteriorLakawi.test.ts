import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {exteriorHeight,exteriorLakawi,exteriorLakawiPanDistance,exteriorLakawiRoofHeight,exteriorTile,exteriorTileSize as side} from '@rift/game'
import {lakawiSite,lakawiGeometry} from '../src/exteriorLakawi.js'
import {hallSite,FieldHall} from '../src/exteriorHall.js'
import {islandSkin,landCover} from '../src/exteriorSkin.js'
import {makeTerrainPage,pageHeight,stitchPage} from '../src/exteriorGrid.js'

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Lakawi renders the two distinct coast platforms, hips and rotated dry board routes as shared geometry',()=>{
  const local=lakawiSite(),stone=new T.Texture(),{mesh,shell}=lakawiGeometry(local,light,stone),g=mesh.geometry,town=exteriorLakawi()
  assert.equal(town.pans.length,11)
  assert.equal(town.buildings.filter(b=>b.style==='shore').length,2)
  assert.ok(town.boardwalks.some(w=>w.zone==='north-shore')&&town.boardwalks.some(w=>w.zone==='south-shore'))
  assert.ok(g.index!.count>shell&&g.index!.count/3<=17500&&shell/3<=13000)
  assert.equal(g.groups.length,0)
  for(const a of Object.values(g.attributes)){
    assert.equal(a.count,g.attributes.position.count)
    assert.ok(a.array.every(Number.isFinite))
  }
  const ray=new T.Raycaster()
  function hits(x:number,y:number,z:number,count:number){
    ray.set(new T.Vector3(x,y+.145,z),new T.Vector3(0,-1,0));ray.far=.26
    return ray.intersectObject(mesh).filter(h=>h.faceIndex!=null&&h.faceIndex*3<count)
  }
  for(const count of [Infinity,shell]){
    g.setDrawRange(0,count)
    for(const b of town.buildings){
      const r=b.roof
      for(const u of [-.43,-.17,.13,.41])for(const v of [-.42,.07,.39]){
        const x=r.x+r.w*u,z=r.z+r.d*v,y=exteriorLakawiRoofHeight(r,x,z)
        assert.ok(y!==undefined)
        assert.ok(hits(x,y,z,count).some(q=>Math.abs(q.point.y-y)<.004),b.id+' roof')
      }
    }
    for(const w of town.boardwalks){
      const {grade}=w,c=Math.cos(grade.yaw??0),s=Math.sin(grade.yaw??0),dir=grade.up==='z'?1:-1
      for(const t of [.09,.28,.55,.74,.92])for(const p of [-.29,0,.29]){
        const u=p*grade.w,v=(t-.5)*grade.d*dir,x=grade.x+c*u+s*v,z=grade.z-s*u+c*v
        const y=grade.low+(grade.high-grade.low)*t
        assert.ok(hits(x,y,z,count).some(q=>Math.abs(q.point.y-y)<.004),w.id+' real board height')
      }
    }
  }
  g.setDrawRange(0,Infinity)
  for(const p of town.pans){
    const hit=hits(p.x,p.film,p.z,Infinity).find(q=>q.face&&g.attributes.surface.getX(q.face.a)===6)
    assert.ok(hit&&Math.abs(hit.point.y-p.film)<.004,'thin film stays in precise pan: '+p.id)
  }
  g.setDrawRange(0,shell)
  const f=town.pans[0]
  assert.ok(!hits(f.x,f.film,f.z,shell).some(q=>q.face&&g.attributes.surface.getX(q.face.a)===6),'film fades out in distant geometric shell')
  g.dispose();mesh.material.dispose();stone.dispose();local.uniforms.sunHeight.value.dispose()
})

test('only near Lakawi rim cells add precision; stitched edges and shared dry pan height agree',()=>{
  const town=exteriorLakawi(),tiles=new Map<string,ReturnType<typeof exteriorTile>>()
  for(const p of town.pans){
    const i=Math.floor(10+p.x/side),j=Math.floor(10+p.z/side),key=i+':'+j
    if(!tiles.has(key))tiles.set(key,exteriorTile('sanhok',i,j,0))
  }
  let enriched=0
  for(const tile of tiles.values()){
    const g=makeTerrainPage(tile,'sanhok')
    if(g.userData.lakawiRim){
      enriched++
      assert.ok(g.attributes.position.count>tile.stride**2)
      assert.ok(g.index!.count/3<=33000,'bounded additional triangles per tile')
      assert.equal(g.userData.lakawiRim.step,.78125)
      const lodChange=[1,1,2,2]
      stitchPage(g,tile,0,lodChange)
      const pos=g.attributes.position as T.BufferAttribute
      for(const {i,a,b,t} of g.userData.lakawiRim.edges)
        assert.ok(Math.abs(pos.getY(i)-((1-t)*pos.getY(a)+t*pos.getY(b)))<.00001)
      for(const p of town.pans){
        const d=p.x-tile.origin.x,e=p.z-tile.origin.z
        if(d<.01||e<.01||d>=side-.01||e>=side-.01)continue
        assert.ok(exteriorLakawiPanDistance(p,p.x,p.z)<=-.5)
        assert.ok(Math.abs(pageHeight(tile,g,p.x,p.z)-exteriorHeight('sanhok',p.x,p.z))<.018,p.id)
      }
    }
    g.dispose()
  }
  assert.ok(enriched>=2&&enriched<=4)
  const outside=exteriorTile('sanhok',4,11,0),normal=makeTerrainPage(outside,'sanhok')
  assert.equal(normal.attributes.position.count,outside.stride**2);normal.dispose()
})

test('local wet sediment coverage cannot alter wide road or sea shaders',t=>{
  t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture())
  const local=lakawiSite(),school=hallSite(),mask=new T.DataTexture(),depth=new T.DataTexture()
  const before=islandSkin('sanhok',mask,depth,school)
  const after=islandSkin('sanhok',mask,depth,school,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,undefined,local)
  assert.equal(after.sea.material.fragmentShader,before.sea.material.fragmentShader)
  assert.equal(after.land.fragmentShader,before.land.fragmentShader)
  const chart=local.uniforms.sunHeight.value,{x,z}=local.uniforms.sunOrigin.value,step=local.uniforms.sunStep.value
  for(const p of exteriorLakawi().pans){
    const u=Math.floor((p.x-x)/step),v=Math.floor((p.z-z)/step)
    assert.ok(chart.image.data[2*(v*chart.image.width+u)+1]>190)
    const stamp=after.landAt({x:Math.floor(p.x/side)*side,z:Math.floor(p.z/side)*side})
    assert.equal(stamp.uniforms.sunHeight.value,chart)
  }
  const center=exteriorLakawi().centre
  function sediment(u:number,v:number){
    const i=Math.floor((center.x+u-x)/step),j=Math.floor((center.z+v-z)/step)
    assert.ok(i>=0&&j>=0&&i<chart.image.width&&j<chart.image.height)
    return chart.image.data[2*(j*chart.image.width+i)+1]
  }
  for(const [u,v] of [[34.5,-21.2],[41.2,-15.7],[48.7,-3.6],[52.8,3.5],
    [1.1,47.1],[9.2,50.6],[25.1,53],[31,54.2]]){
    assert.ok(exteriorHeight('sanhok',center.x+u,center.z+v)>2)
    const tint=sediment(u,v)
    assert.ok(tint>=136&&tint<=168,'dry shoulder trace '+u+','+v+' hue '+tint)
  }
  for(const [u,v] of [[32,-11],[42,-28],[49,11],[3,40],[8,57],[25,61],[51,37]]){
    assert.ok(sediment(u,v)<42,'preserved native grass '+u+','+v)
  }
  const plain=landCover('sanhok',school),withVillage=landCover('sanhok',school,local)
  for(let i=0;i<plain.mask.image.data.length;i+=2)assert.equal(plain.mask.image.data[i],withVillage.mask.image.data[i])
  const scene=new T.Scene(),eye=new T.Vector3(local.bounds.x,local.grade,local.bounds.z)
  const district=new FieldHall(local,light,lakawiGeometry,true,{base:after.land.uniforms.stone.value,detail:after.land.uniforms.grit.value})
  district.update(scene,eye);assert.equal(scene.children.length,1)
  district.update(scene,eye.setY(810));assert.equal(scene.children.length,0)
  district.dispose();plain.mask.dispose();withVillage.mask.dispose()
  before.dispose();after.dispose();mask.dispose();depth.dispose();school.uniforms.sunHeight.value.dispose()
})
