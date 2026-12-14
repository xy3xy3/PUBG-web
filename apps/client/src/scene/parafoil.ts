import * as T from 'three'
import type {Player} from '@rift/game'
import type {Models} from './pilot.js'
import type {ChuteAttitude} from '../chuteAttitude.js'

const cells=13
const {sin,PI,abs}=Math
const {smoothstep}=T.MathUtils
const sides=[-1,1]
const rim=0x202d39,orange=0xff6422,pearl=0xf0e9d8
const pivot=.92,across=new T.Vector3(1,0,0)

// Bank in heading space around the harness, keeping the rig and pilot together.
export function placePilot(root:T.Group,p:Player,{turn,bank}:ChuteAttitude,approach=0,age=Infinity){
  // Let the knees begin to rise before the bank levels for touchdown.
  const roll=bank?-42*T.MathUtils.DEG2RAD*bank*(1-smoothstep(approach,.48,1)):0
  // When the lines load, feet trail briefly, swing past vertical once,
  // then settle. No impulse when first observing an already open canopy.
  const swing=age<2.4?-.4*Math.cos((age-.7)*PI/.68)*
    smoothstep(age,.42,1.05)*(1-smoothstep(age,1.38,2.4))*(1-approach):0
  root.rotation.set(swing,-p.yaw-turn,roll,'YZX')
  if(roll||swing){
    root.position.set(0,-pivot,0).applyQuaternion(root.quaternion).add(p)
    root.position.y+=pivot
  }else root.position.copy(p)
}

// The two skins meet at the trailing edge. Quilted cells share the same
// rib positions, including the suspension anchors along the lower skin.
function surface(u:number,v:number,top:boolean){
  const side=2*u/cells-1
  const x=3.62*side
  const z=(v-.5)*(2.64-.63*side*side)+.51*side*side
  const arch=.36-1.42*side*side
  const loft=Math.sqrt(1-v)*(.18+.14*Math.sqrt(Math.max(0,sin(v*PI))))
  const bulge=.72+.28*abs(sin(u*PI))
  return new T.Vector3(x,arch+.18*sin(PI*v)+(top?1:-.7)*loft*bulge,z)
}

export function fabric(){
  const pos:number[]=[],index:number[]=[],uv:number[]=[],colors:number[]=[]
  const segments=cells*8
  const steps=[0,.04,.1,.22,.34,.5,.65,.78,.84,.94,1]
  const layer=(segments+1)*steps.length
  for(const top of [true,false]){
    for(let j=0;j<steps.length;j++)for(let k=0;k<=segments;k++){
      const u=k/8,v=steps[j],side=abs(2*u/cells-1)
      const a=surface(u,v,top)
      pos.push(a.x,a.y,a.z)
      uv.push(u*.4,v)
      const color=side>.88||v>.93?rim:side>.65||v===.78||side<.09?orange:pearl
      const shade=(top?1:.86)*(k%8===0?.64:.95+.05*sin(u*PI*2))
      colors.push(...new T.Color(color).multiplyScalar(shade).toArray())
      if(k&&j){
        const i=(top?0:layer)+j*(segments+1)+k,b=i-segments-1
        if(top)index.push(b-1,i-1,b,i-1,i,b)
        else index.push(b-1,b,i-1,i-1,b,i)
      }
    }
  }
  for(let n=0;n<=segments;n+=8){
    for(let j=1;j<steps.length;j++){
      const i=j*(segments+1)+n,b=i-segments-1
      index.push(b,b+layer,i,i,b+layer,i+layer)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

export class Parafoil {
  root=new T.Group()
  private sail:T.Mesh
  private anchors:{at:T.Vector3;grip:T.Vector3}[]=[]
  private points:T.BufferAttribute
  private lines:T.LineSegments<T.BufferGeometry,T.LineBasicMaterial>
  private point=new T.Vector3()
  constructor(lib:Models,grips:readonly [T.Vector3,T.Vector3]){
    this.sail=lib.wing()
    for(const side of sides){
      for(let i=0;i<=6;i++)for(const v of [.12,.81]){
        this.anchors.push({at:surface(side<0?i:cells-i,v,false),grip:grips[side<0?0:1]})
      }
    }
    const g=new T.BufferGeometry()
    this.points=new T.BufferAttribute(new Float32Array(this.anchors.length*6),3).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',this.points)
    this.lines=new T.LineSegments(g,new T.LineBasicMaterial({color:0x292e32,transparent:true,opacity:.83}))
    this.lines.frustumCulled=false
    this.root.add(this.sail,this.lines)
  }
  // The sail belongs to Models; only the dynamic cords are per pilot.
  dispose(){
    this.lines.geometry.dispose()
    this.lines.material.dispose()
  }
  update(p:Player,swing=0){
    const open=p.deploy??1
    const trim=p.wing?.trim??0
    // First draw out the lines with the cells gathered. The arch fills
    // before the tips spread apart, independent of left/right steering.
    const rise=smoothstep(open,.19,.6),loft=smoothstep(open,.53,.7),spread=smoothstep(open,.58,.81)
    this.root.visible=p.motion==='chute'&&open>.16
    if(!this.root.visible)return
    const sail=this.sail
    // Bank is shared with the pilot. Only fore/aft trim moves the canopy locally.
    const pitch=.37*trim*rise
    sail.position.set(0,1.64+3.84*rise*Math.cos(pitch),.26-3.84*sin(pitch))
    sail.scale.set(.12+.08*rise+.8*spread,.12+.10*rise+.78*loft,.18+.19*rise+.63*spread)
    // Only the suspended body swings. Keep the fabric on its trim path
    // and draw each line back to its actual moving wrist below.
    if(swing){
      sail.position.y-=pivot
      sail.position.applyAxisAngle(across,-swing)
      sail.position.y+=pivot
    }
    sail.rotation.set(-pitch-swing,0,0,'YXZ')
    sail.updateMatrix()
    this.lines.visible=open>.27
    for(const [i,{at,grip}] of this.anchors.entries()){
      const end=this.point.copy(at).applyMatrix4(sail.matrix)
      this.points.setXYZ(i*2,grip.x,grip.y,grip.z)
      this.points.setXYZ(i*2+1,end.x,end.y,end.z)
    }
    this.points.needsUpdate=true
  }
}
