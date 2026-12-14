import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js'
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js'
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js'
import type {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js'
import {Renderer,type View} from '../src/render.js'

// Skip WebGL initialisation, not the real composer, targets or Three pass code.
function fixture(hdr=true){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera()
  const foreground={setSize(){},dispose(){}}
  const webgl={extensions:{has:()=>hdr},getPixelRatio:()=>1}
  const rig=Object.assign(Object.create(Renderer.prototype),{camera,foreground,webgl}) as {
    compose(scene:T.Scene,v:Pick<View,'quality'|'post'|'aa'>,w:number,h:number):EffectComposer
    clearEffects():void
  }
  const build=(quality:View['quality'],post=true)=>rig.compose(scene,{quality,post,aa:true},96,64)
  return {build,foreground,close:()=>rig.clearEffects()}
}

test('only HDR high post uses the field grade and the foreground stays ahead of output transfer',()=>{
  for(const hdr of [true,false]){
    const {build,foreground,close}=fixture(hdr)
    for(const [quality,post] of [['low',true],['high',true],['medium',true],['high',false]] as const){
      const stack=build(quality,post)
      const premium=hdr&&quality==='high'&&post
      const output=stack.passes.find(m=>m instanceof OutputPass)!
      const shader=output.material.fragmentShader
      assert.equal(stack.passes.length,premium?6:4)
      assert.equal(stack.passes.at(-3),foreground)
      assert.equal(!!stack.readBuffer.depthTexture,premium)
      assert.equal(stack.passes.at(-2),output)
      assert.equal(stack.passes.some(m=>m instanceof GTAOPass),premium)
      assert.equal(stack.passes.some(m=>m instanceof UnrealBloomPass),premium)
      assert.equal(shader.includes('vec3 tint'),premium)
      if(premium){
        assert.ok(shader.includes('ACESFilmicToneMapping'))
        assert.ok(shader.indexOf('ACESFilmicToneMapping')<shader.indexOf('vec3 tint'))
        assert.ok(shader.indexOf('vec3 tint')<shader.indexOf('sRGBTransferOETF'))
      }
      assert.equal(build(quality,post),stack)
    }
    close()
  }
})

test('one resolve draw reuses the denoised AO and follows the read buffer through swaps and resizes',()=>{
  const {build,close}=fixture()
  const stack=build('high')
  const ao=stack.passes[1] as GTAOPass
  const draws:T.Material[]=[]
  const renderer={
    getClearColor(){},getClearAlpha(){return 1},setClearColor(){},setClearAlpha(){},clear(){},setRenderTarget(){},
    render(mesh:T.Mesh){draws.push(mesh.material as T.Material)}
  } as unknown as T.WebGLRenderer
  for(const width of [96,128]){
    stack.setSize(width,64)
    const {writeBuffer,readBuffer}=stack
    ao.render(renderer,writeBuffer,readBuffer,1/60,false)
    assert.equal(draws.length,3)
    assert.equal(draws[0],ao.gtaoMaterial)
    assert.equal(draws[1],ao.pdMaterial)
    assert.equal(draws[2],ao.copyMaterial)
    draws.length=0
    assert.equal(ao.depthTexture,readBuffer.depthTexture)
    assert.equal(ao.copyMaterial.uniforms.tDiffuse.value,readBuffer.texture)
    assert.equal(ao.copyMaterial.uniforms.tVisibility.value,ao.gtaoMap)
    assert.equal(ao.gtaoMap.image.width,width)
    assert.equal(ao.copyMaterial.blending,T.NoBlending)
    stack.swapBuffers()
  }
  close()
})
