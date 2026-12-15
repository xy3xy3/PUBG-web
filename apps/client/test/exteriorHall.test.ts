import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {exteriorActiveRoads,exteriorBlueprint,exteriorBootcampCentre,exteriorBootcampCoreParts,exteriorBootcampLayout,exteriorCampHall,exteriorCampOutworks,exteriorCampOutworkRoofHeight,exteriorRoads} from '@rift/game'
import {FieldHall,hallSite,hallTreads,hallTreeOverlap} from '../src/exteriorHall.js'
import {bootcampSites} from '../src/exteriorBootcamp.js'
import {bootcampArtGeometry} from '../src/exteriorBootcampArt.js'
import {landCover,treeWidth} from '../src/exteriorSkin.js'

test('all stair meshes span the walker ramp and stay within half a riser of it',()=>{
  for(const s of [exteriorCampHall(),...exteriorCampOutworks()].flatMap(m=>m.stairs)){
    const alongX=s.up.endsWith('x'),sign=s.up.startsWith('-')?-1:1
    const middle=alongX?s.x:s.z,length=alongX?s.w:s.d
    let u=0
    for(const step of hallTreads(s)){
      const stride=alongX?step.w:step.d
      const centre=((alongX?step.x:step.z)-middle)*sign+length/2
      assert.ok(Math.abs(centre-u-stride/2)<1e-6)
      for(const t of [u,u+stride]){
        const surface=s.low+(s.high-s.low)*t/length
        assert.ok(Math.abs(step.y+step.h/2-surface)<=.09001)
      }
      u+=stride
    }
    assert.ok(Math.abs(u-length)<1e-6)
  }
})

const light={density:{value:.001},fogTint:{value:new T.Color()}}
test('Bootcamp core and outskirts are independent single draws with the physical door and window openings',()=>{
  const {core,perimeter}=bootcampSites(),plaster=new T.Texture()
  assert.ok(core.sections.length>=16)
  assert.equal(perimeter.sections.length,exteriorCampOutworks().filter(b=>b.district==='perimeter').length)
  for(const site of [core,perimeter]){
    const {mesh,shell}=bootcampArtGeometry(site,light,plaster),g=mesh.geometry
    assert.equal(g.groups.length,0)
    assert.ok(shell<g.index!.count&&g.index!.count/3<26000)
    assert.ok(site.uniforms.sunHeight.value.image.width<=768)
    for(const attribute of Object.values(g.attributes)){
      assert.equal(attribute.count,g.attributes.position.count)
      assert.ok(attribute.array.every(Number.isFinite))
    }
    const ray=new T.Raycaster()
    for(const {model:{walls}} of site.sections)for(const b of walls.filter(b=>b.kind==='lintel')){
      const direction=b.w>b.d?new T.Vector3(0,0,1):new T.Vector3(1,0,0)
      const top=b.y-b.h/2
      const sill=walls.find(a=>a.kind==='sill'&&a.x===b.x&&a.z===b.z&&a.y+a.h/2<top&&a.y+a.h/2>top-2)
      const centre=sill?(top+sill.y+sill.h/2)/2:top-.65
      ray.set(new T.Vector3(b.x,centre,b.z).addScaledVector(direction,-.42),direction)
      ray.far=.84
      assert.equal(ray.intersectObject(mesh).length,0,JSON.stringify(b))
    }
    g.dispose();mesh.material.dispose();site.uniforms.sunHeight.value.dispose()
  }
  plaster.dispose()
})

test('shared exterior openings retain their true widths in both detail ranges',()=>{
  const {core,perimeter}=bootcampSites(),stone=new T.Texture(),ray=new T.Raycaster()
  const {mesh,shell}=bootcampArtGeometry(core,light,stone),g=mesh.geometry
  const parts=exteriorBootcampCoreParts()
  for(const count of [shell,g.index!.count]){
    g.setDrawRange(0,count)
    for(const part of parts)for(const {entry,inside,via,width} of part.doors){
      const from=via?.at(-1)??entry
      const direction=new T.Vector3(inside.x-from.x,0,inside.z-from.z),length=direction.length()
      direction.normalize()
      const transverse=new T.Vector3(-direction.z,0,direction.x)
      for(const offset of [0,width/2-.15,-width/2+.15]){
        const start=new T.Vector3(from.x,part.base+1.55,from.z).addScaledVector(transverse,offset)
        ray.set(start,direction);ray.far=length
        assert.equal(ray.intersectObject(mesh).length,0,part.id+' real ground opening '+offset)
      }
    }
  }
  g.dispose();mesh.material.dispose();stone.dispose()
  core.uniforms.sunHeight.value.dispose();perimeter.uniforms.sunHeight.value.dispose()
})

