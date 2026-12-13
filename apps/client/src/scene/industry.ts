import * as T from 'three'
import type { Box } from '@rift/game'
import { Batch, painted, quad, random, tube } from './geometry.js'

const dark=0x222728,steel=0x475258,silver=0xa2a8a2,blackened=0x283035,amber=0xf39d22
const colors=[0x9a4630,0x2e706d,0x4c6272,0x997132]
const sides=[-1,1],{PI}=Math
const owner=['SKELD','RELAY','NORTH','DRIFT']
const segment=['ISLAND  SUPPLY','TRANSIT  CO.','COASTAL  FREIGHT','EXPEDITION']

// Four weathered cargo schemes and four smaller stencils share an atlas.
// Prebake the lettering and its wear; nothing is rasterized during a frame.
function freightPaint() {
  const rng=random(4803)
  return painted(1536,1536,c=>{
    const stripe=(x:number,y:number,w:number,h:number,step:number)=>{
      c.save()
      c.fillStyle='#252b2b'
      c.fillRect(x,y,w,h)
      c.beginPath()
      c.rect(x,y,w,h)
      c.clip()
      c.fillStyle='#eea431'
      for(let offset=-step;offset<=w+step;offset+=step) {
        c.beginPath()
        c.moveTo(x+offset,y)
        c.lineTo(x+offset+step*.48,y)
        c.lineTo(x+offset-step*.3,y+h)
        c.lineTo(x+offset-step*.78,y+h)
        c.fill()
      }
      c.restore()
    }
    const barcode=(x:number,y:number,count:number)=>{
      c.fillStyle='#282823'
      for(let j=0;j<count;j++)c.fillRect(x+j*5,y,rng()*3+.9,42)
    }
    for(let i=0;i<8;i++) {
      c.save()
      c.translate(i%2*768,Math.floor(i/2)*384)
      if(i<4){
        c.fillStyle='#'+colors[i].toString(16)
        c.fillRect(0,0,768,384)
        c.fillStyle='#e1ddd0'
        c.font='900 105px Arial, sans-serif'
        c.fillText(owner[i],173,217,381)
        c.font='700 21px Arial, sans-serif'
        c.fillText(segment[i],180,256)
        c.font='bold 16px monospace'
        c.fillText('RFT '+(101032+i*317)+' 1',592,51)
        c.fillText('47G1',592,73)
        c.fillRect(176,123,357,5)
        c.save()
        c.transform(1,0,-.28,1,55,0)
        for(let n=0;n<3;n++)c.fillRect(76+25*n,136+n*16,17,97-n*16)
        c.restore()
        c.fillStyle='#262c2b'
        c.fillRect(604,220,98,62)
        c.fillStyle='#e4ddca'
        c.font='bold 11px monospace'
        for(const [j,t] of ['MAX  30480','TARE  2310','CAP   33.1'].entries())c.fillText(t,614,237+17*j)
        stripe(594,288,118,16,21)
      }else if(i===4) {
        c.fillStyle='#ece5cb'
        c.fillRect(0,0,768,384)
        c.fillStyle='#293030'
        c.fillRect(11,11,746,89)
        c.fillStyle='#f2eee2'
        c.font='900 63px Arial'
        c.fillText('ARC   /   SERVICE',36,81)
        c.fillStyle='#282b2d'
        c.font='bold 82px monospace'
        c.fillText('RF 07362 B',31,192)
        c.font='bold 44px monospace'
        c.fillText('SEAL  8307',33,255)
        barcode(33,303,117)
        stripe(641,105,104,265,105)
      }else if(i===5) {
        c.fillStyle='#222c30';c.fillRect(0,0,768,384)
        c.fillStyle='#e9e4d5'
        c.font='bold 58px monospace'
        c.fillText('RFU 017 523',56,90)
        c.font='bold 36px monospace'
        for(const [n,line] of ['PORT      CINDER','TYPE      ICE 07','STATUS    SEALED'].entries())c.fillText(line,64,157+n*53)
        stripe(45,313,675,44,89)
      }else if(i===6) {
        stripe(0,0,768,384,192)
        c.fillStyle='#111d22';c.fillRect(0,0,768,18);c.fillRect(0,366,768,18)
      }else{
        c.fillStyle='#e2ddc7';c.fillRect(0,0,768,384)
        c.fillStyle='#303539'
        for(const x of [217,525]) {
          c.beginPath()
          c.moveTo(x-118,174);c.lineTo(x,46);c.lineTo(x+118,174)
          c.lineTo(x+38,174);c.lineTo(x+38,303);c.lineTo(x-38,303);c.lineTo(x-38,174);c.fill()
        }
        c.fillRect(68,313,620,24)
      }
      c.restore()
    }
    for(let i=0;i<2600;i++){
      const x=rng()*1536,y=rng()*1536
      c.fillStyle=i%2?'rgba(42,29,15,.12)':'rgba(223,216,186,.088)'
      c.fillRect(x,y,rng()*5+.5,2+rng()**4*61)
    }
    for(let i=0;i<67000;i++){
      c.fillStyle=i%5?'rgba(54,36,21,.28)':'rgba(207,204,186,.45)'
      c.fillRect(1536*rng(),1536*rng(),.45+rng()*3,.49+rng()*2.9)
    }
    for(let j=0;j<2;j++){
      const y=j*384
      const stain=c.createLinearGradient(0,y,0,y+384)
      stain.addColorStop(0,'rgba(22,18,16,.5)')
      stain.addColorStop(.15,'rgba(16,16,10,.04)')
      stain.addColorStop(.78,'rgba(60,40,20,.04)')
      stain.addColorStop(1,'rgba(46,24,13,.59)')
      c.fillStyle=stain;c.fillRect(0,y,1536,384)
      for(let i=0;i<140;i++){
        const a=rng()*1536,h=rng()**3*158
        const drip=c.createLinearGradient(0,y,0,y+h)
        drip.addColorStop(0,'rgba(76,38,17,.62)')
        drip.addColorStop(1,'rgba(76,38,17,0)')
        c.fillStyle=drip;c.fillRect(a,y,rng()*7,h)
      }
    }
  })
}
function tile(g:T.BufferGeometry,n:number) {
  const a=g.attributes.uv
  for(let i=0;i<a.count;i++) {
    a.setXY(i,(n%2+.01+a.getX(i)*.98)*.5,1-(Math.floor(n/2)+.018+(1-a.getY(i))*.964)*.25)
  }
  return g
}
function corrugated(w:number,h:number) {
  const p:number[]=[],uv:number[]=[],ix:number[]=[]
  const gaps=Math.max(3,Math.round(w/.329))
  const profile=[[0,-.041],[.32,-.041],[.45,0],[.86,0],[1,-.041]]
  for(let i=0;i<gaps;i++){
    for(let k=1;k<profile.length;k++) {
      const off=p.length/3
      for(let j=k-1;j<=k;j++){
        const [u,d]=profile[j],t=(i+u)/gaps
        p.push(w*(t-.5),-h/2,d,w*(t-.5),h/2,d)
        uv.push(t,0,t,1)
      }
      ix.push(off,off+2,off+1,off+1,off+2,off+3)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

export class Freight {
  private decals=new Batch()
  private ambient:number[]=[]
  label(n:number,center:T.Vector3,w:number,h:number,yaw:number) {
    const g=tile(quad.clone(),n)
    this.decals.part(g,0xffffff,center.x,center.y,center.z,w,h,1,0,yaw)
    this.ambient.push(1,1,1,1)
  }
  face(n:number,center:T.Vector3,w:number,h:number,yaw:number) {
    const g=tile(corrugated(w,h),n)
    this.decals.part(g,0xffffff,center.x,center.y,center.z,1,1,1,0,yaw)
    // Preserve the groove shadows under indirect light and overcast skies.
    const pos=g.attributes.position
    for(let i=0;i<pos.count;i++) {
      const rise=pos.getZ(i)
      const bevel=g.attributes.normal.getZ(i)<.97
      this.ambient.push(rise<-.02?(bevel?.51:.592):bevel?.819:1)
    }
  }
  mount(scene:T.Scene){
    if(!this.ambient.length)return
    const m=this.decals.mesh(new T.MeshStandardMaterial({vertexColors:true,map:freightPaint(),roughness:.62,metalness:.17}))
    const rgb=m.geometry.attributes.color
    this.ambient.forEach((a,i)=>rgb.setXYZ(i,a,a,a))
    m.castShadow=false
    scene.add(m)
    this.decals=new Batch()
    this.ambient=[]
  }
}

// All placement is in the local long/short axes of the simulation box.
function fixture(b:Box) {
  const wide=b.w>=b.d
  const length=wide?b.w:b.d,depth=wide?b.d:b.w,yaw=wide?0:PI*.5
  const point=(x:number,y:number,z:number)=>new T.Vector3(b.x+(wide?x:z),b.y+y,b.z+(wide?z:-x))
  const box=(parts:Batch,c:number,x:number,y:number,z:number,w:number,h:number,d:number,roll=0)=>{
    const pt=point(x,y,z)
    parts.box(c,pt.x,pt.y,pt.z,w,h,d,0,yaw,roll)
  }
  return {length,depth,yaw,point,box}
}

function container(b:Box,detail:Batch,freight:Freight,fittings:Batch) {
  const {length:L,depth:D,box,point,yaw}=fixture(b)
  const {h}=b,n=Number(b.id)%4,paint=colors[n]
  const rail=0x394142
  box(detail,paint,0,h*.5,0,L-.126,h-.114,D-.113)
  for(const s of sides){
    const y=s>0?h-.064:.064
    box(detail,rail,0,y,0,L,.127,D)
    box(detail,paint,0,y,0,L-.086,.094,D+.004)
    freight.face(n,point(0,h*.5,s*(D/2-.006)),L-.19,h-.226,yaw+(s>0?0:PI))
    for(const d of sides) {
      const end=d*(L/2-.048),side=s*(D/2-.042)
      box(detail,paint,end,h*.5,side,.119,h,.118)
      for(const k of [.081,h-.081]){
        box(fittings,steel,end,k,side,.14,.157,.133)
        box(fittings,dark,end,k,side+s*.068,.061,.041,.007)
      }
      box(detail,paint,s*(L/2-.066),h*.5,d*(D/4-.037),.064,h-.202,D/2-.125)
      box(fittings,dark,s*(L/2-.031),h*.5,d*.024,.016,h-.223,.047)
      for(const height of [.27,h*.5,h-.27]) {
        box(fittings,silver,s*(L/2-.024),height,d*(D/2-.186),.047,.083,.242)
      }
      for(const u of [.183,.432,.755,.881]){
        box(fittings,paint,s*(L/2-.027),u*h,d*D*.25,.038,.092,D*.425)
        box(fittings,rail,s*(L/2-.025),u*h-.055,d*D*.25,.024,.016,D*.382)
      }
      for(const offset of [.109,.367]){
        const z=d*D*offset
        const q=point(s*(L/2+.012),h*.5,z)
        fittings.part(tube,silver,q.x,q.y,q.z,.043,h-.182,.043)
        for(const a of [.236,h*.567,h-.236])box(fittings,steel,s*(L/2-.012),a,z,.107,.099,.088)
        box(fittings,silver,s*(L/2+.022),.863,z-d*.108,.056,.042,.217)
        box(fittings,dark,s*(L/2+.054),.863,z-d*.155,.029,.055,.104)
      }
    }
    const end=point(s*(L/2+.006),h*.68,D*.249)
    freight.label(5,end,D*.205,D*.119,yaw+s*PI/2)
    for(let i=0;i<5;i++)box(fittings,dark,L*.39,h-.246-.039*i,s*(D/2+.013),.257,.017,.029)
    for(const r of [-1,1])box(detail,amber,L*.382*r,.076,s*(D/2+.009),.24,.044,.016)
  }
  for(let i=.23;i<L-.133;i+=.36)box(detail,paint,i-L/2,h-.015,0,.181,.043,D-.275)
}

function crate(b:Box,detail:Batch,freight:Freight,fittings:Batch) {
  const {length:L,depth:D,point,box,yaw}=fixture(b),{h}=b
  const shell=Number(b.id)%3?0x676853:0x5e6a6b
  const latch=h-.225
  box(detail,shell,0,h/2,0,L-.082,h-.124,D-.1)
  box(detail,dark,0,.067,0,L-.025,.135,D-.029)
  box(detail,dark,0,h-.112,0,L-.026,.157,D-.025)
  box(detail,shell,0,h-.066,0,L-.057,.117,D-.062)
  for(const s of sides) {
    box(detail,steel,s*(L/2-.046),h*.5,0,.092,h,D-.17)
    box(detail,steel,0,h-.07,s*(D/2-.027),L,.12,.054)
    box(detail,dark,0,h*.5,s*(D/2-.051),L-.21,.094,.018)
    box(detail,dark,s*.436,h*.5,0,.091,h,D+.006)
    box(detail,0x88734e,s*.436,h/2,0,.061,h+.009,D+.015)
    for(const t of sides){
      const z=t*(D/2-.056)
      box(detail,dark,s*(L/2-.073),h*.5,z,.146,h,.112)
      box(detail,steel,s*(L/2-.082),h*.5,z,.146,h-.26,.118)
      box(fittings,silver,s*.436,latch,z+t*.071,.12,.195,.027)
      box(fittings,steel,s*.436,latch,z+t*.091,.079,.139,.025)
      box(fittings,amber,s*.436,latch+.022,z+t*.106,.067,.038,.013)
    }
    for(let j=-1;j<=1;j++)box(fittings,dark,s*(L/2+.003),h-.244+j*.08,0,.021,.024,D*.49)
    box(fittings,dark,0,h-.274,s*(D/2-.032),.501,.118,.042)
    box(fittings,silver,0,h-.277,s*(D/2+.005),.336,.042,.041)
    for(const side of sides)box(fittings,steel,.184*side,h-.271,s*(D/2-.011),.067,.078,.073)
    freight.label(4,point(0,h*.273,s*(D/2-.043)),.342,.181,yaw+(s>0?0:PI))
    freight.label(7,point((L*.5+.004)*s,h*.286,-.394*s),.266,.157,yaw+s*PI/2)
  }
  for(let i=-1;i<=1;i++)box(detail,steel,0,h-.007,i*.365,.681,.021,.106)
  for(const end of sides){
    box(detail,dark,end*.669,h*.39,0,.295,.388,D-.91)
    box(detail,steel,end*.788,h*.39,0,.092,.298,D-.99)
    box(fittings,blackened,end*.836,h*.394,0,.016,.194,.355)
    box(fittings,silver,end*.852,h*.421,0,.025,.039,.308)
    for(const dir of sides){
      box(fittings,dark,end*.849,h*.413,dir*.143,.031,.081,.044)
    }
  }
}

function barrier(b:Box,structure:Batch,detail:Batch,freight:Freight) {
  const {length:L,depth:D,point,box,yaw}=fixture(b)
  const count=Math.max(1,Math.round(L/2.72)),span=L/count,h=b.h
  const profile=[
    [-D/2,0],[-D/2,.161],[-D*.316,.38],[-D*.316,h-.072],[-D*.24,h],
    [D*.24,h],[D*.316,h-.072],[D*.316,.38],[D/2,.161],[D/2,0]
  ]
  const shape=new T.Shape(profile.map(([z,y])=>new T.Vector2(-z,y)))
  const form=new T.ExtrudeGeometry(shape,{depth:span-.012,bevelEnabled:false}).rotateY(PI/2).translate(-span/2+.006,0,0)
  for(let i=0;i<count;i++){
    const x=(i+.5)*span-L*.5
    const center=point(x,0,0)
    structure.part(form,i%2?0xbeafa2:0xc2bcb0,center.x,center.y,center.z,1,1,1,0,yaw)
    for(const s of sides){
      const z=s*(D*.316+.003)
      freight.label(6,point(x,h-.186,z),span-.136,.165,yaw+(s>0?0:PI))
      for(const t of sides){
        box(detail,steel,x+span*.32*t,h-.444,z,.071,.071,.013)
        box(detail,dark,x+span*.32*t,h-.444,z+s*.008,.039,.043,.014)
        box(detail,amber,x+span*.43*t,h-.182,z+s*.008,.09,.07,.012)
      }
      box(detail,steel,x,.027,s*D*.496,span-.079,.055,.011)
    }
  }
}

export function siteBox(b:Box,structure:Batch,detail:Batch,freight:Freight,fittings:Batch) {
  if(b.kind==='crate')crate(b,detail,freight,fittings)
  if(b.kind==='cargo')container(b,detail,freight,fittings)
  if(b.kind==='fence')barrier(b,structure,detail,freight)
}

export function shutter(b:Box,material:T.Material) {
  const {w,h,d}=b
  const blinds=new Batch(),frame=new Batch()
  const pitch=(h-.099)/16
  blinds.box(dark,0,h/2,0,w-.083,h,d-.034)
  for(let i=0;i<16;i++){
    const y=.098+(i+.5)*pitch
    blinds.box(i===4||i===5?0x9b532a:0x566768,0,y,0,w-.081,pitch-.009,d-.014)
    blinds.box(i===4||i===5?0xc77231:0x718080,0,y+pitch*.343,0,w-.077,.016,d+.007)
  }
  blinds.box(amber,0,.053,0,w-.069,.079,d+.037)
  for(let i=.25;i<w-.17;i+=.235)blinds.box(dark,i-w/2,.054,0,.104,.05,d+.041,0,0,.39)
  for(const s of sides){
    frame.box(steel,s*(w/2-.018),h/2,0,.068,h,d+.061)
    frame.box(blackened,s*(w/2+.044),h/2,0,.057,h,d+.101)
    for(const t of sides){
      frame.box(amber,s*(w/2-.046),1.13,t*(d*.5+.076),.039,.72,.018)
      blinds.box(steel,.174*s,.813,t*d*.5,.052,.104,.072)
      blinds.box(dark,.149*s,.811,t*(d*.5+.027),.179,.052,.036)
      blinds.box(silver,0,.819,t*(d*.5+.04),.302,.022,.028)
      frame.box(blackened,s*(w/2+.083),1.201,t*(d*.5+.125),.123,.222,.053)
      frame.box(0x8bd9ac,s*(w/2+.083),1.242,t*(d*.5+.158),.085,.054,.023)
      frame.box(silver,s*(w/2+.083),1.161,t*(d*.5+.158),.06,.051,.021)
    }
  }
  frame.box(steel,0,h+.086,0,w+.197,.172,d+.139)
  frame.box(blackened,0,h+.031,0,w+.241,.058,d+.162)
  const m=blinds.mesh(material)
  m.position.copy(b)
  m.add(frame.mesh(material))
  const pos=m.geometry.attributes.position
  if(pos instanceof T.BufferAttribute)pos.setUsage(T.DynamicDrawUsage)
  m.userData={height:h,baseY:Float32Array.from({length:pos.count},(_,i)=>pos.getY(i)),travel:0}
  return m
}
export function slideShutter(m:T.Mesh,open:boolean,dt:number,eye:T.Vector3,distance:number) {
  m.visible=m.position.distanceTo(eye)<distance
  if(!m.visible)return
  const {height,baseY,halfWidth,baseX,travel}=m.userData
  const next=T.MathUtils.clamp(travel+(open?1:-1)*dt*3.91,0,1)
  if(next===travel)return
  // Residential panels slide sideways, commercial slats roll upwards.
  const pos=m.geometry.attributes.position
  if(baseX){
    for(let i=0;i<pos.count;i++){
      const x=baseX[i]
      pos.setX(i,Math.sign(x)*Math.min(halfWidth,Math.abs(x)+next*halfWidth))
    }
  }else for(let i=0;i<pos.count;i++)pos.setY(i,Math.min(height+.066,baseY[i]+next*(height+.066)))
  pos.needsUpdate=true
  m.geometry.setDrawRange(0,next===1?0:Infinity)
  m.userData.travel=next
}
