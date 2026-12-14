import * as T from 'three'
import type {Building,Box} from '@rift/game'
import {Batch,painted,quad,random,tube} from './geometry.js'
import {Surfaces} from './surfaces.js'
import {dressRooms} from './interiors.js'
import {windowTrim} from './windowTrim.js'
import {homePaint,facade,facadeWindow} from './homes.js'

const ink=0x202932,steel=0x49575c,linen=0xf9edd2,pine=0xb18b61,slate=0x36424a
const signs=['RELAY WEST','EXPRESS','NORTH QUAY','PARCEL','MARKET','PHARMACY','LODGE','RADIO','STATION','OUTPOST','DEPOT 12','FREIGHT','REPAIR','SUPPLY','WORKS','GARAGE']
const styleIndex={store:4,lodge:6,station:8,barracks:2,depot:10,works:14}
export function signMaterial() {
  const map=painted(1024,1024,c=>{
    const rand=random(1717)
    signs.forEach((title,i)=>{
      const x=i%2*512,y=Math.floor(i/2)*128
      c.fillStyle=['#233843','#983b20','#1f504e','#303439'][i%4]
      c.fillRect(x,y,512,128)
      c.fillStyle=i%3?'#ead9bd':'#ffa634'
      c.fillRect(x+19,y+26,12,76)
      c.font='900 67px Arial,sans-serif'
      c.textAlign='center'
      c.fillText(title,x+270,y+88,410)
    })
    for(let i=0;i<21000;i++){
      c.fillStyle=i%4?'rgba(6,5,4,.24)':'rgba(211,211,201,.16)'
      c.fillRect(rand()*1024,rand()*1024,rand()*5,rand()*2)
    }
  })
  return new T.MeshLambertMaterial({map,vertexColors:true})
}
function sign(labels:Batch,b:Building) {
  const id=styleIndex[b.style]+b.seed%2
  const panel=quad.clone(),uv=panel.attributes.uv
  for(let j=0;j<uv.count;j++){
    uv.setXY(j,(id%2+.01+uv.getX(j)*.98)/2,1-(Math.floor(id/2)+.01+(1-uv.getY(j))*.98)/8)
  }
  const big=b.h>4
  labels.part(panel,0xffffff,b.x,b.y+(big?3.57:2.98),b.z+b.front*(b.d/2+(big?.235:1.4)),
    big?4.25:2.63,big?1:.61,1,0,b.front>0?0:Math.PI)
  panel.dispose()
}

function furnishing(b:Box,m:Batch,part:Batch,accent:number) {
  const {x,y,z,w,h,d,kind}=b
  if(kind==='desk'||kind==='counter'){
    const top=kind==='desk'?pine:linen
    m.box(steel,x,y+h*.48,z,w-.12,h-.06,d-.12)
    part.box(top,x,y+h-.05,z,w,.1,d)
    for(const side of [-1,1]) {
      for(let i=0;i<3;i++){
        part.box(slate,x,y+.13+i*h*.26,z+side*(d/2-.04),w-.24,h*.24,.035)
        part.box(linen,x,y+.16+i*h*.26,z+side*(d/2-.02),.21,.035,.05)
      }
    }
    part.box(0x847557,x+.18,y+h+.026,z,.28,.052,.36)
    part.box(linen,x+.09,y+h+.055,z+.1,.21,.01,.31,0,.42)
  } else if(kind==='lockers'){
    m.box(slate,x,y+h/2,z,w,h,d)
    for(let n=0;n<3;n++) {
      const k=z+(n-1)*d/3
      part.box(0x668079,x,y+h/2,k,w+.022,h-.14,d/3-.028)
      part.box(ink,x,y+1,k+.14,w+.06,.17,.04)
      for(let i=0;i<3;i++) part.box(ink,x,y+h-.22-i*.07,k,w+.038,.031,.29)
    }
  } else if(kind==='bunk') {
    for(const a of [-1,1]) for(const c of [-1,1])
      m.box(pine,x+a*(w-.08)/2,y+h/2,z+c*(d-.08)/2,.08,h,.08)
    for(const ht of h>1.4?[.48,1.48]:[.48]) {
      m.box(steel,x,y+ht-.15,z,w,.14,d)
      m.box(0x83958f,x,y+ht,z,w-.08,.18,d-.03)
      part.box(linen,x-w/2+.34,y+ht+.15,z,.45,.13,.64)
      part.box(accent,x+.61,y+ht+.1,z,.57,.12,d+.01)
    }
  } else if(kind==='plant') {
    m.box(0xa6a7a0,x,y+h/2,z,w,h,d)
    for(let i=0;i<7;i++)part.box(steel,x,y+.2+i*.104,z,w-.23,.06,d+.04)
    for(const side of [-1,1]) m.part(tube,slate,x+side*.53,y+h+.012,z,.86,.044,.86)
  }
}

