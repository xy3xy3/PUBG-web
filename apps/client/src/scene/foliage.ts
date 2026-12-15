import {rainCrown,leafSpray,inBootcampYard} from './monsoon.js'
import {onMovementTrail} from './movementPaint.js'
import {mownPracticeAreas} from './trainingPaint.js'
import * as T from 'three'
import {isBrMap,ground,inletBridge,roadDistance,world,monsoonWildSurface,type MapId,type Box,type State} from '@rift/game'
import {random,painted,texture,Tau} from './geometry.js'
import {cutsNear,cutVersion} from './terrainCuts.js'

// Extra near-field fronds fill the volume between the baked profiles.
function needles(){
  const rnd=random(177)
  return painted(384,256,ctx=>{
    ctx.lineCap='round'
    const twig=(x:number,y:number,angle:number,len:number,depth:number)=>{
      const dx=Math.cos(angle)*len,dz=Math.sin(angle)*len
      ctx.lineWidth=[1.55,2.4,4,7][depth]
      ctx.strokeStyle=depth>=2?'#584936':`hsl(${77+rnd()*39},${20+rnd()*21}%,${(depth?20:29)+rnd()*21}%)`
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.lineTo(x+dx,y+dz)
      ctx.stroke()
      if(depth===0)return
      const count=depth===3?21:depth===2?10:7
      for(let i=0;i<count;i++){
        const t=(i+rnd())/count
        const angle2=angle+(i%2?1:-1)*(.4+.69*rnd())
        twig(x+dx*t,y+dz*t,angle2,len*(.37+.2*rnd())*(1-t*.63),depth-1)
      }
    }
    twig(192,250,-Math.PI/2,223,3)
  })
}
// Two crossed profiles and a top canopy share a three-view atlas. Keeping
// the stem separate lets the forest keep its depth at eye level and in flight.
function canopy(column:number){
  const points:number[]=[],uv:number[]=[],indices:number[]=[],above:number[]=[],normals:number[]=[]
  function add(x:number,y:number,z:number,u:number,v:number,row:number){
    points.push(x,y,z)
    uv.push((column+.01+u*.98)/3,row===2?.002+v*.196:.606-row*.4+v*.388)
    above.push(row===2?1:0)
    const n=new T.Vector3(x,.28+y*.3,z).normalize()
    normals.push(n.x,n.y,n.z)
  }
  for(const row of [0,1]){
    const start=above.length
    for(let i=0;i<=4;i++){
      const x=i*.25-.5
      for(let j=0;j<=3;j++){
        const y=j/3
        const offset=.093*Math.sin(i*2.1+row*1.3+j*1.7)
        add(row?offset:x,y,row?-x:offset,i*.25,y,row)
        if(i>0&&j>0){
          const k=start+i*4+j
          indices.push(k-5,k-1,k,k,k-4,k-5)
        }
      }
    }
  }
  const start=above.length
  for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){
    const x=i/4-.5,z=j/4-.5
    add(x,.92-Math.hypot(x,z)*.66+.044*Math.sin(i*5.17+j*2.25+column),z,x+.5,.5-z,2)
    if(i>0&&j>0){
      const k=start+i*5+j
      indices.push(k-6,k-5,k,k,k-1,k-6)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
  g.setAttribute('overhead',new T.Float32BufferAttribute(above,1))
  g.setIndex(indices)
  return g
}

function canopyMaterial(map:T.Texture,wind:T.IUniform<number>,rain:T.IUniform<number>){
  const material=foliageMaterial(map,wind,rain,false)
  const sway=material.onBeforeCompile
  material.alphaTest=.21
  material.customProgramCacheKey=()=> 'layered-canopy'
  material.onBeforeCompile=(shader,renderer)=>{
    sway.call(material,shader,renderer)
    shader.vertexShader='attribute float overhead;varying float layer;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
      vec3 center=base+.67*instanceMatrix[1].xyz;
      float elevation=normalize(cameraPosition-center).y;
      layer=mix(1.-smoothstep(.7,.96,elevation),smoothstep(.2,.69,elevation),overhead);
      #include <project_vertex>
    `)
    shader.fragmentShader='varying float layer;\n'+shader.fragmentShader.replace(
      '#include <alphatest_fragment>',`
      diffuseColor.a*=layer;
      #include <alphatest_fragment>
    `).replace('#include <normal_fragment_begin>',`
      #include <normal_fragment_begin>
      normal*=faceDirection;
    `)
  }
  return material
}
function crown(){
  const rng=random(499)
  const points:number[]=[],uv:number[]=[],index:number[]=[],colors:number[]=[]
  for(let i=0;i<83;i++){
    const t=i/83,angle=i*2.399+.25*rng()
    const height=.325+t*.625, size=(.229-.195*t)*(.67+rng()*.43)
    const tip=height+(.67*t-.52+rng()*.3)*size
    const roll=(rng()-.5)*1.5
    const tint=.84+.45*t
    for(const [u,v] of [[0,0],[0,1],[1,0],[1,1]]){
      const width=(u-.5)*size*.8
      points.push(Math.sin(angle)*size*v+width*Math.cos(angle),(v?tip:height)+width*roll,Math.cos(angle)*size*v-width*Math.sin(angle))
      uv.push(u,v)
      const light=tint*(v?1.15:.57)
      colors.push(light,light,light)
    }
    const k=i*4
    index.push(k,k+1,k+2,k+2,k+1,k+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function trunkGeometry(){
  const g=new T.CylinderGeometry(1,1,1,18,8,true)
  const {position,uv}=g.attributes
  const colors=new T.BufferAttribute(new Float32Array(position.count*3),3)
  const heights=[1,.82,.64,.47,.31,.18,.102,.047,0]
  for(let i=0;i<position.count;i++){
    const h=heights[Math.floor(i/19)]
    const x=position.getX(i),z=position.getZ(i)
    const azimuth=Math.atan2(z,x)
    const root=Math.pow(Math.max(0,1-h*8),2)
    const ridge=Math.sin(azimuth*7+1.4*h)*.044+Math.cos(azimuth*5-h)*.065
    const width=(.5-.445*h)*(1+ridge)+root*(.21+.19*Math.cos(azimuth*6))
    position.setXYZ(i,x*width+.084*Math.sin(h*6)*h,h,z*width+.066*h)
    uv.setY(i,h)
    const ao=(.91+ridge*1.15)*(.68+.32*Math.min(1,h*13))
    colors.setXYZ(i,ao,ao,ao*.96)
  }
  g.setAttribute('color',colors)
  g.computeVertexNormals()
  return g
}

function clumps(meadow:boolean){
  const rng=random(915)
  return painted(256,128,c=>{
    // Mix splayed and upright blades in one mask. A dark root and a narrow
    // chalky edge keep each card grounded instead of a flat yellow tuft.
    for(let i=0;i<92;i++){
      const x=26+rng()*203,top=5+rng()*85+.0023*(128-x)**2
      const dx=(rng()-.46)*56+(x-128)*.23
      const bend=(rng()-.5)*24,half=.82+1.12*rng()
      const dry=rng()<.22
      const gradient=c.createLinearGradient(0,128,0,top)
      gradient.addColorStop(0,meadow?'#51482c':'#373522')
      gradient.addColorStop(.52,dry?'#827146':rng()>.5?'#666b3c':'#52623d')
      gradient.addColorStop(1,dry?'#c0a675':rng()>.5?'#95a16a':'#a8a665')
      c.fillStyle=gradient
      c.beginPath()
      c.moveTo(x-half,128)
      c.quadraticCurveTo(x-half+bend,top+12,x+dx,top)
      c.quadraticCurveTo(x+half+bend,top+18,x+half,128)
      c.fill()
      if(dry&&top<30){
        c.strokeStyle='#b29968'
        c.lineWidth=1.65
        c.beginPath();c.moveTo(x+dx,top)
        c.lineTo(x+dx*1.14,Math.max(0,top-8))
        c.stroke()
      }
    }
  })
}

function bracken(){
  const rng=random(1899)
  return painted(256,256,c=>{
    for(let n=0;n<12;n++){
      const angle=(n-5.5)*.19
      const length=(.52+.46*rng())*240
      c.save()
      c.translate(128,256)
      c.scale(.71,1)
      c.rotate(angle)
      c.fillStyle='#707740'
      c.fillRect(-1,-length,2,length)
      for(let k=0;k<18;k++){
        const t=(k+1)/19
        for(const side of [-1,1]){
          c.fillStyle=`hsl(${72+rng()*25},31%,${15+20*t+rng()*7}%)`
          const x=side*(25+8*rng())*Math.sin(t*Math.PI)**.6
          c.beginPath()
          c.ellipse(x*.5,-length*t,Math.abs(x)*.63,3.1,-side*.58,0,Tau)
          c.fill()
        }
      }
      c.restore()
    }
  })
}

function foliageMaterial(map:T.Texture,wind:T.IUniform<number>,rain:T.IUniform<number>,blade:boolean|'meadow',vertexColors=false){
  const mat=new T.MeshLambertMaterial({map,side:T.DoubleSide,alphaTest:blade?.36:.32,vertexColors})
  mat.customProgramCacheKey=()=>blade==='meadow'?'meadow':blade?'grass':'conifer'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.swayTime=wind
    shader.uniforms.gust=rain
    shader.vertexShader='uniform float swayTime, gust;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec3 base=instanceMatrix[3].xyz;
      float swell=sin(.36*base.x+.13*base.z+1.16*swayTime)+.42*sin(.96*base.z+2.6*swayTime);
      float flex=(swell*(.78+gust*.85)+gust*.33)*${blade?'.091*uv.y*uv.y':'.014*position.y*position.y'};
      transformed.x+=flex*normalize(instanceMatrix[0].xyz).x;
      transformed.z+=flex*normalize(instanceMatrix[2].xyz).x;
      ${blade?`float shrink=smoothstep(20.,33.,distance(cameraPosition,base));
        transformed.y*=1.-shrink;`:''}
    `)
    // A grass card represents a cluster of blades facing every direction.
    // Its back must not turn into a dark rectangular strip when viewed
    // against the sun. Bend the lighting normal only, never the silhouette.
    if(blade==='meadow'){
      shader.vertexShader=shader.vertexShader.replace('#include <defaultnormal_vertex>',`
        #include <defaultnormal_vertex>
        transformedNormal=mix(normalize(transformedNormal),mat3(viewMatrix)[1],.68);`)
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`
        #include <normal_fragment_begin>
        normal*=faceDirection;`)
    }
  }
  return mat
}

