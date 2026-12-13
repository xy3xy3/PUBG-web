import * as T from 'three'
import type {State} from '@rift/game'
import {Batch,hoop,oval,quad,soft,tube,painted} from './geometry.js'
import {Fleet,loft,black,blue,iron,orange,bone,aluminium,sides,PI,sin,cos} from './fleet.js'

const engines=[4.02,8.14]
const axis=PI/2
const fuselage=0x899596
const safety=0xefa122

// Airfoil from rounded leading edge to a thin trailing edge, interpolated
// between stations on a swept, tapered wing.
function foil(a:number[],b:number[]) {
  const profile=[[-.5,.01],[-.461,.31],[-.335,.51],[-.142,.58],[.133,.441],[.31,.271],[.5,.033],[.5,-.019],[.14,-.163],[-.236,-.238],[-.41,-.19]]
  const points:number[]=[],uv:number[]=[],ix:number[]=[],n=profile.length
  for(const [x,y,z,w,h] of [a,b]) for(const [chord,rise] of profile){
    points.push(x,y+rise*h,z+chord*w)
    uv.push(x*.214,chord*w*.31)
  }
  for(let i=0;i<n;i++) {
    const j=(i+1)%n
    ix.push(i,j,i+n,j,j+n,i+n)
  }
  for(let i=1;i<n-1;i++)ix.push(0,i+1,i,n,n+i,n+i+1)
  if(b[0]<a[0])ix.reverse()
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(ix)
  g.computeVertexNormals()
  return g
}