export class DistrictBatch {
  surfaces=new Surfaces()
  panes=new Batch()
  posters=new Batch()
  lamps=new Batch()
  walls=new Batch()
  trim=new Batch()
  fittings=new Batch()
  signs=new Batch()
  count=0

  building(b:Building) {
    const {x,y,z,w,d,h,levels,front,style}=b
    const heavy=h>4
    const rng=random(b.seed)
    const masonry=style==='station'||style==='barracks'
    const paint=b.home&&!heavy?homePaint(b):undefined
    const base=paint?.base??(masonry?0xfff7ea:heavy?0xcad8dd:[0xe4cfbd,0xe5d9bd,0xe2ded0,0xc5dacc,0xb2c7ce][b.seed%5])
    const accent=paint?.accent??[0x6a8677,0xad5e3f,0xb48953,0x506e79,0x905241,0x415561][b.seed%6]
    const top=y+levels*h,face=z+front*d/2
    this.count++
    const wall=this.surfaces.get(heavy?'sheet':paint?'stucco':masonry?'brick':'plaster')
    const floor=this.surfaces.get(style==='lodge'||style==='store'?'timber':'cement')
    const m=this.trim, f=this.fittings
    // Interior floor, ground-level grime band, cast concrete lintels and window reveals.
    floor.box(0xf7f4ea,x,y-.035,z,w-.43,.096,d-.23)
    for(let level=1;level<levels;level++){
      const rear=z-front*(d/2-1.3)
      const base=y+(level-1)*h
      for(const side of [-1,1]) {
        m.box(slate,x,base+h*.5-.08,rear+side*.96,6.94,.21,.12,0,0,Math.atan2(h,6))
      }
      m.box(steel,x,base+h*.5+.84,rear-front,6.94,.063,.063,0,0,Math.atan2(h,6))
      for(let i=0;i<=4;i++)
        f.box(steel,x-3+1.5*i,base+h*i/4+.41,rear-front,.056,.9,.056)
    }
    for(const part of b.parts) {
      const {x:a,y:j,z:k,w:u,d:v,h:t,kind}=part
      if(kind==='wall' || kind==='sill') {
        const wallTint=new T.Color(base).multiplyScalar(.95+rng()*.09)
        // Stack courses on one footprint. A cosmetic shell just 7 mm above
        // another face can share its depth value at long viewing distances.
        const band=j===y?Math.min(t,paint ? .427 : .85):0
        if(band>0){
          const cement=this.surfaces.get('cement')
          const split=Math.min(band,paint ? .371 : .163)
          const foot=paint?cement:m, skirt=paint?m:cement
          foot.box(paint?0x8d8b7f:steel,a,j+split/2,k,u,split,v)
          if(band>split) skirt.box(paint?slate:accent,a,j+(split+band)/2,k,u,band-split,v)
        }
        if(t>band){
          const brick=paint&&levels>1&&j<y+h
          const finish=brick?this.surfaces.get('brick'):wall
          finish.box(brick?(levels===2?0xffdfd0:0xe2ded6):wallTint,a,j+(band+t)/2,k,u,t-band,v)
        }
        if(kind==='sill') {
          if(b.home){facadeWindow(b,part,this,accent);continue}
          const side=u<v
          for(const [i,trim] of windowTrim(part).entries()){
            const batch=i===0?m:f
            batch.box(i===0?slate:ink,trim.x,trim.y+trim.h/2,trim.z,trim.w,trim.h,trim.d)
          }
          f.box(ink,a,j+t+1.62,k,u+.059,.11,v+.059)
          this.panes.box(0x8aa8ba,a,j+t+1.45,k,side?.022:u,.24,side?v:.022)
          f.box(ink,a,j+t+1.32,k,side?.11:u,.042,side?v:.11)
          for (let n=-1;n<=1;n++) {
            f.box(ink,a+(side?0:n*u/4),j+t+1.45,k+(side?n*v/4:0),side?.064:.028,.24,side?.028:.064)
          }
          if (!heavy && !side && Math.sign(k-z)===front) {
            const exterior=k+front*.2
            for (const sign of [-1,1]) {
              const shutter=a+sign*(u/2+.257)
              m.box(slate,shutter,j+t+.8,exterior,.4,1.64,.087)
              for(let i=0;i<6;i++) f.box(accent,shutter,j+t+.215+i*.232,exterior+front*.066,.348,.206,.045,-front*.29)
            }
          }
        }
      } else if(kind==='deck'||kind==='step') {
        floor.box(kind==='step'?0xe2d6be:0xf7f4ea,a,j+t/2,k,u,t,v)
        if(kind==='step') f.box(ink,a-u/2,j+t-.026,k,.035,.052,v)
      } else if(kind==='roof'){
        m.box(paint?0xc2b7a2:slate,a,j+t/2,k,u,t,v)
        if(paint&&levels<=2)continue
        this.surfaces.get('sheet').box(heavy?0xad7961:0x828889,a,j+t+.01,k,u-.25,.064,v-.25)
        for(let i=-u/2+.4;i<u/2-.3;i+=.85)
          f.box(ink,a+i,j+t+.058,k,.032,.041,v-.37)
      } else furnishing(part,m,f,accent)
    }
    for(let level=0;level<levels;level++){
      const ceiling=y+(level+1)*h
      const color=paint?0xcfc7b5:level===levels-1?slate:accent
      // A story band follows the outside only; preserve the stairwell gap.
      for(const side of [-1,1]){
        m.box(color,x,ceiling-.14,z+side*d/2,w+.1,.23,.43)
        m.box(color,x+side*(w-.3)/2,ceiling-.14,z,.43,.23,d-.3)
        f.box(steel,x,ceiling-.29,z+side*(d/2+.17),w+.19,.058,.08)
        if(level<levels-1) f.box(ink,x+side*(w/2+.04),ceiling-.26,z,.044,.08,d+.31)
      }
      for(let q=-1;q<=1;q++) {
        const v=z+q*(d*.24)*front
        if(q<0 && levels>1) continue
        f.box(slate,x,ceiling-.31,v,w-.58,.15,.1)
        f.box(ink,x,ceiling-.42,v,1.8,.11,.32)
        f.box(0xffeabe,x,ceiling-.48,v,1.7,.045,.24)
      }
    }
    if(paint){
      facade(b,this,accent)
      dressRooms(b,this.fittings,this.posters,this.lamps)
      this.surfaces.seal(b)
      return
    }
    for (const side of [-1,1]) {
      // Rainwater downpipes, brackets and entry canopy supports.
      const u=x+side*(w/2-.27)
      m.part(tube,steel,u,y+h*levels/2,face+front*.23,.13,h*levels,.13)
      for(let j=.55;j<h*levels;j+=1.7) f.box(ink,u,y+j,face+front*.24,.17,.078,.19)
      f.box(ink,x+side*(heavy?2.18:1.1),y+2.78,face+front*.46,.066,.09,.94,.52*front)
      f.box(steel,x+side*(heavy?2.08:1.01),y+1.24,face,.13,2.48,.42)
    }
    m.box(slate,x,y+2.59,face+front*.67,heavy?5.08:3,.135,1.41)
    m.box(accent,x,y+2.59,face+front*1.38,heavy?5.08:3,.136,.058)
    if(!heavy)m.box(steel,x,y+2.98,face+front*1.34,2.72,.68,.097)
    f.box(0xffe5b7,x,y+2.49,face+front*.71,.9,.066,.14)
    if(heavy) {
      for(let i=-w/2+.2;i<w/2;i+=.55) {
        if(Math.abs(i)>2.35) m.box(steel,x+i,y+3.87,face+front*.18,.06,2.16,.061)
      }
      for(const sign of [-1,1]){
        const u=x+sign*(w/2+.01)
        m.box(steel,u,y+3.86,z,.04,1.75,d-.25)
        for(let i=-d/2+.53;i<d/2-.65;i+=1.05)
          this.panes.box(0x729096,u+sign*.031,y+3.85,z+i,.044,1.48,.96)
      }
    }
    if(style==='store'||style==='lodge') {
      for(const s of [-1,1]) {
        const u=x+s*(w+1.9)*.25
        for(let k=-4;k<=4;k++) {
          f.box(k%2?accent:linen,u+k*w*.032,y+2.81,face+front*.55,w*.032,.085,.95,front*.25)
          f.box(k%2?accent:linen,u+k*w*.032,y+2.6,face+front*.99,w*.032,.21,.035)
        }
      }
    }
    if(style==='station'||style==='depot') {
      const a=x-w*.31
      for (const side of [-1,1]) {
        m.beam(steel,[a+side,top,z],[a,top+5.5,z],.089)
        for(let i=0;i<5;i++) f.beam(steel,[a+side*(1-i/5),top+i,z],[a-side*(1-(i+1)/5),top+i+1,z],.045)
      }
      m.part(tube,steel,a,top+3.2,z,.13,6.4,.13)
      m.part(tube,0xe35426,a,top+6.5,z,.18,.57,.18)
      m.part(tube,linen,a+.55,top+4.6,z,1.7,.23,1.7,0,0,1.1)
    }
    sign(this.signs,b)
    dressRooms(b,this.fittings,this.posters,this.lamps)
    this.surfaces.seal(b)
  }
}
