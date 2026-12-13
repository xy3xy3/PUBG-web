import * as T from 'three'
import {architecture,world,type Box,type Building} from '@rift/game'
import {Batch,painted,quad,random,tube,wear} from './geometry.js'
const {sin,cos,PI,abs}=Math
const sides=[-1,1]
const iron=0x435158, black=0x25282b, rust=0x9c4b32, amber=0xf8ae23, red=0xbe3e21, linen=0xe7e4ca
const zinc=0x95a5a3, blue=0x2a7578
const pipe=new T.CylinderGeometry(.5,.5,1,24)
const collar=new T.TorusGeometry(.5,.012,5,28).rotateX(PI/2)

const legends=['FOUNDRY','POWER  04','A   01','B   02','INTAKE','CONDENSER','AUX  03','RECOVERY']
function enamel() {
  const rng=random(843)
  const map=painted(1024,1024,c=>{
    c.textAlign='center'
    for(const [i,text] of legends.entries()){
      const x=512*(i%2), y=256*Math.floor(i/2)
      c.fillStyle=['#b34322','#2b3537','#235856','#ac3920'][i%4]
      c.fillRect(x,y,512,256)
      c.fillStyle='#eee6d4'
      c.font='900 121px Arial,sans-serif'
      c.fillText(text,x+256,y+172,459)
      c.fillRect(x+21,y+26,470,7)
      c.fillRect(x+21,y+218,470,7)
    }
    c.fillStyle='rgba(52,31,20,.32)'
    for(let n=0;n<14000;n++)c.fillRect(rng()*1024,rng()*1024,rng()*6,rng()*2)
  })
  return new T.MeshLambertMaterial({map,vertexColors:true})
}
function label(b:Batch,n:number,x:number,y:number,z:number,w:number,h:number,yaw=0){
  const decal=quad.clone(),uv=decal.attributes.uv
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(n%2+.01+.98*uv.getX(i))/2,1-(Math.floor(n/2)+.01+.98*(1-uv.getY(i)))/4)
  }
  b.part(decal,0xffffff,x,y,z,w,h,1,0,yaw)
  decal.dispose()
}

