import * as T from 'three'
import {mapId,world,type Box,type Effect,type State} from '@rift/game'
import {painted,quad,random,Tau} from './geometry.js'

function crater(){
  const rng=random(8223)
  return painted(96,96,c=>{
    c.translate(48,48)
    const ring=(radius:number,noise:number,color:string|CanvasGradient)=>{
      c.beginPath()
      for(let j=0;j<48;j++){
        const a=j*Tau/48,r=radius+(rng()-.5)*noise
        c.lineTo(Math.cos(a)*r,Math.sin(a)*r)
      }
      c.closePath()
      c.fillStyle=color
      c.fill()
    }
    const smoke=c.createRadialGradient(0,0,9,0,0,48)
    smoke.addColorStop(0,'#100f0de0')
    smoke.addColorStop(1,'#2b231900')
    ring(47,2,smoke)
    const rim=c.createLinearGradient(0,-30,0,30)
    rim.addColorStop(0,'#625d58')
    rim.addColorStop(1,'#f6ead7')
    ring(29,16,rim)
    for(let j=0;j<25;j++){
      c.rotate(rng()*Tau)
      c.fillStyle=j%3?'#332e29a0':'#e4dbc4bf'
      c.fillRect(23+rng()*12,0,2+rng()*6,1+rng()*3)
    }
    ring(23,9,'#302826')
    ring(18,5,'#0d0c0b')
  })
}

const surfaces=new Set(['wall','sill','roof','deck','fence','door','crate','cargo'])
const forward=new T.Vector3(0,0,1)
type Mark={matrix:T.Matrix4;door?:string;time:number}

// The collision box supplies the face. The visible concrete barrier is
// recessed from its collision box, and shutter ridges sit slightly proud.
function place(e:Effect,b:Box):Mark|undefined{
  if(!surfaces.has(b.kind))return
  const dx=e.x-b.x,dy=e.y-b.y-b.h*.5,dz=e.z-b.z
  const gap=[b.w*.5-Math.abs(dx),b.h*.5-Math.abs(dy),b.d*.5-Math.abs(dz)]
  const face=gap.indexOf(Math.min(...gap))
  if(Math.abs(gap[face])>.001)return
  const normal=new T.Vector3()
  normal.setComponent(face,Math.sign([dx,dy,dz][face]))
  // Reduce the footprint at edges so chips don't hang over an opening.
  const radius=Math.min(.082,gap[(face+1)%3],gap[(face+2)%3])
  if(radius<.003)return
  let lift=.004
  if(b.kind==='fence'&&face===(b.w>b.d?2:0)&&e.y-b.y>.38)lift-=.184*Math.min(b.w,b.d)
  if(b.kind==='wall'&&e.y-b.y<.86)lift+=.014
  if(b.kind==='door'||b.kind==='crate'||b.kind==='cargo')lift+=.007
  const center=new T.Vector3().copy(e).addScaledVector(normal,lift)
  const rotation=new T.Quaternion().setFromUnitVectors(forward,normal)
  rotation.multiply(new T.Quaternion().setFromAxisAngle(forward,Math.sin(e.id*1.8)*.91))
  const scale=radius*(1.85+.15*Math.sin(e.id*2.73))
  const matrix=new T.Matrix4().compose(center,rotation,new T.Vector3(scale,scale,1))
  return {matrix,door:b.kind==='door'?b.id:undefined,time:e.time}
}

const capacity=768
export class ImpactMarks {
  readonly mesh:T.InstancedMesh
  private marks:Mark[]=[]
  private cursor=0
  private match=''
  private open=new Set<string>()
  constructor(map:T.Texture=crater()){
    const material=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,
      polygonOffsetFactor:-1,polygonOffsetUnits:-1})
    this.mesh=new T.InstancedMesh(quad,material,capacity)
    this.mesh.name='Impact marks'
    this.mesh.count=0
    this.mesh.frustumCulled=false
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  }
  update(s:State){
    let dirty=false
    if(this.match!==s.matchId){
      this.match=s.matchId
      this.cursor=0
      this.marks=[]
      this.open.clear()
      dirty=true
    }
    // Retain marks beyond the short network event window. Only upload a
    // new instance buffer on additions, expiration, or shutter movement.
    const training=s.config.mode==='training'
    if(!training){
      while(this.marks.length&&this.marks[0].time<s.time-90){
        this.marks.shift()
        dirty=true
      }
    }
    if(s.events.length&&s.events[s.events.length-1].id>this.cursor){
      const boxes=world(mapId(s.config)).boxes
      for(const e of s.events){
        if(e.id<=this.cursor)continue
        this.cursor=e.id
        if(e.kind!=='impact'||e.surface===undefined||e.target)continue
        const box=boxes[Number(e.surface)]
        if(!box||box.id!==e.surface)continue
        const mark=place(e,box)
        if(!mark)continue
        this.marks.push(mark)
        if(this.marks.length>(training?capacity:256))this.marks.shift()
        dirty=true
      }
    }
    for(const m of this.marks)if(m.door&&this.open.has(m.door)!==!!s.doors[m.door]){
      if(s.doors[m.door])this.open.add(m.door)
      else this.open.delete(m.door)
      dirty=true
    }
    if(!dirty)return
    this.mesh.count=0
    for(const m of this.marks)if(!m.door||!this.open.has(m.door))this.mesh.setMatrixAt(this.mesh.count++,m.matrix)
    this.mesh.instanceMatrix.needsUpdate=true
  }
}
