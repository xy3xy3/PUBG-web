import * as T from 'three'
import {random,type Batch} from './geometry.js'

// Object-space patina: a tile of tarnish, weave and short abrasions in RGB.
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
    data[i*4+3]=255
  }
  for(let n=0;n<520;n++){
    const x=rng()*size,y=rng()*size,angle=rng()*Math.PI,len=2+rng()**4*16
    const dx=Math.cos(angle),dy=Math.sin(angle)
    for(let j=0;j<len;j++){
      const i=(((x+j*dx)&255)+((y+j*dy)&255)*size)*4
      data[i+2]=(180+rng()*75)*(1-j/len)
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
    roughness:cloth?.89:.55,metalness:cloth?0:.23})
  mat.customProgramCacheKey=()=>'field-kit'
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','').replace(
      '#include <color_fragment>',`
      #include <color_fragment>
      vec3 surface=texture2D(map,vMapUv).rgb;
      float cloth=step(.8,roughness);
      float soil=smoothstep(.57,1.,surface.r);
      float wear=smoothstep(.17,.95,surface.b);
      diffuseColor.rgb*=(.65+.46*surface.r)*(1.+(.11+.23*cloth)*(surface.g-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.195,.15),soil*.12);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.52,.50,.45),wear*(.34-.25*cloth));`)
      .replace('#include <roughnessmap_fragment>',`
      float roughnessFactor=clamp(roughness+.19*(surface.r-.45)-.15*wear,.31,1.);`)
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
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    uv.setXY(i,(x+.87*z)*scale,(y+.32*x-.37*z)*scale)
    const h=(y-box.min.y)/height
    const face=Math.max(Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i)))
    const edge=(1-face)*(cloth?.012:.036)
    const shade=.71+.29*h+.12*Math.min(0,n.getY(i))
    const r=c.getX(i),v=c.getY(i),b=c.getZ(i)
    const grey=(.25*r+.62*v+.13*b)*.19
    c.setXYZ(i,(r*.81+grey)*shade+edge,(v*.81+grey)*shade+edge,(b*.81+grey)*shade+edge)
  }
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