test('level red U with one southern stair aperture and a separate exact low opening',()=>{
  const {core,perimeter}=bootcampSites(),stone=new T.Texture(),ray=new T.Raycaster()
  const {mesh,shell}=bootcampArtGeometry(core,light,stone),g=mesh.geometry,klass=g.getAttribute('faceClass')
  const parts=exteriorBootcampCoreParts(),red=parts.filter(p=>p.role==='red-core')
  const low=parts.filter(p=>p.role==='low-annex')
  assert.equal(red.length,3)
  assert.equal(low.length,1)
  const annex=low[0],redY=red[0].roof.y+red[0].roof.h/2,lowY=annex.roof.y+annex.roof.h/2
  assert.ok(redY-lowY>2.4)
  const hole=annex.roofForm.openings[0]
  assert.equal(annex.roofForm.openings.length,1)
  assert.equal(hole.kind,'opening')
  assert.equal(hole.cuts.length,5)
  const south=red.find(p=>p.id==='south-arm')!
  const access=south.roofAccess!
  const stairOpening=south.roofForm.openings[0]
  assert.ok(access&&access.stair.up==='x')
  assert.equal(red.flatMap(p=>p.roofForm.openings).length,1)
  assert.equal(stairOpening.kind,'stair')
  assert.equal(stairOpening.cuts.length,1)
  assert.ok(red.every(p=>p.roofForm.pieces.every(b=>Math.abs(b.y+b.h/2-redY)<.0001)))
  assert.equal(g.groups.length,0)
  const join=red.find(p=>p.id==='west-spine')!.roof
  assert.ok(Math.abs(annex.roof.x+annex.roof.w*.5-(join.x-join.w*.5))<.001,'only the low annex meets the outer west edge')
  const down=(x:number,y:number,z:number,far:number)=>{
    ray.set(new T.Vector3(x,y,z),new T.Vector3(0,-1,0));ray.far=far
    return ray.intersectObject(mesh)
  }
  for(const far of [false,true]){
    g.setDrawRange(0,far?shell:g.index!.count)
    for(const part of parts){
      for(const b of part.roofForm.pieces){
        assert.ok(part.floors.includes(b),'roof skin follows real shared pieces')
        const finish=part.role==='low-annex'?10:6,y=b.y+b.h*.5
        assert.ok(down(b.x,y+.045,b.z,.08).some(m=>Math.abs(m.point.y-y)<.004&&m.face&&klass.getX(m.face.a)===finish))
      }
      for(const b of part.roofForm.parapets){
        assert.ok(part.walls.includes(b))
        const y=b.y+b.h*.5
        assert.ok(down(b.x,y+.043,b.z,.08).some(m=>Math.abs(m.point.y-y)<.004&&m.face&&klass.getX(m.face.a)===8))
      }
    }
    for(const {x,z,w,d} of hole.cuts)for(const u of [-.27,0,.27])for(const v of [-.25,.26]){
      const hit=down(x+u*w,lowY+.06,z+v*d,hole.depth+.16)
      assert.ok(hit.length>0&&Math.abs(hit[0].point.y-annex.base)<.004,
        'visible silhouettes leave a real hole all the way to the same shared lower support')
    }
    const cut=stairOpening.area
    const openTreads=hallTreads(access.stair).filter(b=>Math.abs(b.x-cut.x)+b.w/2<cut.w/2-.03)
    assert.ok(openTreads.length>5)
    for(const tread of openTreads)for(const offset of [-.29,0,.29]){
      const y=tread.y+tread.h/2,z=tread.z+offset*tread.d
      const hit=down(tread.x,redY+.055,z,stairOpening.depth+.18)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.004&&hit.face&&klass.getX(hit.face.a)===0,
        'the functional opening shows the actual tread below, not a flat cover or decal')
    }
    const a=openTreads[0],b=openTreads.at(-2)!
    const length=Math.hypot(b.x-a.x,b.y+b.h/2-a.y-a.h/2)
    ray.set(new T.Vector3(a.x,a.y+a.h/2+1.5,a.z),
      new T.Vector3(b.x-a.x,b.y+b.h/2-a.y-a.h/2,0).normalize())
    ray.far=length
    assert.equal(ray.intersectObject(mesh).length,0,'stair headroom under the open roof')
    for(const wing of red.filter(p=>p.id!=='west-spine')){
      const seam=join.x+join.w*.5
      for(const dx of [-.081,.081]){
        const hit=down(seam+dx,redY+.055,wing.roof.z,.09)
        assert.ok(hit.length>0&&Math.abs(hit[0].point.y-redY)<.004,'red arm touches the same-height roof')
      }
    }
    assert.equal(down(exteriorBootcampCentre.x+17,redY+.06,exteriorBootcampCentre.z+55,1.35).length,0,'the east-facing courtyard stays visually open')
  }
  g.dispose();mesh.material.dispose();stone.dispose()
  core.uniforms.sunHeight.value.dispose();perimeter.uniforms.sunHeight.value.dispose()
})

