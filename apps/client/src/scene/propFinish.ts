import * as T from 'three'
import {random,type Batch} from './geometry.js'

// Palette swatches in kitModels, handProps and gear identify finishes *before*
// the vertex tint is shaded. A mixed-material model still takes just one draw.
// Values are [roughness, metalness]; unfamiliar swatches keep a painted shell.
type Finish=readonly [number,number]
const enamel:Finish=[.57,.19],fabric:Finish=[.89,0]
const lacquer:Finish=[.45,.32]
const rubber:Finish=[.78,.01],charcoal:Finish=[.6,.16],wood:Finish=[.65,.02]
const slate:Finish=[.4,.56],steel:Finish=[.33,.76],silver:Finish=[.3,.83]
const swatches=new Map<number,Finish>([
  [0x777b58,lacquer],[0x555c44,lacquer],[0xc2a475,lacquer],[0x95815e,lacquer],
  [0x375b66,lacquer],[0x884634,lacquer],[0x4b6050,lacquer],
  [0x1b2026,rubber],[0x1c232a,rubber],[0x1b2022,rubber],[0x181e22,rubber],
  [0x33383e,charcoal],[0x424743,charcoal],[0x2e3536,charcoal],
  [0x515a63,slate],[0x4a555c,slate],[0x555b5b,slate],
  [0x838c92,steel],[0x89949a,steel],[0x646b6b,steel],[0x818889,steel],
  [0xc2c9ca,silver],[0xdbe6e5,silver],[0xb2b2a6,silver],[0xca8650,[.38,.66]],
  [0x925334,wood],[0x613525,wood],[0xa56b3e,wood],[0x8c5025,wood],
])

// Object-space patina: tarnish, weave, short abrasions and runoff in RGBA.
// One sample replaces the old fabric lookup on hard shells; cloth also avoids
// the old derivative bump pass. The same mipmapped tile serves the whole kit.
function patina(){
  const size=256,rng=random(706),data=new Uint8Array(size*size*4)
  const field=Float32Array.from({length:size*size},()=>.5)
  for(const period of [64,32,16,8,4]){
    const n=size/period
    const noise=Float32Array.from({length:n*n},()=>rng()-.5)
    for(let y=0;y<size;y++){
      const v=y/period,j=v|0,t=v-j
      const a=j*n,b=(j+1)%n*n
      for(let x=0;x<size;x++){
        const u=x/period,i=u|0,s=u-i,k=(i+1)%n
        const p=noise[a+i]*(1-s)+noise[a+k]*s,q=noise[b+i]*(1-s)+noise[b+k]*s
        field[x+y*size]+=(p*(1-t)+q*t)*.4
      }
    }
  }
  for(let i=0;i<field.length;i++){
    const x=i%size,y=i>>8
    data[i*4]=Math.max(0,Math.min(255,field[i]*255+rng()*58-29))
    data[i*4+1]=((x%4<2)!==(y%4<2)?148:50)+(x%32<2||y%32<2?-48:0)+rng()*85
  }
  for(let n=0;n<520;n++){
    const x=rng()*size,y=rng()*size,angle=rng()*Math.PI,len=2+rng()**4*16
    const dx=Math.cos(angle),dy=Math.sin(angle)
    for(let j=0;j<len;j++){
      const i=(((x+j*dx)&255)+((y+j*dy)&255)*size)*4
      data[i+2]=(180+rng()*75)*(1-j/len)
    }
  }
  // Narrow, tapered stains run along the model's up axis. Wrapping both
  // ends avoids a seam across adjacent panels; alpha is data, not opacity.
  for(let k=0;k<100;k++){
    const x=rng()*size|0,y=rng()*size|0,len=12+rng()*62,width=1+rng()*4
    for(let j=0;j<len;j++)for(let dx=-4;dx<=4;dx++){
      const i=(((x+dx)&255)+((y-j)&255)*size)*4+3
      const w=Math.max(0,1-Math.abs(dx)/width)
      data[i]=Math.max(data[i],w*(1-j/len)*224)
    }
  }
  const tile=new T.DataTexture(data,size,size)
  tile.wrapS=tile.wrapT=T.RepeatWrapping
  tile.magFilter=T.LinearFilter
  tile.minFilter=T.LinearMipMapLinearFilter
  tile.generateMipmaps=true
  tile.needsUpdate=true
  return tile
}

