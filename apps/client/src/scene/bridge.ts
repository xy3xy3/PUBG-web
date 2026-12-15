import * as T from 'three'
import {inletBridge,type Box} from '@rift/game'
import {Batch,painted,quad,random,texture,tube} from './geometry.js'

const ink=0x263138,rail=0x455158,galvanized=0x8b9b9e,cream=0xf1edd6,
  red=0xe2552a,wine=0x8c3021,warning=0xf2b134,stone=0xbabdb9
const sides=[-1,1]
const {PI,cos}=Math

function asphalt() {
  // A six-metre repeat carries the lane stripes and wear, while aggregate
  // detail uses a separate repeat to avoid an obvious tile pattern.
  const map=texture('asphalt_01_diff_1k')
  map.repeat.set(inletBridge.length/4.9,inletBridge.width/4.9)
  const paint=painted(768,1280,c=>{
    const rng=random(11719)
    c.fillStyle='#e3ddca'
    c.fillRect(0,146,768,17)
    c.fillRect(0,1117,768,17)
    c.fillStyle='#ffc544'
    c.fillRect(0,619,768,11)
    c.fillRect(79,650,477,12)
    for(const y of [0,1280]){
      const stain=c.createLinearGradient(0,y,0,y===0?193:1087)
      stain.addColorStop(0,'rgba(24,19,11,.81)')
      stain.addColorStop(.61,'rgba(38,30,22,.25)')
      stain.addColorStop(1,'rgba(38,30,22,0)')
      c.fillStyle=stain
      c.fillRect(0,y===0?0:1087,768,193)
    }
    for(const y of [262,515,765,1018]){
      for(let j=0;j<42;j++) {
        c.fillStyle='rgba(25,23,20,.026)'
        c.fillRect(0,y+rng()*69-34,768,7)
      }
    }
    c.globalCompositeOperation='destination-out'
    for(let i=0;i<9400;i++){
      c.fillStyle='rgba(0,0,0,'+(.1+.8*rng())+')'
      c.fillRect(rng()*768,rng()*1280,1+rng()*12,.2+rng()*3)
    }
  })
  paint.wrapS=T.RepeatWrapping
  paint.generateMipmaps=true
  const material=new T.MeshStandardMaterial({map,roughness:.82})
  material.userData.paint=paint
  material.onBeforeCompile=shader=>{
    shader.uniforms.lanes={value:paint}
    shader.fragmentShader='uniform sampler2D lanes;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      vec4 paint=texture2D(lanes,vMapUv*vec2(4.9/6.,4.9/10.));
      float scuff=clamp(dot(diffuseColor.rgb,vec3(1.8)),.15,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb,paint.rgb*(.52+scuff*.47),paint.a*.98);
    `)
  }
  return material
}

function enamel(){
  const map=painted(512,512,c=>{
    c.fillStyle='#1d373f';c.fillRect(0,0,512,512)
    c.fillStyle='#f4ebd3';c.strokeStyle='#f4ebd3';c.lineWidth=9
    c.strokeRect(21,21,470,470)
    c.textAlign='center'
    c.font='bold 97px Arial,sans-serif'
    c.fillText('SKELD',256,140,396)
    c.fillRect(53,171,406,6)
    c.font='900 237px Arial,sans-serif'
    c.fillText('07',256,402,350)
    c.fillStyle='#e79834';c.fillRect(60,433,392,17)
  })
  return new T.MeshStandardMaterial({map,roughness:.47})
}

class Structure {
  masonry=new Batch()
  frame=new Batch()
  fittings=new Batch()
  beacons=new Batch()
  plates=new Batch()

  // A low, precast span for the secondary roads. Unlike the cable bridge
  // these run north/south. Batch all crossings into the existing materials.
  viaduct(b:Box){
    const {x,y,z,w,h,d}=b
    if(b.kind==='bridge'){
      const road=y+h
      this.masonry.box(stone,x,y+.36,z,w,h-.14,d)
      this.frame.box(0x4c5257,x,road-.05,z,w-.12,.1,d)
      for(const side of sides){
        this.frame.box(ink,x+side*3.12,y+.1,z,.28,.20,d)
        this.frame.box(cream,x+side*3.68,road+.012,z,.12,.024,d)
      }
      for(let i=-d/2+1;i<d/2-3;i+=6)
        this.frame.box(warning,x,road+.012,z+i+1.5,.14,.024,3)
    }else if(b.kind==='parapet'){
      this.masonry.box(stone,x,y+h*.5,z,w,h,d)
      this.frame.box(rail,x,y+h-.035,z,w+.03,.075,d)
      for(let i=-d/2+1;i<d/2;i+=6)
        this.frame.box(warning,x,y+h-.15,z+i,w+.05,.12,.36)
    }else{
      this.masonry.box(stone,x,y+h*.5,z,w,h,d)
      this.masonry.box(stone,x,y+h-.31,z,w+.38,.62,d+.64)
    }
  }
  deck(b:Box){
    const {x,y,z,w,h,d}=b,side=this.frame
    this.masonry.box(stone,x,y+h/2+.126,z,w,h-.252,d-.18)
    for(const dz of [-3.93,-1.31,1.31,3.93]){
      side.box(rail,x,y+.134,z+dz,w,.248,.177)
      side.box(ink,x,y+.035,z+dz,w,.069,.301)
    }
    for(let i=-w/2+.28;i<w/2;i+=4.5){
      side.box(ink,x+i,y+.171,z,.123,.177,d-.192)
      this.fittings.box(galvanized,x+i,y+.069,z,.21,.029,d-.205)
    }
    // Side guides and diaphragms are inset in the deck thickness.
    for(const s of sides){
      const edge=z+s*(d/2-.049)
      side.box(ink,x,y+h*.5,edge,w,h,.092)
      side.box(rail,x,y+h*.56,edge+s*.049,w,h-.112,.017)
      for(const t of [.067,h-.074])side.box(galvanized,x,y+t,edge+s*.056,w,.053,.081)
      for(let i=-w/2+.5;i<w/2;i+=2) {
        this.fittings.box(galvanized,x+i,y+.412,edge+s*.071,.102,.67,.084)
        this.fittings.box(ink,x+i,y+.587,edge+s*.114,.039,.109,.019)
      }
    }
    for(const a of [-.49,-.25,.25,.49]){
      const u=x+w*a
      side.box(ink,u,y+h+.018,z,.133,.012,d-.66)
      for(const s of sides)side.box(galvanized,u+s*.059,y+h+.023,z,.025,.008,d-.668)
    }
  }

  barrier(b:Box) {
    const {x,y,z,w,h,d}=b
    const s=Math.sign(z-inletBridge.z),edge=z-s*(d/2)
    this.masonry.box(stone,x,y+h/2,z,w,h,d)
    this.frame.box(ink,x,y+.083,edge,w,.133,.021)
    this.frame.box(rail,x,y+h-.041,z,w,.081,d+.037)
    this.frame.box(cream,x,y+h-.123,edge,w,.052,.019)
    for(let i=.5;i<w;i+=3){
      const a=x-w/2+i
      this.fittings.box(rail,a,y+h*.47,z,.028,h*.93,d+.009)
      this.fittings.box(ink,a+.27,y+.728,edge,.237,.172,.046)
      this.fittings.box(warning,a+.27,y+.728,edge-s*.025,.151,.081,.013)
      this.fittings.box(ink,a+.289,y+.187,edge,.298,.078,.031)
      this.fittings.box(rail,a+.31,y+.171,edge-s*.015,.246,.012,.019)
      this.fittings.box(cream,a+.21,y+.831,z+s*(d/2),.236,.062,.011)
    }
    for(const end of sides) {
      const u=x+end*(w/2-1.38)
      this.frame.box(ink,u,y+h*.484,edge,2.64,.373,.021)
      for(let j=-4;j<=4;j++)
        this.frame.box(warning,u+j*.268,y+h*.484,edge-s*.014,.121,.371,.018,0,0,.39*s*end)
    }
  }

  pier(b:Box) {
    const {x,y,z,w,h,d}=b
    const top=y+h
    this.masonry.box(0xb2b0a6,x,y+h*.5,z,w,h,d)
    for(const s of sides) {
      const face=z+s*d*.5
      this.frame.box(rail,x,top-.442,face,w,.804,.039)
      this.frame.box(ink,x,top-.246,face,w,.098,.057)
      this.masonry.box(0x576059,x,y*.5+.351,face,w,-y+.703,.025)
      this.frame.box(wine,x,1.282,face,w,.703,.022)
      this.frame.box(cream,x,1.631,face,w,.197,.027)
      for(let j=0;j<6;j++) {
        this.fittings.box(ink,x-s*.37,.313+j*.58,face,.106,.065,.031)
        this.fittings.box(ink,x+s*.37,.313+j*.58,face,.106,.065,.031)
      }
    }
    for(const s of sides) {
      const face=x+s*w*.5
      this.masonry.box(0x576059,face,y*.5+.351,z,.026,-y+.703,d)
      this.masonry.box(0x8f918a,face,top-.328,z,.024,.571,d)
      this.masonry.box(0x77817c,face,1.124,z,.017,.93,d)
      this.frame.box(rail,face,top-.113,z,.035,.226,d)
      this.frame.box(ink,face,top-.53,z,.031,.057,d)
      for(let j=-3;j<=3;j++) {
        this.fittings.box(0x787b76,face,top*.524,z+j,.018,top*.944,.028)
        for(let k=0;k<4;k++)
          this.fittings.box(rail,face+s*.012,1.782+k*1.393,z+j+.222,.026,.074,.071)
      }
      for(const j of sides){
        this.frame.box(ink,face,1.1,z+j*4,.068,2.84,.21)
        this.frame.box(cream,face+s*.034,2.04,z+j*4,.014,.289,.194)
      }
    }
  }

  pylon(b:Box) {
    const {x,y,z,w,h,d}=b
    const s=Math.sign(z-inletBridge.z),edge=z+s*d*.5
    const m=this.frame,trim=this.fittings
    m.box(red,x,y+h*.5,z,w,h,d)
    m.box(ink,x,y+.628,z,w+.016,1.256,d+.013)
    m.box(rail,x,y+1.377,z,w+.021,.212,d+.026)
    m.box(wine,x,y+1.211,z,w+.024,.154,d+.027)
    for(const r of [1.45,4,7,10,13]){
      m.box(wine,x,y+r,z,w+.029,.095,d+.023)
      m.box(red,x,y+r+.061,z,w+.024,.031,d+.027)
    }
    this.plates.part(quad,cream,x,y+4.856,edge+s*.018,.84,.84,1,0,s===1?0:PI)
    for(const dy of [h-2.37,h-.735]){
      m.box(cream,x,y+dy,z,w+.018,.642,d+.016)
    }
    for(const t of sides){
      const face=x+t*(w/2)
      m.box(wine,face,y+h*.433,z,.014,h*.666,d*.58)
      trim.box(ink,face+t*.013,y+2.067,z,.018,1.043,.73)
      trim.box(warning,face+t*.027,y+2.498,z,.016,.119,.711)
      this.plates.part(quad,cream,face+t*.034,y+1.997,z,.664,.664,1,0,t*PI/2)
      for(const k of sides) {
        m.box(cream,face,y+h*.44,z+k*d*.412,.031,h*.671,.054)
        m.box(wine,x+k*w*.426,y+h*.42,z+t*(d/2),.045,h*.65,.035)
        for(let n=0;n<10;n++){
          trim.box(rail,face+t*.017,y+1.588+1.16*n,z+k*.27,.025,.061,.068)
        }
      }
    }
    m.box(ink,x,y+h-.128,z,w+.041,.112,d+.034)
    this.beacons.part(tube,0xff4614,x,y+h+.078,z,.226,.156,.226)
    // Fan stays are entirely outboard of the parapet, including their deck
    // anchors. The two cable planes never cross the road or river clearance.
    for(const dir of sides) {
      for(let i=0;i<6;i++){
        const run=4.575+i*2.476
        const rise=7.031+i*1.588
        const start=[x+dir*.57,y+rise,edge+s*.128]
        const end=[x+dir*run,y+.812,edge+s*.128]
        const joint=(t:number)=>start.map((v,k)=>v+(end[k]-v)*t)
        m.beam(cream,start,end,.094)
        m.beam(ink,start,joint(.058),.158)
        m.beam(rail,joint(.934),end,.174)
        trim.beam(warning,joint(.886),joint(.922),.117)
        m.box(red,end[0],y+.384,edge+s*.091,.453,1.298,.289)
        m.box(ink,end[0],y+.974,edge+s*.091,.476,.149,.318)
        m.box(wine,start[0],start[1],edge+s*.094,.334,.383,.326)
        trim.box(rail,start[0],start[1],edge+s*.263,.185,.17,.046)
      }
    }
  }
}

export class InletBridge {
  private close:T.Mesh
  private lights:T.Mesh
  constructor(scene:T.Scene,boxes:Box[],concrete:T.Material,paint:T.Material) {
    const model=new Structure()
    for(const b of boxes) {
      if(((b.kind==='bridge'||b.kind==='parapet')&&b.d>b.w)||(b.kind==='pier'&&b.w>b.d)){
        model.viaduct(b)
        continue
      }
      if(b.kind==='bridge')model.deck(b)
      if(b.kind==='pier')model.pier(b)
      if(b.kind==='pylon')model.pylon(b)
      if(b.kind==='parapet')model.barrier(b)
    }
    const {x,y,z,length,width}=inletBridge
    const road=new T.Mesh(new T.PlaneGeometry(length,width).rotateX(-PI/2),asphalt())
    road.position.set(x,y+.02,z)
    road.receiveShadow=true
    this.close=model.fittings.mesh(paint)
    this.close.castShadow=false
    this.lights=model.beacons.mesh(new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
    this.lights.castShadow=false
    scene.add(road,model.masonry.mesh(concrete),model.frame.mesh(paint),
      this.close,model.plates.mesh(enamel()),this.lights)
  }
  update(eye:T.Vector3,time:number){
    const {x,y,z,length}=inletBridge
    this.close.visible=Math.hypot(eye.x-x,eye.z-z,eye.y-y)<length/2+103
    this.lights.visible=cos(time*4.81)>.13
  }
}
