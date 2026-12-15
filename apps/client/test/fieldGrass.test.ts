import assert from 'node:assert/strict'
import test from 'node:test'
import {InstancedMesh,MeshBasicMaterial,PlaneGeometry,Vector3} from 'three'
import {inletBridge,roadDistance,world,type Box,type MapId} from '@rift/game'
import {Foliage,plantField} from '../src/scene/foliage.js'
import {cutsNear} from '../src/scene/terrainCuts.js'

const flat=()=>10
function batch(cap:number){
  const mesh=new InstancedMesh(new PlaneGeometry(),new MeshBasicMaterial(),cap)
  mesh.count=0
  return mesh
}
function grow(x:number,z:number,high=false,surface:(x:number,z:number)=>number=flat,
  roofs:Box[]=[],cuts:ReturnType<typeof cutsNear>=[],mode:MapId='br'){
  const cover={mode,roofs,surface,field:batch(13000),shrubs:batch(1200),scree:batch(500)}
  plantField(cover,x,z,high,cuts)
  for(const m of [cover.field,cover.shrubs,cover.scree])assert.ok(m.count<m.instanceMatrix.count)
  return cover
}
function stems(m:InstancedMesh){
  const data=m.instanceMatrix.array
  return Array.from({length:m.count},(_,n)=>({x:data[n*16+12],z:data[n*16+14],h:data[n*16+5]}))
}

test('island vegetation has gaps and tall stands at identical positions on both presets',()=>{
  const low=grow(100,-96),high=grow(100,-96,true)
  assert.ok(low.scree.count<high.scree.count)
  for(const id of ['field','shrubs'] as const){
    assert.ok(low[id].count>0)
    assert.equal(low[id].count,high[id].count)
    assert.deepEqual(low[id].instanceMatrix.array,high[id].instanceMatrix.array)
    assert.deepEqual(low[id].instanceColor!.array,high[id].instanceColor!.array)
  }
  const blades=stems(low.field)
  assert.ok(blades.length>5000&&blades.length<10000)
  assert.ok(blades.every(t=>t.h<.801))
  assert.ok(blades.filter(t=>t.h<.39).length>200)
  assert.ok(blades.filter(t=>t.h>.66).length>200)
  const shifted=stems(grow(104,-96).field)
  const near=({x,z}:{x:number;z:number})=>Math.hypot(x-100,z+96)<12
  assert.deepEqual(blades.filter(near),shifted.filter(near))
})

test('vegetation does not stand in water, across roads, indoors or on fresh excavation rims',()=>{
  const roof={id:'house',kind:'roof',x:16,z:12,y:12,w:8,d:8,h:1}
  const cut={x:32,z:11,depth:.72,radius:3.2}
  const cover=grow(0,8,false,x=>x<0?0:12,[roof],cutsNear([cut],0,8,36))
  assert.ok(cover.field.count>0)
  for(const m of [cover.field,cover.shrubs,cover.scree]){
    for(const {x,z} of stems(m)){
      assert.ok(x>=0&&roadDistance('br',x,z)>=4)
      assert.ok(Math.abs(x-roof.x)>4.6||Math.abs(z-roof.z)>4.6)
      assert.ok(Math.hypot(x-cut.x,z-cut.z)>cut.radius+.6)
    }
  }
  const b=inletBridge,bank=grow(128,168)
  for(const {x,z} of stems(bank.field)){
    assert.ok(Math.abs(x-b.x)>b.length/2+11||Math.abs(z-b.z)>b.width/2+.6)
  }
})

test('grass and scree stay off both ends of every bridge even near patch boundaries',()=>{
  for(const mode of ['br','sanhok'] as const){
    const decks=world(mode).boxes.filter(b=>b.kind==='bridge')
    for(const b of decks)for(const sign of [-1,1]){
      const x=b.x+(b.w>b.d?sign*(b.w/2+22):0)
      const z=b.z+(b.d>b.w?sign*(b.d/2+22):0)
      const field=grow(x,z,true,flat,decks,[],mode)
      for(const m of [field.field,field.shrubs,field.scree])
        for(const p of stems(m))
          assert.ok(Math.abs(p.x-b.x)>b.w/2+.6||Math.abs(p.z-b.z)>b.d/2+.6)
    }
  }
})

test('the pre-existing low lawn remains in compact arenas and training',()=>{
  for(const map of ['tdm','foundry','training'] as const){
    const field=stems(grow(48,16,false,flat,[],[],map).field)
    assert.ok(field.length>0&&field.every(b=>b.h<.451))
  }
})


test('a stationary training player can orbit the camera without reuploading the grass patch',()=>{
  const cover=grow(0,20,false,flat,[],[],'training')
  const foliage=Object.assign(Object.create(Foliage.prototype),cover,{
    previous:'',time:{value:0},wet:{value:0},trees:[],trunks:batch(1),stems:batch(1),needles:batch(1)
  }) as Foliage
  const player={x:0,z:22}
  foliage.update(new Vector3(0,5,24.55),0,false,0,[],player)
  const version=cover.field.instanceMatrix.version
  assert.ok(version>0)
  for(let i=1;i<=36;i++){
    const a=i*Math.PI/18
    foliage.update(new Vector3(Math.sin(a)*2.55,5,22+Math.cos(a)*2.55),i/36,false,0,[],player)
  }
  assert.equal(cover.field.instanceMatrix.version,version)
  foliage.update(new Vector3(4,5,24.55),1.1,false,0,[],{x:4,z:22})
  assert.equal(cover.field.instanceMatrix.version,version+1)
})

test('ground anchors survive camera orbits on all maps; airborne stems and local cuts update independently',()=>{
  for(const mode of ['tdm','foundry','training','br','sanhok'] as const){
    const player={x:48,z:16}
    const cover=grow(48,16,false,flat,[],[],mode)
    const tree={x:51,z:16,y:0,w:1,d:1,h:12,kind:'pine',id:'tree'}
    const trunks=batch(1),stems=batch(1)
    const foliage=Object.assign(Object.create(Foliage.prototype),cover,{
      time:{value:0},wet:{value:0},trees:[tree],trunks,stems,needles:batch(1)
    }) as Foliage
    const eye=new Vector3(46,5,16)
    foliage.update(eye,0,false,0,[],player)
    const field=cover.field.instanceMatrix
    const first=field.version
    for(const x of [44,49,51,48])foliage.update(eye.setX(x),1,false,0,[],player)
    assert.equal(field.version,first)
    const trunkVersion=trunks.instanceMatrix.version
    const cut={x:48,z:16,radius:3.2,depth:.72}
    foliage.update(eye,2,false,0,[cut],player)
    foliage.update(eye,3,false,0,[{...cut}],player)
    assert.equal(field.version,first+1)
    assert.equal(trunks.instanceMatrix.version,trunkVersion)
    foliage.update(eye,4,false,0,[],player)
    assert.equal(field.version,first+2)
    foliage.update(eye.setY(150),5,false)
    const far=stems.instanceMatrix.version
    assert.ok(far>0)
    foliage.update(eye.setX(-45),6,true)
    assert.equal(stems.instanceMatrix.version,far)
    assert.equal(cover.field.count,0)
    foliage.update(eye.set(48,5,16),7,false,0,[],player)
    assert.equal(field.version,first+3)
    assert.equal(trunks.count,1)
  }
})
