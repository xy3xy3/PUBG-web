import * as T from 'three'
import type {Player} from '@rift/game'
import type {Models} from './pilot.js'

const cells=13
const {sin,PI,abs}=Math
const {smoothstep}=T.MathUtils
const sides=[-1,1]
const rim=0x202d39,orange=0xff6422,pearl=0xf0e9d8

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
  private anchors:{at:T.Vector3;side:number}[]=[]
  private points:T.BufferAttribute
  private lines:T.LineSegments
  private point=new T.Vector3()
  constructor(lib:Models){
    this.sail=lib.wing()
    for(const side of sides){
      for(let i=0;i<=6;i++)for(const v of [.12,.81]){
        this.anchors.push({at:surface(side<0?i:cells-i,v,false),side})
      }
    }
    const g=new T.BufferGeometry()
    this.points=new T.BufferAttribute(new Float32Array(this.anchors.length*6),3).setUsage(T.DynamicDrawUsage)
    g.setAttribute('position',this.points)
    this.lines=new T.LineSegments(g,new T.LineBasicMaterial({color:0x292e32,transparent:true,opacity:.83}))
    this.lines.frustumCulled=false
    this.root.add(this.sail,this.lines)
  }
  update(p:Player){
    const open=p.deploy??1
    const wing=p.wing
    const bank=wing?.bank??0,swing=wing?.swing??0,trim=wing?.trim??0
    const spread=smoothstep(open,.07,1),rise=smoothstep(open,0,.7)
    this.root.visible=p.motion==='chute'&&open>.035
    if(!this.root.visible)return
    const sail=this.sail
    // Swing around the harness as the wing pitches, keeping the lines taut.
    const pitch=.37*trim*rise
    sail.position.set(.89*swing,1.64+3.84*rise*Math.cos(pitch)-.24*swing*swing,.26-3.84*sin(pitch))
    sail.scale.set(.04+.96*spread,.06+.94*spread,.14+.86*rise)
    sail.rotation.set(-pitch,.09*(bank-swing),-.34*bank-.068*swing,'YXZ')
    sail.updateMatrix()
    this.lines.visible=open>.14
    for(const [i,{at,side}] of this.anchors.entries()){
      const end=this.point.copy(at).applyMatrix4(sail.matrix)
      const pull=Math.max(0,side*bank)
      this.points.setXYZ(i*2,.332*side,1.43+rise*.427-.37*pull,-.179)
      this.points.setXYZ(i*2+1,end.x,end.y,end.z)
    }
    this.points.needsUpdate=true
  }
}
