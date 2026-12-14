import * as T from 'three'
import type {Box} from '@rift/game'
import type {DistrictBatch} from './architecture.js'
import {painted,random,Tau} from './geometry.js'

// Keep the clay surface and its mown perimeter aligned in both renderers.
export const bootcampYard={x:-22,z:0,halfWidth:25,halfLength:25,edge:4} as const
export const inBootcampYard=(x:number,z:number)=>
  Math.abs(x-bootcampYard.x)<bootcampYard.halfWidth&&Math.abs(z-bootcampYard.z)<bootcampYard.halfLength

// A bridge is a set of shared colliders, not a hard-coded point on the map.
// Decks run east/west; edge paint and expansion joints follow their extents.
export function estuarySpan(b:Box,{walls,trim}:Pick<DistrictBatch,'walls'|'trim'>){
  const {x,y,z,w,h,d,kind}=b
  const deck=kind==='bridge',rail=kind==='parapet'
  walls.box(deck?0x847769:rail?0xf3deb9:0x766957,x,y+h/2,z,w,h,d)
  if(rail){
    trim.box(0x286057,x,y+h-.052,z,w+.015,.104,d+.026)
    for(let i=1;i<w;i+=5)trim.box(0xfab33b,x-w/2+i,y+h*.64,z,.3,h*.27,d+.031)
  }
  if(!deck)return
  for(const side of [-1,1]){
    trim.box(0xe8d7b4,x,y+h,z+side*(d/2-.9),w,.009,.13)
    trim.box(0x554437,x,y+.12,z+side*(d/2-.09),w,.2,.23)
  }
  for(let i=1;i<w-1;i+=6){
    trim.box(0xf5be54,x-w/2+i,y+h,z,1.86,.009,.13)
    trim.box(0x443d37,x-w/2+i,y+h,z,.046,.008,d-.32)
  }
}

// One alpha-cutout spray per species. Paint the two sides independently:
// a palm has long split leaflets, an inland tree has rounded leaf clusters.
export function leafSpray(palm:boolean){
  const rng=random(palm?510:720)
  return painted(192,320,c=>{
    c.lineCap='round'
    c.strokeStyle=palm?'#79813b':'#584724'
    c.lineWidth=5
    c.beginPath()
    c.moveTo(96,320)
    c.lineTo(96,9)
    c.stroke()
    const n=palm?35:15
    for(let i=0;i<n;i++)for(const side of [-1,1]){
      const f=(i+rng()*.7)/n,y=312-289*f
      const r=Math.pow(Math.sin(.27+f*2.87),.67)
      const w=(68+23*rng())*r
      const light=23+f*11+rng()*12+(side===1?4:0)
      c.fillStyle='hsl('+(86+rng()*27)+',43%,'+light+'%)'
      c.beginPath()
      if(palm){
        const tip=y-(23+rng()*41)*r
        c.moveTo(96,y+6)
        c.quadraticCurveTo(96+side*w*.7,y-5,96+side*w,tip)
        c.quadraticCurveTo(96+side*w*.63,y-24,96,y-7)
      }else{
        for(let j=0;j<3;j++){
          const dx=side*(j+.25)*w/3,dy=(j+1)*r*15
          c.moveTo(96+dx,y-dy)
          c.ellipse(96+dx,y-dy,13+17*r,7+10*r,-side*(.3+rng()),0,Tau)
        }
      }
      c.fill()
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