function aircraft() {
  const b=new Batch()
  b.part(loft([[-10.91,.021,.022,-.53],[-10.72,.65,.53,-.48],[-10.18,1.19,.926,-.38],
    [-9.35,1.57,1.19,-.29],[-7.65,1.77,1.823,-.048],[-6.8,1.81,1.928],[-5.8,1.86,2.01],
    [3.3,1.86,2.01],[4.34,1.82,1.932,.062],[5.52,1.68,1.65,.31],[6.78,1.41,1.323,.576],
    [8,1.08,.941,.82],[10.3,.55,.458,1.22],[11.4,.083,.146,1.39],[11.6,.002,.002,1.398]],40),
    fuselage,0,0,0)
  b.part(loft([[-6.39,1.858,1.991],[-5.81,1.877,2.023]]),bone,0,0,0)
  b.part(loft([[2.1,1.869,2.016],[3.34,1.869,2.016]]),orange,0,0,0)
  b.part(loft([[3.43,1.87,2.02],[4.27,1.837,1.951,.056]]),bone,0,0,0)
  b.part(loft([[4.34,1.84,1.956,.061],[5.52,1.697,1.665,.321],[6.78,1.42,1.335,.582],
    [8,1.09,.95,.82],[10.34,.554,.466,1.222],[11.59,.005,.005,1.399]]),blue,0,0,0)
  b.part(oval,bone,0,1.469,-.38,5.1,1.46,7.29)
  b.part(oval,blue,0,-1.54,-1.7,2.53,1.124,11.02)
  b.part(soft,black,0,-.27,7.08,1.88,.092,4.36,-.335)
  b.part(soft,iron,0,-.33,7.09,1.46,.103,4.1,-.335)
  for(let i=0;i<10;i++)b.box(black,0,-.91+i*.124,5.37+i*.366,1.545,.044,.088,-.335)
  b.part(oval,black,0,.758,-8.915,3.13,1.43,2.115)
  b.part(oval,bone,0,1.18,-8.571,2.824,.62,2.19)
  b.beam(iron,[0,.441,-10],[0,1.45,-9.315],.085)
  b.part(soft,iron,0,2.31,.162,.088,.354,1.18,.34)
  b.part(soft,iron,0,2.141,-4.507,.061,.347,.383,.28)
  for(const s of sides) {
    for(let j=0;j<3;j++) {
      const a=(j+1)*.46
      b.beam(iron,[1.56*s*sin(a),.52,-8.915-1.043*cos(a)],[1.25*s*sin(a),1.34,-8.93-.82*cos(a)],.062)
    }
    // Twin canted fins and a high stabilizer keep the centreline exit unobstructed.
    b.part(foil([0,1.177,8.6,3.03,.51],[s*5.56,1.352,9.67,1.61,.21]),fuselage,0,0,0)
    b.part(foil([0,0,8.731,4.1,.49],[s*3.49,0,10.67,1.79,.237]),orange,s*3.29,1.2,0,0+1,1,1,0,0,s*1.32)
    b.part(foil([s*3.49,0,10.67,1.79,.237],[s*3.94,0,10.89,1.52,.14]),bone,s*3.29,1.2,0,1,1,1,0,0,s*1.32)
    b.part(foil([s*3.94,0,10.89,1.52,.14],[s*4.19,0,11,1.45,.104]),blue,s*3.29,1.2,0,1,1,1,0,0,s*1.32)
    b.beam(iron,[s*3.336,1.381,10.081],[s*4.221,5.224,11.22],.062)
    b.part(soft,blue,s*4.326,1.352,9.686,2.54,.129,.231,0,-s*.12)
    for(let i=0;i<9;i++){
      const z=-4.994+i*.767
      b.part(tube,iron,s*1.861,-.05,z,.352,.068,.352,0,0,axis)
      b.part(tube,0x102433,s*1.901,-.05,z,.257,.035,.257,0,0,axis)
    }
    b.part(soft,blue,s*1.826,.11,-2.18,.118,.058,7.737)
    b.part(oval,blue,s*1.681,-.921,-.467,1.28,1.55,9.13)
    b.part(soft,iron,s*1.762,-1.479,.35,.775,.33,5.14)
    b.part(soft,orange,s*2.25,-.822,-.322,.125,.14,3.77)
    for(let i=0;i<8;i++)b.part(soft,iron,s*2.29,-.93,-1.81+i*.37,.089,.393,.14,-.21)
    const wing=[
      [s*1.08,1.36,-.41,5.27,1.286],[s*4.15,1.391,-.302,4.664,1.11],[s*8.217,1.521,.027,3.822,.912],
      [s*10.872,1.78,.844,3.076,.584],[s*11.212,1.824,.956,2.981,.526],
      [s*12.415,1.93,1.266,2.628,.441],[s*13.85,2.071,1.71,2.161,.32],
      [s*14.012,2.235,1.824,1.94,.184],[s*14.421,3.318,2.402,.815,.149]
    ]
    const colors=[bone,bone,bone,blue,orange,bone,blue,orange]
    for(let j=0;j<colors.length;j++)b.part(foil(wing[j],wing[j+1]),colors[j],0,0,0)
    for(let j=0;j<6;j++){
      const [x,y,z,w,h]=wing[j], [X,Y,Z,W,H]=wing[j+1]
      for(const t of [-.46,.318]){
        const rise=t<0?.3:.263
        b.beam(iron,[x,y+rise*h,z+t*w],[X,Y+rise*H,Z+t*W],.042)
      }
    }
    for(const x of engines) {
      b.part(oval,blue,s*x,.82,-.677,1.738,2.09,6.87)
      b.part(loft([[-4.147,.005,.005],[-4.041,.369,.369],[-3.652,.613,.613],[-3.476,.815,.815],
        [-3.017,.905,.905],[-1.39,.823,.832],[.514,.633,.646],[1.934,.541,.471],[2.536,.436,.361]]),blue,s*x,.381,0)
      b.part(tube,iron,s*x,.381,-3.053,1.862,.25,1.862,axis)
      b.part(tube,orange,s*x,.381,-2.84,1.88,.181,1.88,axis)
      b.part(tube,black,s*x,.381,-3.557,1.635,.21,1.635,axis)
      b.part(oval,aluminium,s*x,.381,-3.917,.831,.831,1.104)
      b.part(tube,iron,s*x,.381,2.413,.841,.434,.841,axis)
      b.part(tube,black,s*x,.381,2.641,.721,.109,.721,axis)
    }
    for(let i=0;i<5;i++)b.part(oval,iron,s*(3+i*2.161),1.454+i*.073,1.871+i*.097,.169,.213,1.704)
  }
  return b
}
function propeller(){
  const b=new Batch()
  for(let j=0;j<6;j++){
    const a=PI*j/3
    b.part(soft,black,-sin(a)*1.055,cos(a)*1.055,0,.231,1.739,.085,0,0,a)
    b.part(soft,safety,-sin(a)*1.83,cos(a)*1.83,0,.237,.09,.094,0,0,a)
  }
  return b
}
export class Transport{
  private group=new T.Group()
  private props:T.Mesh[]=[]
  private lens:T.Mesh
  constructor(scene:T.Scene,fleet:Fleet){
    scene.add(this.group)
    this.group.add(fleet.get('aircraft',aircraft))
    this.group.add(fleet.get('crest',()=>new Batch()
      .part(quad,bone,.01,2.026,2.673,2.26,.54,1,-axis,0,0)
      .part(quad,bone,-3.84,3.111,9.762,1.82,.499,1,.23,-axis,-.367),fleet.stencil))
    const spin=new T.MeshBasicMaterial({map:painted(192,192,c=>{
      for(let i=20;i<95;i++){
        c.strokeStyle=i>88?'rgba(254,163,26,.19)':'rgba(27,26,24,.15)'
        c.beginPath();c.arc(96,96,i,0,2*PI);c.stroke()
      }
    }),transparent:true,depthWrite:false,side:T.DoubleSide})
    const lights=new Batch()
    for(const s of sides){
      lights.part(oval,s>0?0x5dffae:0xff3d17,s*14.398,3.32,2.4,.188,.146,.287)
      for(const x of engines){
        const m=fleet.get('prop',propeller,fleet.rubber)
        m.position.set(s*x,.381,-3.804)
        const blur=new T.Mesh(new T.PlaneGeometry(3.96,3.96),spin)
        blur.position.copy(m.position)
        this.group.add(m,blur)
        this.props.push(m)
      }
    }
    this.lens=lights.mesh(fleet.lamps)
    this.group.add(this.lens)
  }
  update(s:State) {
    this.group.visible=s.players.some(p=>p.motion==='plane')
    if(!this.group.visible)return
    this.group.position.copy(s.plane)
    this.group.rotation.set(.013*sin(s.time),-s.flight.yaw,.044*sin(s.time*.71),'YXZ')
    for(const prop of this.props) prop.rotation.z=s.time*18.6
    this.lens.visible=s.time%1.48<.44
  }
}