test('perimeter roof slopes meet the shared surfaces in both visual ranges; only the far core is kept loaded',()=>{
  const {core,perimeter}=bootcampSites(),stone=new T.Texture(),borrowed={base:stone,detail:stone}
  const scene=new T.Scene(),ray=new T.Raycaster()
  const principal=new FieldHall(core,light,bootcampArtGeometry,false,borrowed)
  const fringe=new FieldHall(perimeter,light,bootcampArtGeometry,true,borrowed)
  const {x,z}=perimeter.bounds,eye=new T.Vector3(x,22,z)
  principal.update(scene,eye);fringe.update(scene,eye)
  assert.equal(scene.children.length,2)
  const mesh=scene.children[1] as T.Mesh
  for(const far of [false,true]){
    fringe.update(scene,eye.setY(far?330:22))
    for(const b of exteriorCampOutworks().filter(b=>b.pitch)){
      for(const u of [-.38,-.12,.17,.31])for(const v of [-.39,.05,.27]){
        const a=b.roof.x+u*b.roof.w,c=b.roof.z+v*b.roof.d
        const y=exteriorCampOutworkRoofHeight(b.roof,a,c)!
        assert.ok(Number.isFinite(y))
        ray.set(new T.Vector3(a,y+.02,c),new T.Vector3(0,-1,0));ray.far=.04
        assert.ok(ray.intersectObject(mesh).some(h=>Math.abs(h.point.y-y)<.004),b.id)
      }
    }
  }
  principal.update(scene,eye.setY(750));fringe.update(scene,eye)
  assert.equal(scene.children.length,1)
  principal.dispose();fringe.dispose();stone.dispose()
})

test('north courtyard is separate; the southeast notch and road shoulder retain green ground',()=>{
  const {core,perimeter}=bootcampSites(),src=exteriorBootcampLayout()
  const {sunHeight,sunOrigin,sunStep}=core.uniforms
  const {data,width}=sunHeight.value.image
  function tint(u:number,v:number){
    const i=Math.floor((src.centre.x+u-sunOrigin.value.x)/sunStep.value),j=Math.floor((src.centre.z+v-sunOrigin.value.z)/sunStep.value)
    assert.ok(i>=0&&j>=0&&i<width&&j<width)
    return data[2*(j*width+i)+1]
  }
  assert.ok(tint(0,60)>150&&tint(0,-117)>200,'north/main are real pad hues')
  assert.ok(tint(82,137)<25&&tint(-60,-91)<25,'green notch and approach not paved over')
  assert.ok(tint(-46,-145)<20&&tint(-18,-103)>193&&tint(-18,-88)<27,'angled independent north pad and gap')
  assert.ok(tint(-58,92)>=240&&tint(65,57)>230,'repair island and courtyard walking strip are distinct')
  core.uniforms.sunHeight.value.dispose();perimeter.uniforms.sunHeight.value.dispose()
})