const dummy=new T.Object3D(),tint=new T.Color()
function set(mesh:T.InstancedMesh,x:number,y:number,z:number,w:number,h:number,d:number,yaw:number,slope=0){
  dummy.position.set(x,y,z)
  dummy.rotation.set(0,yaw,0)
  dummy.scale.set(w,h,d)
  dummy.updateMatrix()
  dummy.matrix.elements[1]=slope
  mesh.setMatrixAt(mesh.count++,dummy.matrix)
}
function batch(scene:T.Scene,geo:T.BufferGeometry,mat:T.Material,n:number){
  const mesh=new T.InstancedMesh(geo,mat,n)
  mesh.count=0
  mesh.receiveShadow=true
  mesh.frustumCulled=false
  scene.add(mesh)
  return mesh
}

// Sample the actual terrain triangles: on a slope the analytical height
// between grid points can differ from the visible surface by a whole tuft.
function terrainSampler(scene:T.Scene,mode:MapId) {
  const tiles=scene.children.filter((o):o is T.Mesh<T.PlaneGeometry>=>
    o instanceof T.Mesh && o.geometry instanceof T.PlaneGeometry && !!o.geometry.attributes.fields)
  const count=Math.sqrt(tiles.length)
  const fallback=(x:number,z:number)=>ground(mode,x,z)
  if(!tiles.length || !Number.isInteger(count))return fallback
  const {width,widthSegments:n}=tiles[0].geometry.parameters
  const surfaces:T.BufferAttribute[]=[]
  for(const tile of tiles){
    const p=tile.geometry.getAttribute('position') as T.BufferAttribute
    const i=Math.round(p.getX(0)/width+count/2),j=Math.round(p.getZ(0)/width+count/2)
    surfaces[i*count+j]=p
  }
  return (x:number,z:number)=>{
    const a=x/width+count/2,b=z/width+count/2
    if(a<0||a>=count||b<0||b>=count)return fallback(x,z)
    const i=Math.floor(a),j=Math.floor(b),p=surfaces[i*count+j]
    if(!p)return fallback(x,z)
    const u=(a-i)*n,v=(b-j)*n
    const col=Math.floor(u),row=Math.floor(v)
    const k=row*(n+1)+col,du=u-col,dv=v-row
    return du+dv<=1
      ? p.getY(k)*(1-du-dv)+p.getY(k+1)*du+p.getY(k+n+1)*dv
      : p.getY(k+n+2)*(du+dv-1)+p.getY(k+1)*(1-dv)+p.getY(k+n+1)*(1-du)
  }
}

