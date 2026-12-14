import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Tailor,textile} from './scene/tailoring.js'

// Layer padded fabric, joints and harnesses around the scanned flight shell.
function jacket(){
  const suit=new T.Group()
  const nylon=0x485357,orange=0xec4d0b,lining=0x202628,ivory=0xadaba1,steel=0x606568,black=0x272926
  const blank=new T.MeshBasicMaterial()
  function add(parent:T.Object3D,g:T.BufferGeometry,m:number,x:number,y:number,z:number){
    const mesh=new T.Mesh(g,blank)
    mesh.userData.tint=m
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }
  function panel(parent:T.Object3D,m:number,x:number,y:number,z:number,w:number,h:number,d:number,r=.045){
    return add(parent,new RoundedBoxGeometry(w,h,d,3,r),m,x,y,z)
  }
  function cable(m:number,r:number,...points:number[][]){
    return add(suit,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),48,r,10),m,0,0,0)
  }
  function padded(parent:T.Object3D,m:number,x:number,y:number,z:number,w:number,h:number,d:number){
    const geo=new T.SphereGeometry(1,90,80)
    const a=geo.attributes.position
    for(let i=0;i<a.count;i++){
      const X=a.getX(i),Y=a.getY(i),Z=a.getZ(i)
      const f=1+.03*Math.sin(Y*26+X*6+Z*4)+.015*Math.sin(Y*53+X*12)
      a.setXYZ(i,X*f*w,Y*h,Z*f*d)
    }
    geo.computeVertexNormals()
    return add(parent,geo,m,x,y,z)
  }
  padded(suit,nylon,0,-2.68,0,1.84,2.01,1.16)
  panel(suit,lining,0,-2.27,-.95,3.12,3.56,1.35,.32)
  panel(suit,black,0,-2.7,.81,2.51,2.48,.53,.24)
  panel(suit,nylon,0,-2.8,1.04,2.29,2.34,.16,.08)
  for(let i=0;i<6;i++){
    const y=-2.36-.29*i
    panel(suit,lining,0,y,1.14,2.14,.22,.055)
    for(let j=-3;j<=3;j++)panel(suit,nylon,j*.29,y,1.17,.019,.2,.032)
  }
  for(const s of [-1,1]){
    const arm=new T.Group()
    arm.position.set(s*1.67,-2.42,0)
    arm.rotation.z=s*.24
    suit.add(arm)
    padded(arm,nylon,0,-.4,0,.78,1.62,.94)
    padded(arm,ivory,0,.05,0,.79,.83,.885)
    const pad=panel(arm,orange,0,.53,0,1.66,.91,1.91,.34)
    pad.rotation.z=s*.08
    panel(arm,black,0,.6,0,1.68,.32,1.92,.16)
    panel(arm,lining,s*.774,-.26,0,.17,1,1.37,.08)
    panel(arm,nylon,s*.87,-.26,0,.04,.87,1.25)
    for(let i=0;i<3;i++)panel(arm,ivory,s*.9,-.26,.29-i*.27,.019,.51,.16).rotation.x=-.48
    panel(arm,lining,0,-.98,0,1.6,.4,1.89,.2)
    const strap=new T.Group()
    suit.add(strap)
    strap.position.set(s*1.03,-2,1)
    strap.rotation.z=-s*.19
    strap.rotation.x=-.36
    panel(strap,lining,0,0,0,.59,2.43,.28,.1)
    panel(strap,nylon,0,0,.138,.48,2.35,.09)
    for(const edge of [-1,1]){
      panel(strap,lining,.2*edge,0,.19,.03,2.35,.04)
      for(let i=0;i<22;i++)add(strap,new T.BoxGeometry(.009,.02,.007),ivory,.154*edge,.48+i*.03,.191)
    }
    for(let i=0;i<3;i++)panel(strap,black,0,-.49-i*.27,.2,.54,.21,.1)
    panel(strap,steel,0,.15,.2,.62,.65,.13)
    panel(strap,lining,0,.15,.26,.49,.49,.12)
    panel(strap,black,0,.15,.33,.58,.22,.04)
    panel(strap,orange,0,-.14,.3,.41,.09,.03)
    for(let i=-2;i<=2;i++) cable(i===0?lining:nylon,.065,[s*1.23+.1*i,-1.28,.73],[s*1.26+.1*i,-.76,.57],[s*1.29+.1*i,-.56,-.48],[s*1.04+.1*i,-.76,-1.06])
    panel(suit,steel,s*1.29,-.68,-1, .54,.65,1.1,.1)
    panel(suit,black,s*1.575,-.68,-1,.04,.47,.88)
    for(let i=0;i<6;i++)panel(suit,nylon,s*1.602,-.68,-1.3+.12*i,.028,.35,.055).rotation.x=.22
  }
  const trim=add(suit,new T.TorusGeometry(.96,.073,16,90),lining,0,-.72,0)
  trim.rotation.x=1.64
  trim.scale.y=.9
  cable(black,.052,[.82,0,.22],[1.14,-.31,.84],[1.54,-1,.95],[1.13,-1.71,1.29],[.49,-1.88,1.21])
  panel(suit,steel,0,-1.98,1.17,1.11,.48,.15)
  panel(suit,black,0,-1.98,1.25,1.01,.38,.05)
  for(let i=0;i<3;i++)panel(suit,orange,-.34+i*.11,-1.98,1.29,.07,.22,.02).rotation.z=-.32
  for(let i=0;i<6;i++)panel(suit,steel,.035+i*.065,-1.98,1.29,.025,.22,.02)
  // The match material and its occlusion bake use metres. Convert the larger
  // portrait rig at assembly time and restore the viewer's scale on the mesh.
  const tailor=new Tailor()
  tailor.panel(0x273033,[
    [-.084,.212,.184],[-.096,.24,.216],[-.108,.242,.216],[-.117,.266,.226],
    [-.129,.252,.218],[-.142,.288,.256],[-.152,.274,.232],[-.162,.28,.25],
    [-.178,.302,.278],[-.19,.328,.268],[-.219,.32,.256]
  ],{n:90,spacing:.0035,fold:.039,seed:5})
  suit.scale.setScalar(1/8)
  suit.updateMatrixWorld()
  suit.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const color=o.userData.tint
    const g=o.geometry as T.BufferGeometry
    g.applyMatrix4(o.matrixWorld)
    const uv=g.attributes.uv
    if(g instanceof T.SphereGeometry||g instanceof T.TorusGeometry)
      for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3,uv.getY(i)*2)
    const fiber=(color===black||color===steel) ? .09 : color===orange ? .37 : .92
    tailor.panelPart(g,color,fiber)
  })
  const mesh=tailor.mesh(textile())
  mesh.scale.setScalar(8)
  return mesh
}

