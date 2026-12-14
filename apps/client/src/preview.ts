import * as T from 'three'
import {Models} from './scene/pilot.js'
import type {Weapon} from '@rift/game'

export function displayModel(canvas:HTMLCanvasElement,w:Weapon){
  const models=new Models()
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,20)
  let mesh=models.tool(w)
  mesh.geometry.center()
  const spin=new T.Group()
  spin.add(mesh)
  scene.add(spin,new T.HemisphereLight(0xdaf1ff,0xffd89c,3.6))
  const key=new T.DirectionalLight(0xfff5e1,4.2)
  key.position.set(2,3,2)
  scene.add(key)
  camera.position.z=4
  let yaw=-1.34,tilt=.1,dirty=true
  canvas.addEventListener('webglcontextrestored',()=>dirty=true)
  canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return
    dirty=true
    yaw+=e.movementX*.015
    tilt+=e.movementY*.012
  }
  const resize=()=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    // Fit against the local model, independent of the current turntable angle.
    mesh.geometry.computeBoundingBox()
    const {x,y,z}=mesh.geometry.boundingBox!.getSize(new T.Vector3())
    const aspect=w/h
    const factor=.61*Math.max(x,y,z/aspect)
    camera.left=-(camera.right=aspect*factor)
    camera.bottom=-(camera.top=factor)
    camera.updateProjectionMatrix()
    dirty=true
    renderer.setSize(w*1.5,h*1.5,false)
  }
  const watch=new ResizeObserver(resize)
  watch.observe(canvas)
  renderer.setAnimationLoop(t=>{
    if(!canvas.isConnected){
      watch.disconnect()
      renderer.setAnimationLoop(null)
      models.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
      return
    }
    const still=document.documentElement.classList.contains('reduceMotion')
    if(still&&!dirty)return
    dirty=!still
    spin.rotation.set(tilt,still?yaw:yaw+Math.sin(t*.001)*.16,.06)
    renderer.render(scene,camera)
  })
  return (w:Weapon)=>{
    spin.remove(mesh)
    mesh=models.tool(w)
    mesh.geometry.center()
    spin.add(mesh)
    resize()
  }
}