export class Foliage{
  private time={value:0}
  private wet={value:0}
  private trees:Box[]
  private trunks:T.InstancedMesh
  private stems:T.InstancedMesh
  private needles:T.InstancedMesh
  private field:T.InstancedMesh
  private shrubs:T.InstancedMesh
  private scree:T.InstancedMesh
  private patch?:{x:number;z:number;high:boolean;airborne:boolean;cuts:State['terrainCuts'];version:string}
  private roofs:Box[]
  private surface:(x:number,z:number)=>number
  constructor(scene:T.Scene,private mode:MapId){
    this.surface=terrainSampler(scene,mode)
    const boxes=world(mode).boxes
    this.roofs=boxes.filter(b=>b.kind==='roof'||b.kind==='bridge')
    this.trees=boxes.filter(b=>b.kind==='pine')
    const n=this.trees.length
    const trunk=new T.CylinderGeometry(.07,.54,.98,8,1,true).translate(0,.49,0)
    const bark=texture('pine_bark_diff_1k')
    const normalMap=texture('pine_bark_nor_gl_1k',false)
    bark.repeat.set(1,5.6)
    normalMap.repeat.copy(bark.repeat)
    this.stems=batch(scene,trunk,new T.MeshLambertMaterial({map:bark,color:0xafa79e}),n)
    this.trunks=batch(scene,trunkGeometry(),new T.MeshStandardMaterial({
      map:bark,normalMap,vertexColors:true,roughness:.93,normalScale:new T.Vector2(.76,.76)
    }),n)
    this.trunks.castShadow=this.stems.castShadow=true
    if(mode==='sanhok'){
      // Palms prefer the tidal terraces; inland broadleaf trees fill out the
      // hills. Keep the same trunk and canopy on both graphics presets.
      const broad=leafSpray(false),palm=leafSpray(true)
      const groves=[broad,palm].map((spray,i)=>
        batch(scene,rainCrown(i===1),foliageMaterial(spray,this.time,this.wet,false,true),n))
      this.needles=batch(scene,rainCrown(true),foliageMaterial(broad,this.time,this.wet,false,true),n)
      for(const t of this.trees){
        const coastal=Math.sin(t.x*17.1+t.z*1.7)>(t.y<6?-.64:.8)
        const leaves=groves[Number(coastal)]
        leaves.castShadow=true
        const width=t.h*(coastal?.78:.91)*(1+.13*Math.sin(t.x))
        const v=1.03+.25*Math.cos(t.z*8)
        leaves.setColorAt(leaves.count,tint.setRGB(v*(.94+.14*Math.sin(t.x)),v,v*1.02))
        set(leaves,t.x,t.y,t.z,width,t.h,width,t.x)
      }
    }else{
      const branch=needles()
      this.needles=batch(scene,crown(),foliageMaterial(branch,this.time,this.wet,false,true),n)
      const atlases=['fir','pine'].map(id=>{
        const map=texture(id+'-crowns',true,'webp')
        map.wrapS=map.wrapT=T.ClampToEdgeWrapping
        return canopyMaterial(map,this.time,this.wet)
      })
      const widths=[.382,.458,.5,.45,.56,.506]
      const variants=widths.map((_,i)=>batch(scene,canopy(i%3),atlases[Math.floor(i/3)],Math.ceil(n/6)))
      for(const [index,t] of this.trees.entries()){
        const variant=index%6,leaves=variants[variant]
        leaves.castShadow=true
        const width=t.h*widths[variant]*(1+.115*Math.sin(t.x))
        const light=(variant<3?1.15:3.46)*(.94+.13*Math.cos(t.z))
        leaves.setColorAt(leaves.count,tint.setRGB(light,light*1.14,light*(1.48+.21*Math.sin(t.z))))
        set(leaves,t.x,t.y,t.z,width,t.h,width,t.x)
      }
    }
    const flat=new T.PlaneGeometry().translate(0,.5,0)
    const meadow=isBrMap(mode)
    this.field=batch(scene,flat,foliageMaterial(clumps(meadow),this.time,this.wet,meadow?'meadow':true),13000)
    this.shrubs=batch(scene,flat,foliageMaterial(bracken(),this.time,this.wet,meadow?'meadow':true),1200)
    this.scree=batch(scene,new T.DodecahedronGeometry(.5),
      new T.MeshStandardMaterial({map:texture('rocky_terrain_02_diff_1k'),roughness:1}),500)
  }
  update(eye:T.Vector3,time:number,high:boolean,wetness=0,cuts?:State['terrainCuts'],anchor?:{x:number;z:number}){
    this.time.value=time
    this.wet.value=wetness
    // Grounded cameras may orbit the player across patch boundaries. In
    // flight only the fixed stem set remains above the grass/detail band.
    const center=anchor??eye
    const cx=Math.round(center.x/4)*4,cz=Math.round(center.z/4)*4
    const airborne=eye.y>ground(this.mode,cx,cz)+33
    const last=this.patch
    if(airborne&&last?.airborne)return
    const moved=!last||last.airborne!==airborne||last.x!==cx||last.z!==cz||last.high!==high
    const edits=!airborne&&cuts?.length?cuts:undefined
    if(!moved&&edits===last.cuts)return
    const nearby=edits?cutsNear(edits,cx,cz,36):[]
    const version=nearby.length?cutVersion(nearby):''
    this.patch={x:cx,z:cz,high,airborne,cuts:edits,version}
    if(!moved&&version===last.version)return
    if(moved){
      this.trunks.count=this.stems.count=this.needles.count=0
      for(const t of this.trees){
        const d=airborne?Infinity:Math.hypot(t.x-cx,t.z-cz)
        set(d<(high?47:30)?this.trunks:this.stems,t.x,t.y,t.z,t.w,t.h,t.d,t.x)
        if(airborne)continue
        const detail=1-T.MathUtils.smoothstep(d,high?18:12,high?39:28)
        if(!detail)continue
        const width=t.h*(.91+.12*Math.sin(t.x))*(.42+.58*detail)
        this.needles.setColorAt(this.needles.count,this.mode==='sanhok'?tint.setRGB(.63,.82,.63):tint.setRGB(.33,.4,.52))
        set(this.needles,t.x,t.y,t.z,width,t.h,width,t.x)
      }
      for(const mesh of [this.trunks,this.stems,this.needles])upload(mesh)
    }
    this.field.count=this.shrubs.count=this.scree.count=0
    if(!airborne){
      const {mode,roofs,surface,field,shrubs,scree}=this
      plantField({mode,roofs,surface,field,shrubs,scree},cx,cz,high,nearby)
      for(const mesh of [field,shrubs,scree])upload(mesh)
    }
  }
}

