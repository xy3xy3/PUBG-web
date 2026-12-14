import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {Landscape,terrainLod,shadeFootprint} from '../src/scene/landscape.js'
import type {Config} from '@rift/game'

test('only a real mirror refresh requests reflected actors; throttling keeps the previous texture',()=>{
  const show={value:false},camera=new T.PerspectiveCamera(65,1,.1,500)
  const coast=new T.Box3(new T.Vector3(-5,-.2,-25),new T.Vector3(5,.2,-5))
  const surface=Object.assign(Object.create(Landscape.prototype),{
    sea:{material:{uniforms:{reflectScene:show}}},frustum:new T.Frustum(),clip:new T.Matrix4(),
    shores:[coast],reflectedAt:-Infinity
  }) as Landscape
  const webgl={extensions:{has:()=>true}} as unknown as T.WebGLRenderer
  const check=(time:number,high=true)=>{
    camera.updateMatrixWorld()
    return surface.willReflect(webgl,camera,high,time)
  }
  camera.position.set(0,2,0)
  assert.equal(check(2),true)
  Object.assign(surface,{reflectedAt:2})
  assert.equal(check(2.01),false)
  assert.equal(show.value,true)
  assert.equal(check(2.04),true)
  camera.position.x=300
  assert.equal(check(3),false)
  assert.equal(show.value,false)
  camera.position.x=0
  assert.equal(check(0),true)
  assert.equal(check(3,false),false)
  assert.equal(show.value,false)
  for(const y of [.075,96]){camera.position.y=y;assert.equal(check(4),false)}
  camera.position.y=2
  webgl.extensions.has=()=>false
  assert.equal(check(5),false)
  assert.equal(show.value,false)
})

test('terrain threshold follows accumulated motion, altitude, quality and live edits across seams',()=>{
  const config:Config={mode:'br',seed:1,bots:false,teamSize:1,difficulty:'normal'}
  const parts=[-6,6].map(cx=>{
    const base=new T.PlaneGeometry(12,12,6,6).rotateX(-Math.PI/2).translate(cx,0,0)
    base.setAttribute('fields',new T.Float32BufferAttribute(new Float32Array(49*3),3))
    return {cx,cz:0,base,mesh:new T.Mesh(base),near:base.index,far:null,key:''}
  })
  const update=terrainLod(parts,12)
  const eye=new T.Vector3(0,4,0)
  update(eye,10,{config})
  for(let i=1;i<=4;i++)update(eye.setX(i),10,{config})
  assert.equal(parts[0].base.index,null)
  assert.ok(parts[1].base.index)
  update(eye,20,{config})
  assert.ok(parts[0].base.index)
  const terrainCuts=[{x:0,z:0,radius:3.2,depth:.72}]
  update(eye,20,{config,terrainCuts})
  const edited=parts.map(p=>p.mesh.geometry)
  for(const p of parts)assert.notEqual(p.base,p.mesh.geometry)
  update(eye.setX(5),20,{config,terrainCuts})
  parts.forEach((p,i)=>assert.equal(p.mesh.geometry,edited[i]))
  update(eye.setY(95),20,{config,terrainCuts})
  for(const p of parts){assert.equal(p.base,p.mesh.geometry);assert.equal(p.base.index,null)}
  update(eye.setY(94),20,{config,terrainCuts})
  for(const p of parts)assert.notEqual(p.base,p.mesh.geometry)
  update(eye,20,{config})
  for(const p of parts)assert.equal(p.base,p.mesh.geometry)
})

test('a steady view of water refreshes the mirror uniformly at every frame limit',()=>{
  const camera=new T.PerspectiveCamera(65,1,.1,500)
  camera.position.y=.44
  camera.updateMatrixWorld()
  const webgl={extensions:{has:()=>true}} as unknown as T.WebGLRenderer
  for(const hz of [30,60,90]){
    const show={value:false}
    const surface=Object.assign(Object.create(Landscape.prototype),{
      sea:{material:{uniforms:{reflectScene:show}}},frustum:new T.Frustum(),clip:new T.Matrix4(),
      shores:[new T.Box3(new T.Vector3(-5,-.2,-25),new T.Vector3(5,.2,-5))],reflectedAt:-Infinity
    })
    for(let i=0;i<=hz*5;i++){
      const time=141+i/hz
      const refresh=surface.willReflect(webgl,camera,true,time)
      assert.equal(refresh,i%(hz/30)===0,`${hz} fps, frame ${i}`)
      assert.equal(show.value,true)
      if(refresh)surface.reflectedAt=time
    }
  }
})

test('baked shelter follows the footprint and cannot overwrite a shore, road or stronger tree shadow',()=>{
  const n=24,mask=new Uint8Array(n*n*4).fill(3)
  const index=(x:number,z:number)=>4*(z*n+x)+1
  mask[index(12,12)]=241
  const house={x:.5,z:.5,w:8,d:4}
  shadeFootprint(mask,n,1,house)
  assert.equal(mask[index(12,12)],241)
  assert.equal(mask[index(16,14)],232)
  assert.ok(mask[index(17,14)]>mask[index(18,14)])
  assert.ok(mask[index(18,14)]>mask[index(19,14)])
  assert.equal(mask[index(19,14)],3)
  const copy=mask.slice()
  shadeFootprint(mask,n,1,house)
  assert.deepEqual(mask,copy)
  shadeFootprint(mask,n,1,{...house,x:-11.5,z:-11.5})
  assert.equal(mask[index(0,0)],232)
  assert.equal(mask[index(23,0)],3)
  for(let i=0;i<mask.length;i++)if(i%4!==1)assert.equal(mask[i],3)
})
