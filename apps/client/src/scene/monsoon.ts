import * as T from 'three'
import {sanhokBridges,type Box} from '@rift/game'
import type {DistrictBatch} from './architecture.js'
import {painted,random} from './geometry.js'

// Keep the clay surface and its mown perimeter aligned in both renderers.
export const bootcampYard={x:-22,z:0,halfWidth:25,halfLength:25,edge:4} as const
export const inBootcampYard=(x:number,z:number)=>
  Math.abs(x-bootcampYard.x)<bootcampYard.halfWidth&&Math.abs(z-bootcampYard.z)<bootcampYard.halfLength

// The physics surface must meet a deck exactly or wheels catch the edge.
// Drop only the rendered earth by 4 cm over the dry overlap. Include one
// extra grid cell to prevent z-fighting at the end of the deck.
export function estuaryApproachY(x:number,z:number,y:number){
  for(const b of sanhokBridges){
    if(y<b.y-.04||y>b.y+.05)continue
    const dx=Math.abs(x-b.x),dz=Math.abs(z-b.z)
    if(Math.abs((b.axis==='x'?dx:dz)-b.length/2)<5.5&&(b.axis==='x'?dz:dx)<b.width/2+2)
      return b.y-.04
  }
  return y
}

// A bridge is a set of shared colliders, not a hard-coded point on the map.
// Paint in local deck coordinates so joints also cross the west coast road.
export function estuarySpan(b:Box,{walls,trim}:Pick<DistrictBatch,'walls'|'trim'>){
  const {x,y,z,w,h,d,kind}=b
  const deck=kind==='bridge',rail=kind==='parapet'
  walls.box(deck?0x847769:rail?0xf3deb9:0x766957,x,y+h/2,z,w,h,d)
  if(!rail&&!deck)return
  const northSouth=d>w,length=Math.max(w,d),width=Math.min(w,d)
  const paint=(color:number,u:number,py:number,v:number,l:number,t:number,breadth:number)=>
    northSouth?trim.box(color,x+v,py,z+u,breadth,t,l):trim.box(color,x+u,py,z+v,l,t,breadth)
  if(rail){
    paint(0x286057,0,y+h-.052,0,length+.015,.104,width+.026)
    for(let i=1;i<length;i+=5)paint(0xfab33b,i-length/2,y+h*.64,0,.3,h*.27,width+.031)
    return
  }
  for(const side of [-1,1]){
    paint(0xe8d7b4,0,y+h,side*(width/2-.9),length,.009,.13)
    paint(0x554437,0,y+.12,side*(width/2-.09),length,.2,.23)
  }
  for(let i=1;i<length-1;i+=6){
    paint(0xf5be54,i-length/2,y+h,0,1.86,.009,.13)
    paint(0x443d37,i-length/2,y+h,0,.046,.008,width-.32)
  }
}

// One alpha-cutout spray per species. Paint the two sides independently:
// a palm has long split leaflets, an inland tree has rounded leaf clusters.
export function leafSpray(palm:boolean){
  const rng=random(palm?510:720)
  return painted(192,320,c=>{
    // Bake individual sprays into the existing cutout. Irregular edges and
    // gaps in the crown survive mipmapping without more leaf cards or draws.
    c.lineCap='round'
    const twig=(x:number,y:number,u:number,v:number,width:number)=>{
      c.strokeStyle=palm?'#697040':'#544634'
      c.lineWidth=width
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(u,v)
      c.stroke()
    }
    twig(96,320,96,10,palm?3:4)
    const n=palm?39:17
    for(let i=0;i<n;i++)for(const side of [-1,1]){
      const f=(i+rng()*.86)/n,y=310-276*f
      const r=Math.pow(Math.sin(.32+f*2.72),.72)
      const w=(60+27*rng())*r
      const hue=77+rng()*21,light=19+f*8+6*rng()+(side===1?3:0)
      if(palm){
        const tip=y-(23+rng()*43)*r
        c.fillStyle='hsl('+hue+',33%,'+light+'%)'
        c.beginPath()
        c.moveTo(96,y+4)
        c.quadraticCurveTo(96+side*w*.7,y-5,96+side*w,tip)
        c.quadraticCurveTo(96+side*w*.63,y-21,96,y-6)
        c.fill()
        if(rng()>.65)twig(96,y,96+side*w*.5,y-10,1)
      }else{
        const rise=17+28*rng()
        twig(96,y,96+side*w,y-rise,2)
        for(let j=0;j<12;j++){
          const t=(j+rng())/12
          const x=96+side*t*w,v=y-rise*t
          const l=(13+17*rng())*(1-.42*t),a=(j%2?.96:-.42)+rng()*.5
          const tone=light+6*t+rng()*8-4
          const g=c.createLinearGradient(x,v,x+side*l*Math.cos(a),v-l*Math.sin(a))
          g.addColorStop(0,'hsl('+hue+',29%,'+(tone*.58)+'%)')
          g.addColorStop(1,'hsl('+(hue-6)+',34%,'+(tone+4)+'%)')
          c.fillStyle=g
          c.save()
          c.translate(x,v); c.scale(side,1); c.rotate(-a)
          c.beginPath(); c.moveTo(0,0)
          c.bezierCurveTo(l*.28,-l*.43,l*.61,-l*.23,l,0)
          c.bezierCurveTo(l*.57,l*.27,l*.24,l*.26,0,0)
          c.fill(); c.restore()
        }
      }
    }
  })
}

// A low-poly crown shared by every instance. Each bowed palm frond is three
// quads. Broadleaf sprays form three tiers with the sunlit tips near the top.
export function rainCrown(palm:boolean){
  const rng=random(palm?522:443)
  const pos:number[]=[],uv:number[]=[],color:number[]=[],ix:number[]=[]
  const count=palm?15:36,steps=palm?3:1
  for(let i=0;i<count;i++){
    const a=i*2.4+rng()*.2,s=Math.sin(a),c=Math.cos(a)
    const t=i/(count-1),y=palm?.81+t*.13:.48+t*.46
    const reach=(palm?.51-.24*t:.32+.17*Math.sin(t*4))*(.85+.17*rng())
    const rise=palm?-.25+.31*t:-.05+.11*t
    const half=palm?.111:.18
    const roll=(rng()-.5)*1.44
    for(let j=0;j<=steps;j++){
      const f=j/steps,k=pos.length/3
      for(const side of [-1,1]){
        const w=side*half*(.56+.44*f)
        const bow=palm?.61*f*(1-f):0
        pos.push(s*reach*f+c*w,y+rise*f+bow+roll*w,c*reach*f-s*w)
        uv.push(side===1?1:0,f)
        const v=(.52+t*.49)*(.59+.59*f)
        color.push(v,v,v*.91)
      }
      if(j)ix.push(k-2,k,k-1,k,k+1,k-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(color,3))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}
