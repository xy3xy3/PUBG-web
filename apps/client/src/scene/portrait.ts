import * as T from 'three'
import {Batch} from './geometry.js'

// The head socket, not the crown, is the origin. Sculpt in mm: height,
// half-width, front depth, back depth. The camera looks along negative Z.
// Both cuts sit inside the same head-clearance envelope, even with hair.
const skull=[
  [116,3,1,15],[111,36,37,53],[102,53,55,75],[89,66,70,90],[73,75,81,100],
  [50,80,89,106],[29,81,92,108],[16,80,94,109],[9,79,95,109],[3,78,93,108],
  [-4,78,89,107],[-11,78,89,105],[-19,78,92,102],[-28,77,93,98],
  [-36,75,91,91],[-42,73,90,86],[-50,71,90,78],[-57,69,91,69],
  [-64,67,90,61],[-70,65,86,50],[-77,62,85,38],[-86,54,86,20],
  [-96,42,81,-6],[-103,29,72,-27],[-107,13,59,-39],[-108,2,50,-45]
]
const {PI,abs,cos,sin,exp,min,max}=Math
const {smoothstep,lerp,clamp}=T.MathUtils
const bell=(x:number,y:number)=>exp(-x*x-y*y)
type Point=[number,number,number]
const rgb=(c:number)=>new T.Color(c)