export function startPilot(canvas:HTMLCanvasElement){
  // Keep the lobby and graphics settings accessible when WebGL is disabled.
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true})
  if(!context)return
  const renderer=new T.WebGLRenderer({canvas,context})
  renderer.toneMapping=T.ACESFilmicToneMapping
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(25,1,.1,80)
  const model=new T.Group()
  scene.add(model)
  model.add(jacket())
  model.rotation.y=-.65
  const key=(color:number,energy:number,x:number,y:number,z:number)=>{
    const lamp=new T.DirectionalLight(color,energy)
    lamp.position.set(x,y,z)
    scene.add(lamp)
    return lamp
  }
  const sun=key(0xffecd4,3.6,-6,4,3)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{near:2,far:17,left:-3,right:3,top:2.5,bottom:-4})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias=.018
  sun.shadow.bias=-.0002
  sun.shadow.radius=3
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  key(0xff9e4d,8,-3,3,-4)
  key(0xbde6ff,4,4,2,-5)
  scene.add(new T.HemisphereLight(0xd2eeff,0x332f27,1.25))
  let dirty=true
  new T.TextureLoader().load('/lobby/peak.jpg',tex=>{
    tex.mapping=T.EquirectangularReflectionMapping
    tex.colorSpace=T.SRGBColorSpace
    dirty=true
    scene.environment=tex
    scene.environmentIntensity=1.4
  })
  const head=new T.Group()
  head.scale.setScalar(1.35)
  head.position.set(0,.23,.16)
  model.add(head)
  new GLTFLoader().load('/lobby/pilot.glb',g=>{
    g.scene.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=true})
    dirty=true
    head.add(g.scene)
    canvas.classList.add('loaded')
  })
  const dustGeo=new T.BufferGeometry()
  dustGeo.setAttribute('position',new T.Float32BufferAttribute(Array.from({length:780},()=>Math.random()*14-7),3))
  const dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xffc56e,size:.016,transparent:true,opacity:.64,blending:T.AdditiveBlending}))
  scene.add(dust)
  function resize(){
    dirty=true
    const w=innerWidth,h=innerHeight, mobile=w<700
    camera.aspect=w/h
    camera.position.set(0,mobile?-.79:-.47,mobile?14.6:11.95)
    camera.setViewOffset(w,h,-w*(mobile?.07:.235),0,w,h)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(1.5,devicePixelRatio))
    renderer.setSize(w,h,false)
  }
  resize()
  window.addEventListener('resize',resize)
  canvas.addEventListener('webglcontextrestored',()=>dirty=true)
  document.addEventListener('visibilitychange',()=>dirty=true)
  let gaze=0,last=0
  const overlay=document.getElementById('overlay')!
  window.addEventListener('pointermove',e=>gaze=e.clientX/innerWidth-.5)
  renderer.setAnimationLoop(ms=>{
    if(canvas.parentElement!.hidden||ms-last<32||!overlay.hidden&&ms-last<600)return
    const still=document.documentElement.classList.contains('reduceMotion')
    if(still&&!dirty)return
    dirty=!still
    last=ms
    const t=still?0:ms*.001
    model.position.y=.025*Math.sin(t*1.7)
    if(still)head.rotation.y=-.13
    else head.rotation.y+=(-.13+.09*Math.sin(t*.73)+gaze*.28-head.rotation.y)*.06
    head.rotation.x=.072+.03*Math.sin(t*1.5+.2)
    dust.rotation.z=t*.038
    dust.position.y=Math.sin(t*.21)
    renderer.render(scene,camera)
  })
}
