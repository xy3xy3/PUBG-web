import { createServer } from 'node:http'
import { once } from 'node:events'
import { createReadStream, existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { chromium } from 'playwright'

// Optional art pipeline. The unmodified 1k Poly Haven glTF, bin and diffuse
// files live outside the repository. Only the finished views ship to players.
const [dir,species]=process.argv.slice(2)
if(!dir||!['pine','fir'].includes(species))throw Error('Expected a source folder followed by pine or fir')
const id=species+'_tree_01'
const gltf=JSON.parse(await readFile(join(dir,id+'_1k.gltf'),'utf8'))
const bin=join(dir,id+'.bin')
const allowed=new Map()
for(const image of gltf.images){
  const name=basename(image.uri)
  if(name.endsWith('_diff_1k.jpg'))allowed.set('/'+name,join(dir,name))
}
for(const file of ['three.module.js','three.core.js'])allowed.set('/'+file,join('apps/client/node_modules/three/build',file))

// Deliver only the active mesh and only the channels used by the render.
const server=createServer((req,res)=>{
  const key=req.url
  if(key==='/'){
    res.writeHead(200,{'Content-Type':'text/html'})
    res.end('<!doctype html><title>Riftfall tree bake</title><link rel="icon" href="data:,">')
  }else if(allowed.has(key)){
    res.writeHead(200,{'Content-Type':key.endsWith('.js')?'text/javascript':'image/jpeg'})
    createReadStream(allowed.get(key)).pipe(res)
  }else if(/^[/]data[/][0-9]+$/.test(key)&&gltf.accessors[+key.slice(6)]){
    const a=gltf.accessors[+key.slice(6)]
    const view=gltf.bufferViews[a.bufferView]
    const start=(view.byteOffset||0)+(a.byteOffset||0)
    const size=({SCALAR:1,VEC2:2,VEC3:3})[a.type]*a.count*(a.componentType===5123?2:4)
    res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':size})
    createReadStream(bin,{start,end:start+size-1}).pipe(res)
  }else res.writeHead(404).end()
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const chrome='/usr/bin/google-chrome'
const browser=await chromium.launch({executablePath:process.env.CHROME??(existsSync(chrome)?chrome:undefined),args:['--enable-unsafe-swiftshader','--no-sandbox']})
try{
  const page=await browser.newPage()
  page.on('console',m=>{if(m.type()!=='warning')console.log(m.text())})
  await page.goto('http://127.0.0.1:'+server.address().port)
  const image=await page.evaluate(async gltf=>{
    const T=await import('/three.module.js')
    const atlas=document.createElement('canvas')
    const side=512
    atlas.width=side*3
    atlas.height=side*5
    const ctx=atlas.getContext('2d')
    const r=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    const get=async i=>{
      const a=gltf.accessors[i]
      const response=await fetch('/data/'+i)
      const ArrayType=({5126:Float32Array,5125:Uint32Array,5123:Uint16Array})[a.componentType]
      return new T.BufferAttribute(new ArrayType(await response.arrayBuffer()),({SCALAR:1,VEC2:2,VEC3:3})[a.type])
    }
    for(const [idx,m] of gltf.meshes.entries()){
      const scene=new T.Scene()
      const sky=new T.HemisphereLight(0xfffbee,0x70655b,2.75)
      const sun=new T.DirectionalLight(0xfff8e8,1.8)
      sun.position.set(-.5,1,.53)
      scene.add(sun,sky)
      const leaves=m.primitives.find(p=>p.material===2)
      const bounds=gltf.accessors[leaves.attributes.POSITION]
      const h=bounds.max[1]*1.012
      const width=Math.max(...[0,2].map(axis=>Math.max(-bounds.min[axis],bounds.max[axis])))*2.06
      console.log(m.name,Math.round(h*100)/100,Math.round(width*100)/100)
      for(const p of m.primitives){
        // Runtime trunks are volumetric and collidable at every distance.
        if(![0,2,3].includes(p.material))continue
        const geometry=new T.BufferGeometry()
        geometry.setAttribute('position',await get(p.attributes.POSITION))
        geometry.setAttribute('normal',await get(p.attributes.NORMAL))
        geometry.setAttribute('uv',await get(p.attributes.TEXCOORD_0))
        geometry.setIndex(await get(p.indices))
        const slot=gltf.materials[p.material].pbrMetallicRoughness.baseColorTexture.index
        const file=gltf.images[gltf.textures[slot].source].uri.split('/').at(-1)
        const map=await new T.TextureLoader().loadAsync('/'+file)
        map.colorSpace=T.SRGBColorSpace
        map.flipY=false
        map.wrapS=map.wrapT=T.RepeatWrapping
        const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide})
        mat.onBeforeCompile=shader=>{
          shader.vertexShader='varying float exposure;\n'+shader.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n exposure=.48+.36*position.y/'+h.toFixed(3)+'+.48*min(1.,length(position.xz)*.68);')
          shader.fragmentShader='varying float exposure;\n'+shader.fragmentShader.replace('#include <color_fragment>',
            '#include <color_fragment>\n diffuseColor.rgb*=exposure;')
        }
        scene.add(new T.Mesh(geometry,mat))
      }
      for(let orientation=0;orientation<3;orientation++){
        const top=orientation===2
        const camera=new T.OrthographicCamera(-width/2,width/2,top?width/2:h/2,top?-width/2:-h/2,.1,100)
        const y=h/2
        if(top){
          camera.up.set(0,0,-1)
          camera.position.set(0,40,0)
        }else camera.position.set(orientation?40:0,y,orientation?0:40)
        camera.lookAt(0,y,0)
        const height=top?side:side*2
        r.setSize(2*side,2*height,false)
        r.render(scene,camera)
        ctx.drawImage(r.domElement,side*idx,side*2*orientation,side,height)
        if(r.getContext().isContextLost())throw Error('WebGL context lost')
      }
      for(const o of scene.children)if(o.isMesh){
        o.geometry.dispose()
        o.material.map.dispose()
        o.material.dispose()
      }
      r.renderLists.dispose()
    }
    r.dispose()
    return atlas.toDataURL('image/webp',.94)
  },gltf)
  if(!image.startsWith('data:image/webp;'))throw Error('Expected WebP encoding')
  const output=Buffer.from(image.split(',')[1],'base64')
  if(output.length<20000)throw Error('Unexpectedly small atlas')
  await writeFile('apps/client/public/art/'+species+'-crowns.webp',output)
  console.log(species,output.length,'bytes')
}finally{
  await browser.close()
  server.close()
}