function decking(){
  const tex=painted(256,256,c=>{
    c.fillStyle='#a9afb0'
    c.fillRect(0,0,256,256)
    for(let x=0;x<256;x+=16) for(let y=0;y<256;y+=16){
      c.save()
      c.translate(x+8,y+8)
      c.rotate(((x+y)%32?1:-1)*PI/4)
      c.fillStyle='#4f5450'
      c.fillRect(-5,0,13,4)
      c.fillStyle='#e9e9df'
      c.fillRect(-6,-1,12,3)
      c.restore()
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return new T.MeshStandardMaterial({vertexColors:true,map:tex,bumpMap:tex,bumpScale:.008,roughness:.54,metalness:.24})
}

// Neighboring skyline structures are beyond the match perimeter. Within the
// yard every substantial surface comes from a simulation box or building.
class Works {
  metal=new Batch()
  deck=new Batch()
  concrete=new Batch()
  lights=new Batch()
  signs=new Batch()
  beacons=new Batch()
  distant=new Batch()
  near=new Batch()
  vents:T.Vector3[]=[]
  fans:T.Vector3[]=[]

  bridge(b:Box) {
    const {x,y,z,w,d,h,kind}=b
    const m=this.metal,top=y+h
    if(kind==='post') {
      m.box(iron,x,y+h/2,z,w,h,d*.45)
      for(const s of sides)m.box(amber,x,y+h/2,z+s*(d/2-.04),w,h,.08)
      for(const k of [.15,h-.15])m.box(black,x,y+k,z,w+.062,.29,d+.062)
    }else if(kind==='gantry'){
      this.deck.box(zinc,x,top-.044,z,w,.088,d)
      m.box(iron,x,y+.092,z,w,.184,d)
      for(let i=-9;i<=9;i+=2){
        m.box(black,i,y+.029,z,.183,.11,d+.043)
        if(i%3===0)this.lights.box(0xffdb7c,i,y-.053,z,.192,.049,1.25)
      }
      for(const side of sides) {
        m.box(amber,x,top-.019,side*1.473,w,.049,.087)
        m.box(rust,x,y+.13,side*1.794,w,.178,.039)
        for(const i of [-6,-2,2,6])m.box(iron,i,top-.01,z,.034,.032,d)
      }
    }else if(kind==='rail'){
      m.box(iron,x,y+.43,z,w,.825,d*.72)
      m.box(amber,x,y+.957,z,w,.116,d)
      for(let i=-4;i<=4;i++){
        m.box(black,x+i,y+h/2,z,.113,h,d)
        if(i<4)m.box(zinc,x+i+.5,y+.415,z,.077,1.139,d*.87,0,0,i%2?.889:-.889)
      }
      const f=Math.sign(z)
      label(this.signs,x*f<0?0:6,x,y+.452,z+f*(d*.5+.01),2.6,.743,f===1?0:PI)
      for(const i of [-1,1])this.lights.box(0xffb43b,x+3.57*i,y+.714,z,.396,.076,d+.017)
    }else if(kind==='stair'){
      const dir=Math.sign(x)
      this.concrete.box(0x989891,x,y+h/2,z,w,h,d-.08)
      this.deck.box(zinc,x,top-.021,z,w,.045,d)
      m.box(amber,x+dir*(w/2-.051),top-.025,z,.108,.066,d)
      for(const s of sides){
        m.box(rust,x,y+h/2,z+s*(d/2-.034),w-.03,h,.104)
        m.box(black,x,top-.14,z+s*(d/2-.037),w,.09,.141)
      }
    }
  }

  chimney(b:Box) {
    const {x,y,z,h,w,d}=b, m=this.metal
    this.concrete.box(0x9d9790,x,y+1.57,z,w,3.14,d)
    m.box(iron,x,y+3.04,z,w+.14,.29,d+.14)
    for(const f of sides){
      for(let i=0;i<8;i++)m.box(iron,x,y+.61+i*.24,z+f*(d/2+.011),1.972,.108,.103)
      m.box(black,x+f*1.336,y+1.41,z,.128,2.81,.744)
      m.box(amber,x+f*1.401,y+1.98,z,.045,.487,.706)
    }
    const wall=(j:number)=>2.71-.113*j
    for(let i=0;i<9;i++){
      const height=(h-3)/9
      const level=new T.CylinderGeometry(wall(i+1)/2,wall(i)/2,height,28)
      m.part(level,i===0?iron:i%2?linen:red,x,y+3+(i+.5)*height,z)
      m.part(collar,black,x,y+3+i*height,z,wall(i),2,wall(i))
      level.dispose()
    }
    m.part(pipe,black,x,y+h-.036,z,1.777,.119,1.777)
    for(const k of [9,18,25]){
      m.part(pipe,iron,x,y+k,z,3.461,.167,3.461)
      for(const r of [.533,1.01])m.part(collar,amber,x,y+k+r,z,3.38,2.671,3.38)
      for(let j=0;j<10;j++){
        const a=j*PI/5
        m.box(iron,x+1.68*sin(a),y+k+.514,z+1.68*cos(a),.058,1.04,.069)
      }
    }
    for(const s of sides){
      m.box(black,x+s*.295,y+h/2,z+1.386,.058,h,.081)
      this.beacons.part(tube,0xff4312,x+s*.849,y+h+.12,z,.143,.195,.143)
    }
    for(let i=0;i<h;i+=.41)m.box(zinc,x,y+i,z+1.386,.574,.034,.071)
    this.vents.push(new T.Vector3(x,y+h,z))
  }

  tank(b:Box) {
    const {x,y,z,h,w,d}=b
    const m=this.metal
    this.concrete.box(0x9a9891,x,y+.325,z,w,.65,d)
    m.box(black,x,y+.692,z,w,.126,d)
    // Radius-limited corners retain the tank's square lower footprint.
    const shell=new T.CylinderGeometry(1,1,1,32)
    const p=shell.attributes.position
    for(let i=0;i<p.count;i++) {
      const u=p.getX(i),v=p.getZ(i)
      p.setXYZ(i,.494*Math.sign(u)*Math.abs(u)**.41,p.getY(i),.494*Math.sign(v)*Math.abs(v)**.41)
    }
    shell.computeVertexNormals()
    m.part(shell,blue,x,y+h*.5,z,w,h-.167,d)
    for(const r of [.86,1.027,h-1.26,h-.238]){
      m.part(shell,iron,x,y+r,z,w+.046,.115,d+.046)
    }
    m.part(shell,zinc,x,y+h-.093,z,w,.17,d)
    m.part(shell,linen,x,y+h-1.79,z,w+.025,.812,d+.025)
    shell.dispose()
    for(const s of sides) {
      const u=x+s*2.29
      m.part(tube,amber,u,y+h/2,z-1.54,.208,h,.208)
      for(let j=0;j<4;j++)m.part(tube,iron,u,y+1.1+j*1.17,z-1.54,.237,.107,.237)
      m.box(black,x+s*1.535,y+h/2,z+2.147,.096,h,.115)
      label(this.signs,x>0?3:2,x,y+h-1.79,z+s*2.391,1.721,.735,s>0?0:PI)
      label(this.signs,5,x+s*2.398,y+h-1.795,z,1.928,.741,s*PI/2)
      for(const dir of sides){
        this.near.box(iron,x+s*1.866,y+1.491,z+dir*1.92,.312,1.97,.312)
        this.near.part(tube,zinc,x+s*1.9,y+2.37,z+dir*1.88,.304,.213,.304,0,0,PI/2)
      }
    }
    m.part(pipe,black,x,y+h,z,3.48,.086,3.48)
    m.part(collar,zinc,x,y+h+.057,z,3.45,4.41,3.45)
    this.fans.push(new T.Vector3(x,y+h+.058,z))
    for(let i=-4;i<=4;i++)this.near.box(iron,x+.363*i,y+h+.121,z,.037,.043,2*Math.sqrt(2.72-(.363*i)**2))
  }

  building(plan:Building) {
    const {x,y,z,w,d,h,front,levels}=plan
    const m=this.near,top=y+h*levels
    const face=z+front*d*.5
    const exteriorSign=levels===2 ? 1 : x===0 ? 0 : 7
    label(this.signs,exteriorSign,x,top+.742,face+front*.047,5.13,1.182,front===1?0:PI)
    m.box(iron,x,top+.743,face,5.26,1.311,.081)
    for(const side of sides) {
      const u=x+side*(w*.5-.806)
      m.box(rust,u,y+(top-y)*.5,face+front*.204,.345,top-y,.197)
      m.box(amber,u,y+1.209,face+front*.318,.334,.757,.034)
      m.box(iron,x+side*2.156,top+.375,face-.19*front,.133,.966,.264)
      this.lights.box(0xffd084,u,top-.617,face+front*.339,.231,.121,.14)
      for(let level=0;level<levels;level++){
        const yy=y+h*level
        const wall=x+side*(w*.5-.431)
        m.box(iron,wall,yy+h-.73,z,.239,.081,d-.398)
        for(let j=0;j<5;j++){
          m.box(blue,wall,yy+h-.63-j*.146,z,.074,.098,d-.454)
        }
        m.box(black,wall,yy+h-.74,z+.5,.295,.795,.073)
        this.lights.box(0xffe8ba,x+side*w*.205,yy+h-.504,z,1.37,.068,.239)
      }
    }
    const rear=z-front*(d*.5-.37)
    for(const side of sides){
      const u=x+side*(w/2-2.2)
      m.box(iron,u,y+1.429,rear,2.35,1.794,.172)
      for(let i=0;i<5;i++) {
        const v=u-.873+i*.435
        m.box(0x6a7673,v,y+1.431,rear+front*.116,.407,1.707,.05)
        this.lights.box(i%2?0x8becdd:0xff9754,v,y+1.911,rear+front*.154,.29,.105,.046)
        for(let j=0;j<4;j++)m.box(black,v,y+.815+j*.175,rear+front*.157,.23,.073,.045)
      }
    }
    // Cable trays and machinery over the rear roofline.
    for(let i=0;i<3;i++){
      m.box(iron,x+w*.14,top+.717,rear-front*(i*1.65+1),w*.51,1.018,1.483)
      for(let j=0;j<6;j++)m.box(zinc,x+w*.14,top+.421+j*.129,rear-front*(i*1.65+1),w*.515,.053,1.51)
    }
  }

  perimeter(){
    const m=this.distant
    for(const side of sides){
      // Flared charging towers and a stack bank behind the eastern and western ridges.
      for(const [xx,z,scale] of [[81,8,1.12],[103,-15,.97],[81,-38,.82]]) {
        const x=side*xx
        const profile:number[][]=[[0,13],[3,12],[9,9],[17,7.33],[24,6.66],[29,6.46],[33,6.63],[35,6.91]]
        const geo=new T.LatheGeometry(profile.map(([h,r])=>new T.Vector2(r,h)),40)
        const uv=geo.attributes.uv
        for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*8,uv.getY(i)*5)
        this.concrete.part(geo,0xaca8a2,x,6,z,scale,scale,scale)
        geo.dispose()
        for(const k of [33,35])m.part(collar,iron,x,6+k*scale,z,scale*13.8,12,scale*13.8)
        m.part(pipe,black,x,6+34.9*scale,z,scale*13.71,.11,scale*13.71)
        this.vents.push(new T.Vector3(x,6+35*scale,z))
      }
      for(let i=0;i<6;i++){
        const x=side*(7+i*8)
        const h=i%2?18:12
        m.part(pipe,i%2?blue:zinc,x,9+h*.5,-72,6.72,h,6.72)
        m.part(pipe,iron,x,9+h,-72,6.82,.286,6.82)
        for(let z=0;z<4;z++)m.part(collar,iron,x,10+z*h/4,-72,6.76,5.14,6.76)
      }
      // Suspended heat lines and the cable truss above the yard.
      for(const line of [-1,1]){
        const z=line*63
        for(let i=0;i<6;i++){
          const x=side*(i*11+5.5)
          m.box(iron,x,11,z,1.07,21,1.19)
          for(const y of [20,22])m.box(iron,x,y,z,11.04,.189,2.221)
          for(let j=-2;j<=2;j++)m.box(rust,x+j*2.2,21,z-line*1.03,.167,3.01,.11,0,0,j%2?.831:-.831)
        }
        m.part(tube,line===1?red:blue,side*33,21,z,1.54,66,1.54,0,0,PI/2)
        m.part(tube,zinc,side*33,22.7,z,.84,66,.84,0,0,PI/2)
      }
      const x=side*64
      for(const f of sides){
        m.box(iron,x,11,f*60.5,3.63,21.15,5.4)
        m.box(rust,x,21.42,f*60.5,4.23,.52,5.83)
      }
      for(let j=-4;j<=4;j++) {
        const z=j*13
        m.box(iron,x,11,z,.83,19,.88)
        for(const k of [-1,1]) {
          m.box(iron,x+k*.98,19.76,z,.178,.155,13.3)
          m.box(iron,x+k*.98,21.642,z,.157,.153,13.3)
          for(let n=0;n<5;n++)m.box(rust,x+k*.984,20.72,z+2.59*(n-2),.144,3.162,.142,n%2?.943:-.943)
        }
      }
      m.part(tube,red,x,20.66,0,1.51,117,1.51,PI/2)
    }
  }
}

function vapor(){
  return painted(128,128,c=>{
    const rng=random(881)
    for(let i=0;i<85;i++) {
      const a=rng()*2*PI,r=rng()*36
      const x=64+sin(a)*r,y=64+cos(a)*r
      const puff=c.createRadialGradient(x,y,1,x,y,9+18*rng())
      puff.addColorStop(0,'rgba(248,247,242,.51)')
      puff.addColorStop(1,'rgba(209,213,209,0)')
      c.fillStyle=puff;c.fillRect(0,0,128,128)
    }
  })
}
export class Foundry {
  private steam:T.InstancedMesh
  private fans:T.InstancedMesh
  private lights:T.Mesh
  private markers:T.Vector3[]
  private vents:T.Vector3[]
  private close:T.Mesh
  private fill=new T.PointLight(0xffedc1,0,9,1.52)
  private transform=new T.Object3D()
  constructor(scene:T.Scene,structure:T.Material){
    const works=new Works()
    const metal=new T.MeshStandardMaterial({map:wear(),vertexColors:true,roughness:.56,metalness:.21})
    const lamps=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false})
    for(const b of world('foundry').boxes) {
      if(b.kind==='stack')works.chimney(b)
      if(b.kind==='vat')works.tank(b)
      if(['rail','gantry','stair','post'].includes(b.kind))works.bridge(b)
      if(b.kind==='cargo'&&abs(b.x)===39) {
        const dir=Math.sign(b.x)
        label(works.signs,dir>0?3:2,b.x+dir*(b.w*.5+.041),b.y+1.73,b.z,2.287,.933,dir*PI/2)
        for(const s of sides){
          works.metal.box(black,b.x,b.y+b.h+.174,b.z+s*1.869,.34,.39,.472)
          works.lights.box(0xffba3e,b.x,b.y+b.h+.398,b.z+s*1.869,.332,.141,.409)
        }
      }
    }
    for(const plan of architecture('foundry'))works.building(plan)
    works.perimeter()
    this.close=works.near.mesh(metal)
    this.close.castShadow=false
    this.lights=works.beacons.mesh(lamps)
    const skyline=works.distant.mesh(metal)
    skyline.castShadow=false
    const labels=works.signs.mesh(enamel())
    labels.castShadow=false
    scene.add(works.metal.mesh(metal),works.concrete.mesh(structure),works.deck.mesh(decking()),labels,
      works.lights.mesh(lamps),this.lights,skyline,this.close,this.fill)

    this.vents=works.vents
    this.steam=new T.InstancedMesh(quad,new T.MeshBasicMaterial({
      map:vapor(),transparent:true,depthWrite:false,opacity:.29,side:T.DoubleSide
    }),this.vents.length*13)
    this.steam.frustumCulled=false
    this.markers=works.fans
    const blade=new Batch().part(tube,zinc,0,0,0,.431,.081,.431)
    for(let i=0;i<8;i++){
      const a=i*PI/4
      blade.box(iron,.868*sin(a),0,.868*cos(a),.436,.026,1.43,0,a-.21)
    }
    this.fans=new T.InstancedMesh(blade.mesh(metal).geometry,metal,this.markers.length)
    this.fans.frustumCulled=false
    scene.add(this.steam,this.fans)
  }

  animate(eye:T.Vector3,time:number) {
    const obj=this.transform
    // A single recycled fill light keeps the room cost independent of the number of fixtures.
    this.fill.intensity=0
    for(const plan of architecture('foundry')){
      const dx=abs(eye.x-plan.x)-plan.w*.5,dz=abs(eye.z-plan.z)-plan.d*.5
      const fade=Math.max(dx,dz,eye.y-plan.y-plan.levels*plan.h)
      if(fade>1.3) continue
      const level=T.MathUtils.clamp(Math.floor((eye.y-plan.y)/plan.h),0,plan.levels-1)
      this.fill.position.set(plan.x,plan.y+(level+1)*plan.h-.813,plan.z)
      this.fill.intensity=14*(1-T.MathUtils.smoothstep(fade,-1.3,1.3))
    }
    this.close.visible=abs(eye.x)<63
    this.lights.visible=cos(time*4.9)>.16
    for(const [i,pt] of this.markers.entries()){
      obj.position.copy(pt)
      obj.rotation.set(0,time*3.731+i,0)
      obj.scale.setScalar(1)
      obj.updateMatrix()
      this.fans.setMatrixAt(i,obj.matrix)
    }
    this.fans.instanceMatrix.needsUpdate=true
    let n=0
    for(const [i,pt] of this.vents.entries()){
      const far=abs(pt.x)>60
      for(let j=0;j<13;j++){
        const t=((time*.13+10+(j+i*.37)/13)%1)
        const size=far?13:3.1
        const s=size*(.6+2.91*t)*(.83+.21*sin(i*13+j))*Math.min(1,(1-t)*4)
        obj.position.copy(pt)
        obj.position.x+=(far?24:10)*t*t+sin(j*24)*t*3
        obj.position.y+=(far?17:12)*t
        obj.position.z+=cos(j*18)*t*3
        obj.scale.set(s,s,1)
        obj.lookAt(eye)
        obj.rotateZ(time*.17+j*2.39)
        obj.updateMatrix()
        this.steam.setMatrixAt(n++,obj.matrix)
      }
    }
    this.steam.instanceMatrix.needsUpdate=true
  }
}