function upload(mesh:T.InstancedMesh){
  if(!mesh.count)return
  for(const a of [mesh.instanceMatrix,mesh.instanceColor]){
    if(!a)continue
    a.clearUpdateRanges()
    a.addUpdateRange(0,mesh.count*a.itemSize)
    a.needsUpdate=true
  }
}

type Cover={
  mode:MapId; roofs:Box[]; surface:(x:number,z:number)=>number
  field:T.InstancedMesh; shrubs:T.InstancedMesh; scree:T.InstancedMesh
}

// Regenerate only on a 4 m cell crossing. Global lattice seeds keep each tuft
// rooted. In BR, quality may drop pebbles, never the silhouettes of the grass.
export function plantField(cover:Cover,cx:number,cz:number,high:boolean,cuts:ReturnType<typeof cutsNear>){
  const {mode,field,shrubs,scree,surface}=cover
  // Large decks can overlap this 34 m patch while their centre is >50 m
  // away. Cull by bounds, otherwise tuft placement pops at the abutment.
  const roofs=cover.roofs.filter(r=>Math.abs(r.x-cx)<36+r.w/2&&Math.abs(r.z-cz)<36+r.d/2)
  const map=world(mode),meadow=isBrMap(mode)
  const mown=mode==='training'?mownPracticeAreas(cx,cz):null
  const extent=meadow||high?51:42
  const clearance=meadow?.64:.3
  for(let i=-extent;i<=extent;i++)for(let j=-extent;j<=extent;j++){
    const dist=(i*i+j*j)/2.25
    if(dist>1160)continue
    const rng=random(Math.imul(i+cx*1.5,12809711)^Math.imul(j+cz*1.5,5299499))
    const x=cx+(i+rng())/1.5,z=cz+(j+rng())/1.5
    if(mode==='foundry'&&Math.max(Math.abs(x),Math.abs(z))<46)continue
    if(mode==='sanhok'&&(inBootcampYard(x,z)||monsoonWildSurface(x,z)>.62))continue
    if(mown?.(x,z)||mode==='training'&&onMovementTrail(x,z))continue
    // Interleaved swathes rather than raising every lawn uniformly. Mown
    // gaps sit below a prone eye; a dense stand can break that sightline.
    const growth=meadow?T.MathUtils.clamp(.49+.24*Math.sin(x*.61+z*.23)
      +.21*Math.sin(z*.94-x*.17)+.16*Math.sin(x*1.44+z*.81),0,1):0
    const density=meadow?.42+.58*growth:.89+.24*Math.sin(x*1.28+z*.27)+.28*Math.sin(.74*z)
    if(rng()>density||roadDistance(mode,x,z)<(meadow?4.05:3.7)||Math.max(Math.abs(x),Math.abs(z))>map.radius+4)continue
    if(mode==='br'&&Math.abs(x-inletBridge.x)<inletBridge.length/2+12&&Math.abs(z-inletBridge.z)<inletBridge.width/2+clearance)continue
    if(roofs.some(r=>Math.abs(r.x-x)<r.w*.5+clearance&&Math.abs(r.z-z)<r.d*.5+clearance))continue
    if(cuts.some(c=>(x-c.x)**2+(z-c.z)**2<(c.radius+clearance)**2))continue
    const y=surface(x,z)
    if(y<.65)continue
    const h=meadow?.22+.36*growth+.22*rng():Math.min(.45,(.11+.2*rng())*density+.1)
    const angle=rng()*Tau
    const color=.8+rng()*.58
    const fern=rng()<.068 && density>(meadow?.78:.95)
    const patch=fern?shrubs:field
    const w=fern?.75:meadow?.55+.84*h:3.15*h
    const height=fern?.46+.16*growth:h
    if(dist<(high?280:125) && rng()<.108&&scree.count<scree.instanceMatrix.count){
      const r=.09+rng()*.21
      scree.setColorAt(scree.count,tint.setScalar(.58+rng()*.67))
      set(scree,x,y,z,r*1.35,r*.59,r,angle)
    }
    for(let k=0;k<(fern||dist<(high||meadow?430:135)?2:1);k++){
      if(patch.count>=patch.instanceMatrix.count)break
      const a=angle+k*1.57
      const dx=Math.cos(a)*w*.5,dz=-Math.sin(a)*w*.5
      const right=surface(x+dx,z+dz),left=surface(x-dx,z-dz)
      if(meadow&&Math.min(right,left)<.2)continue
      const slope=right-left
      const base=Math.min(y,(left+right)*.5)
      patch.setColorAt(patch.count,mode==='sanhok'
        ?tint.setRGB(color*(.72+.24*growth),color*(.94+.12*density),color*.99)
        :tint.setRGB(color*(.97+.23*growth),color*(.84+.16*density),color*.9))
      set(patch,x,base-.048,z,w,height,1,a,slope)
    }
  }
}