test('Bootcamp ground R pixels use the same active roads as the explorer chart, not the retired ramp through the yard',()=>{
  const site=exteriorBootcampLayout(),{mask}=landCover('sanhok')
  const {width:n,data}=mask.image,scale=n/exteriorBlueprint.sanhok.extent
  assert.equal(exteriorActiveRoads('br'),exteriorRoads('br'))
  const col=(p:number)=>Math.floor(p*scale+n*.5)
  const range={l:col(site.centre.x-165),r:col(site.centre.x+160),a:col(site.centre.z-138),b:col(site.centre.z+213)}
  function widthAt(x:number,z:number,roads:ReturnType<typeof exteriorActiveRoads>){
    let value=0
    for(const r of roads)for(let j=1;j<r.points.length;j++){
      const a=r.points[j-1],b=r.points[j],dx=b.x-a.x,dz=b.z-a.z,L=dx*dx+dz*dz,pad=r.width*.5+10
      if(!L||x<Math.min(a.x,b.x)-pad||x>Math.max(a.x,b.x)+pad||z<Math.min(a.z,b.z)-pad||z>Math.max(a.z,b.z)+pad)continue
      const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/L))
      value=Math.max(value,Math.min(255,128+(r.width*.5-Math.hypot(x-a.x-t*dx,z-a.z-t*dz))*14))
    }
    return value
  }
  const old=exteriorRoads('sanhok'),active=exteriorActiveRoads('sanhok')
  let removed=0,added=0
  for(let j=range.a;j<=range.b;j++)for(let i=range.l;i<=range.r;i++){
    const x=(i+.5-n*.5)/scale,z=(j+.5-n*.5)/scale,value=data[2*(j*n+i)]
    const before=widthAt(x,z,old),after=widthAt(x,z,active)
    if(before>=143&&after<12){removed++;assert.ok(value<13)}
    if(after>=143&&before<12){added++;assert.ok(Math.abs(value-after)<=1)}
  }
  assert.ok(removed>=20&&added>=20,'non-trivial retired and current road pixels, '+removed+' / '+added)
  const warehouses=exteriorCampOutworks().filter(q=>q.district==='north-pad'||q.district==='east-halls')
  assert.equal(warehouses.length,5)
  for(const {roof,id} of warehouses){
    let peak=0
    for(let v=0;v<11;v++)for(let u=0;u<23;u++){
      const x=roof.x+roof.w*.9*(u/22-.5),z=roof.z+roof.d*.9*(v/10-.5)
      peak=Math.max(peak,data[2*(col(z)*n+col(x))])
    }
    assert.ok(peak<95,id+' must be free of painted carriageways: channel='+peak)
  }
  mask.dispose()
})

test('the training court clears canopies without relocating unrelated trees',()=>{
  const site=hallSite()
  const before=landCover('sanhok'),after=landCover('sanhok',site)
  const kept=before.forest.flat().filter(t=>{
    const margin=treeWidth('sanhok',t.h)*.5+1
    return !hallTreeOverlap(site.cleared,t.x,t.z,margin)
  })
  assert.deepEqual(after.forest.flat(),kept)
  before.mask.dispose();after.mask.dispose();site.uniforms.sunHeight.value.dispose()
})


test('roof shadows and canopy clearance stay local to the original structures',()=>{
  const site=hallSite()
  const {x,z,d,w}=site.bounds
  assert.ok(hallTreeOverlap(site.cleared,x,z,0))
  assert.ok(!hallTreeOverlap(site.cleared,x+w/2+800,z+d/2+800,8))
  // Each footprint has the same metric extents as its source collision boxes.
  for(const s of site.sections)for(const b of [...s.model.walls,...s.model.floors,...s.model.stairs]){
    assert.ok(Math.abs(b.x-s.bounds.x)+b.w/2<=s.bounds.w/2+1e-8)
    assert.ok(Math.abs(b.z-s.bounds.z)+b.d/2<=s.bounds.d/2+1e-8)
  }
  site.uniforms.sunHeight.value.dispose()
})