// Vertex-colour patches are welded into one rigid draw. No face textures,
// added lights, blend shapes, tick-time grooming or per-player materials.
class Portrait extends Batch {
  constructor(private female:boolean,private near:boolean){super()}
  override mesh<M extends T.Material>(mat:M){
    const {female,near}=this
    const vertices:number[]=[],colors:number[]=[],indices:number[]=[],uv:number[]=[]
    const skin=rgb(female?0xc99575:0xb28162),flush=rgb(female?0xc0735f:0xa7604a)
    const hair=rgb(female?0x39281f:0x2b231e),brow=rgb(female?0x443129:0x342822)
    const lip=rgb(female?0xa95c53:0x955244)
    // A patch can flip its winding independently, for mirrored features.
    function grid(n:number,m:number,point:(u:number,v:number)=>[Point,T.Color],reverse=false){
      const offset=vertices.length/3
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const [[x,y,z],c]=point(i/n,j/m)
        vertices.push(x*.001,y*.001,z*.001)
        colors.push(c.r,c.g,c.b)
        uv.push(.5,.5) // Reuse the matte material without projecting fabric onto skin.
        if(i&&j){
          const a=offset+(j-1)*(n+1)+i-1,b=a+1,d=a+n+1,e=d+1
          if(reverse)indices.push(a,d,b,b,d,e)
          else indices.push(a,b,d,b,e,d)
        }
      }
    }
    function profile(y:number){
      let i=0
      while(i<skull.length-2&&y<skull[i+1][0])i++
      const a=skull[i],b=skull[i+1],t=clamp((y-a[0])/(b[0]-a[0]),0,1)
      const jaw=smoothstep(-y,24,87)
      const w=lerp(a[1],b[1],t)*(female?.963-.118*jaw:1)
      const front=lerp(a[2],b[2],t)-(female?3*jaw:0)
      const back=lerp(a[3],b[3],t)
      return {w,front,back,center:(back-front)*.5}
    }
    // A continuous cheek, socket, nasal bridge and chin, rather than
    // floating primitives. All small features sample this same surface.
    function skinZ(x:number,y:number){
      const {w,front,center}=profile(y)
      const dx=abs(x),t=clamp(dx/w,0,1),eye=dx-(female?31:32)
      const oval=(1-t*t)**(.47-.085*bell(y/55,0))
      const shape=6*bell(eye/20,(y+6)/12)-4*bell(eye/23,(y-9)/7)
        -6*bell((dx-41)/18,(y+24)/15)+3*bell((dx-49)/18,(y+50)/19)
        -(female?10:12)*bell(x/12,(y+18)/27)
        -(female?11:14)*bell(x/13,(y+33)/10)-7*bell((dx-11)/6,(y+37)/6)
        -3*bell(x/20,(y+58)/11)+2*bell(x/19,(y+69)/5)
      return center-(front+center)*oval+shape*(1-smoothstep(t,.76,1))
    }
    function sample(a:number,y:number):Point{
      const {w,back,center}=profile(y)
      const x=sin(a)*w
      return [x,y,cos(a)>0?skinZ(x,y):center-(back-center)*cos(a)]
    }
    const n=near?48:18
    // Concentrate rings around the face where perspective changes fastest.
    const rows=near?skull:skull.filter((_,i)=>[0,2,4,6,8,10,12,14,17,20,22,24,25].includes(i))
    grid(n,rows.length-1,(u,v)=>{
      const a=(u-.5)*2*PI,y=rows[Math.round(v*(rows.length-1))][0]
      const p=sample(a,y),x=abs(p[0]),front=smoothstep(cos(a),0,.32)
      const cheek=bell((x-42)/25,(y+30)/15)
      const eye=bell((x-32)/19,(y+5)/12)
      const shade=1-front*(.32*eye+.18*bell((x-11)/13,(y+41)/6))
      const beard=female?0:.28*smoothstep(-y,32,72)*smoothstep(x+abs(y+61),15,33)
      const c=skin.clone().lerp(flush,.3*front*cheek).lerp(hair,beard)
      c.multiplyScalar(shade*(.64+.36*smoothstep(y,-106,-72))*(.95+.05*cos(5*a+y*1.26)))
      return [p,c.lerp(hair,smoothstep(y-hairline(a),0,8))]
    })
    // Grow hair from hairline to crown. A swept short crop and a tied-back
    // cut have different silhouettes even from the player's usual rear view.
    function hairline(a:number){
      const side=abs(sin(a)),front=cos(a)
      return lerp(female?-68:-48,58,smoothstep(front,-.47,.69))
        -(female?10:14)*bell((side-.925)/.13,(front-.32)/.32)
        +(female?4:7)*sin(a*2.8+.4)*max(0,front)
    }
    grid(near?56:18,near?9:4,(u,v)=>{
      const a=(u-.5)*PI*2,h=hairline(a),crown=sin(v*PI*.5)
      const [x,y,z]=sample(a,lerp(h,116,crown))
      const locks=cos(a*17+crown*4)+.55*sin(a*29-crown*9)
      const tuft=(female?5:9)+locks*(female?.7:1.45)
      const rise=v*(female?6:9)+(female?1:7)*max(0,cos(a))*sin(v*PI)
      const flare=tuft*min(1,v*12)*(1-v*.55)
      const shell=1-v**20
      return [[(x+sin(a)*flare)*shell-v*3,y+rise,(z-8-cos(a)*flare)*shell+8],
        hair.clone().multiplyScalar((.8+.23*locks+.47*crown)*(.78+.22*smoothstep(v,0,.2)))]
    },true)
    function oval(x:number,y:number,z:number,w:number,h:number,d:number,color:T.Color,segments=near?10:6,levels=near?6:3){
      grid(segments,levels,(u,v)=>{
        const a=u*2*PI,b=(v-.5)*PI,r=cos(b)
        const c=color.clone().multiplyScalar(.87+.11*sin(b)+.04*cos(5*a+b))
        return [[x+w*r*sin(a),y+h*sin(b),z-d*r*cos(a)],c]
      },true)
    }
    if(female){
      oval(0,-39,107,40,39,31,hair)
      oval(0,-48,121,38,33,22,hair.clone().multiplyScalar(1.15))
    }
    // Deliberately low-contrast eyes, embedded lids and separate brow arcs.
    const dark=rgb(0x35241e),rim=rgb(0x6a4435)
    for(const s of [-1,1]){
      oval(s*(female?74:77),-16,3,10,28,13,skin)
      if(near)oval(s*(female?81:84),-15,2,4,17,8,flush)
      const eye=female?31:32,half=female?14:13
      function strip(mid:number,width:number,midline:(t:number)=>number,thickness:(t:number)=>number,color:T.Color,depth:number){
        grid(near?12:4,1,(u,v)=>{
          const t=u*2-1,x=s*(mid+width*t),y=midline(t)+thickness(t)*(v-.5)
          return [[x,y,skinZ(x,y)-depth],color]
        },s>0)
      }
      const lid=(t:number)=>-6+t*1.2
      const height=(t:number)=>(female?8:7)*(1-t*t)
      if(near){
        strip(eye,half,lid,height,rgb(0xb99d84),2.3)
        // A shallow, dark limbal ring with the top occluded by the upper lid.
        const z=skinZ(eye,-6)
        oval(s*eye,-5.7,z-3.2,4.6,4.1,1.8,dark,10,4)
        oval(s*eye,-5.2,z-4.6,2.8,2.9,1,rgb(0x1c1715),8,3)
        oval(s*eye-.95,-4.4,z-5.55,.76,.7,.34,rgb(0xe2c7a9),5,3)
        strip(eye,half+1,t=>lid(t)-height(t)/2-.6,t=>1.5*(1-t*t),rim,3)
        strip(eye,half+2,t=>lid(t)+height(t)/2+3,t=>1.35*(1-t*t),rim,1.9)
        strip(eye,half+1,t=>lid(t)+height(t)/2,t=>1.6*(1-t*t)+.5,dark,3.9)
        strip(10.2,4,t=>-39-t,t=>2.65*(1-t*t),rim,2.5)
      }else strip(eye,half,lid,t=>4*(1-t*t),rim,3.8)
      strip(eye+1,21,t=>(female?11:8)+3.6*(1-t*t)+t*1.3,
        t=>(female?4.3:6.1)*(1-.64*t*t-.28*t),brow,near?2:4)
    }
    grid(near?20:6,near?4:1,(u,v)=>{
      const t=2*u-1,x=t*(female?24:25),w=1-t*t
      const y=-58+1.6*t*t+(v-.5)*w*(female?11:9)+.95*bell((abs(t)-.24)/.16,0)
      const shade=near&&v===.5?.33:.74+.2*(1-v)
      return [[x,y,skinZ(x,y)-(near?1.1:2.6)-1.15*w],lip.clone().multiplyScalar(shade)]
    },true)
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    const mesh=new T.Mesh(geometry,mat)
    mesh.castShadow=mesh.receiveShadow=true
    return mesh
  }
}
export function portrait(female:boolean,near:boolean){return new Portrait(female,near)}

export function hood(){return portrait(false,false)}