function material(map:T.Texture,cloth:boolean){
  const mat=new T.MeshStandardMaterial({map,vertexColors:true,
    roughness:cloth?fabric[0]:enamel[0],metalness:cloth?fabric[1]:enamel[1]})
  mat.customProgramCacheKey=()=>'field-kit-patina'
  mat.onBeforeCompile=shader=>{
    const inputs='varying vec4 vKitFinish;\n'
    shader.vertexShader=inputs+'attribute vec4 kitFinish;\n'+shader.vertexShader.replace(
      '#include <color_vertex>','#include <color_vertex>\n vKitFinish=kitFinish;')
    shader.fragmentShader=inputs+shader.fragmentShader.replace('#include <map_fragment>','').replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec4 surface=texture2D(map,vMapUv);
      float cloth=vKitFinish.w;
      float metal=vKitFinish.y;
      float runoff=surface.a*(1.-cloth);
      float soil=smoothstep(.57,1.,surface.r);
      float wear=smoothstep(.17,.95,surface.b);
      diffuseColor.rgb*=(.65+.46*surface.r)*(1.+(.11+.23*cloth)*(surface.g-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.195,.15),soil*.12);
      // Dust settles over the base coat. Scuffs expose a cooler, smoother
      // underlayer on metal, but only faintly abrade polymer and fabric.
      // Pigment wears through a dark primer before reaching the bright
      // substrate. Concentrate chips along old scuffs and dried streaks.
      float pigment=vKitFinish.z;
      float pits=surface.r+.45*runoff+.38*wear;
      float primer=pigment*smoothstep(.6,.84,pits);
      float reveal=pigment*smoothstep(.84,1.03,pits);
      diffuseColor.rgb*=1.+pigment*(.94*surface.r-.55);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.029,.036,.04),primer*.71);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.28,.27),reveal*.86);
      float oxide=metal*soil*(.11+.16*runoff);
      diffuseColor.rgb*=1.-runoff*vec3(.14,.19,.23);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.086,.039),oxide);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.45,.48,.5),wear*(.09+.44*metal));`)
      .replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(vKitFinish.x+.19*(surface.r-.45)
        +.13*runoff+.4*oxide-.15*wear+.14*primer-.29*reveal,.265,1.);`)
      .replace('#include <metalnessmap_fragment>',`
      float metalnessFactor=mix(metal,.8,reveal)*(1.-.28*runoff-oxide)*(1.-.13*soil*(1.-wear));
      #ifndef USE_ENVMAP
        // Low settings have no reflected sky to fill the darker faces.
        metalnessFactor*=.72;
      #endif
      `)
  }
  return mat
}

// All finish work is done once on the newly baked model, before it is cached.
// A continuous oblique projection keeps the scale of scuffs independent of
// part size, avoids UV seams across bevels and never modifies the silhouette.
export function finishSurface(g:T.BufferGeometry,cloth:boolean){
  const {position:p,normal:n,color:c,uv}=g.attributes
  g.computeBoundingBox()
  const box=g.boundingBox!,height=Math.max(.001,box.max.y-box.min.y)
  const scale=cloth?4:2.6
  // Keep 16-bit precision in dark tints. RGB plus the RGBA material mask
  // takes 10 bytes/vertex, down from 12 bytes for float tint alone.
  const color=new T.BufferAttribute(new Uint16Array(p.count*3),3,true)
  const mask=new T.BufferAttribute(new Uint8Array(p.count*4),4,true)
  const tint=new T.Color(-1,-1,-1)
  let finish=cloth?fabric:enamel
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    uv.setXY(i,(x+.87*z)*scale,(y+.32*x-.37*z)*scale)
    const h=(y-box.min.y)/height
    const face=Math.max(Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i)))
    const shade=.71+.29*h+.12*Math.min(0,n.getY(i))
    const r=c.getX(i),v=c.getY(i),b=c.getZ(i)
    // A batch contains long runs of the same tint. Decode sRGB once per
    // painted part, not per vertex, and never walk the mesh during a frame.
    if(!cloth&&(tint.r!==r||tint.g!==v||tint.b!==b)){
      finish=swatches.get(tint.setRGB(r,v,b).getHex())??enamel
    }
    const edge=(1-face)*(cloth?.012:finish===lacquer?.16:.016+.069*finish[1])
    const pigment=finish===lacquer?1:finish===enamel?.3:finish===charcoal?.1:0
    mask.setXYZW(i,finish[0],finish[1],pigment,cloth?1:0)
    const grey=(.25*r+.62*v+.13*b)*.19
    color.setXYZ(i,Math.min(1,(r*.81+grey)*shade+edge),
      Math.min(1,(v*.81+grey)*shade+edge),Math.min(1,(b*.81+grey)*shade+edge))
  }
  g.setAttribute('color',color)
  g.setAttribute('kitFinish',mask)
}

export class PropFinish {
  private map=patina()
  private shell=material(this.map,false)
  private fabric=material(this.map,true)
  mesh(parts:Batch,cloth=false){
    const mesh=parts.mesh(cloth?this.fabric:this.shell)
    finishSurface(mesh.geometry,cloth)
    return mesh
  }
  dispose(){
    this.map.dispose()
    this.shell.dispose()
    this.fabric.dispose()
  }
}
