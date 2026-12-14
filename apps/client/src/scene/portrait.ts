import * as T from 'three'
import {Batch} from './geometry.js'

// The head socket, not the crown, is the origin. Sculpt in mm: height,
// half-width, front depth, back depth. The camera looks along negative Z.
// Both cuts sit inside the same head-clearance envelope, even with hair.
const skull=[
  [115,2,1,15],[110,33,35,50],[100,52,54,74],[88,65,68,89],[70,75,80,99],
  [50,79,87,106],[29,79,90,108],[15,77,91,108],[8,76,91,108],[2,75,90,107],
  [-5,75,89,106],[-11,75,89,104],[-17,75,89,102],[-23,74,89,99],[-29,73,89,94],
  [-33,72,89,90],[-37,71,89,85],[-41,70,89,80],[-45,69,89,75],[-51,67,89,66],
  [-57,66,89,56],[-63,65,88,46],[-69,63,87,36],[-75,60,86,25],[-82,54,85,10],
  [-89,45,83,-5],[-96,34,79,-19],[-101,22,72,-32],[-104,11,61,-41],[-105,1,51,-47]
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
    const skin=rgb(female?0xd3a58b:0xbd9076),flush=rgb(female?0xca7864:0xb66b58)
    const hair=rgb(female?0x44312a:0x302923),brow=rgb(female?0x61483e:0x4a3930)
    const lip=rgb(female?0xb9786f:0x996c5f)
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
      const jaw=smoothstep(-y,23,86)
      const w=lerp(a[1],b[1],t)*(female?.968-.117*jaw:1)
      const front=lerp(a[2],b[2],t)-(female?2.6*jaw:0)
      const back=lerp(a[3],b[3],t)
      return {w,front,back,center:(back-front)*.5}
    }
    // Sculpt the facial planes locally. A change to the bridge or lips must
    // not turn into a horizontal ridge running across the entire cheek.
    function skinZ(x:number,y:number){
      const {w,front,center}=profile(y)
      const dx=abs(x),t=clamp(dx/w,0,1),eye=dx-(female?30.5:32)
      const oval=(1-t*t)**(.49-.09*bell(y/60,0))
      const socket=(female?4.6:6)*bell(eye/20,(y+5)/12)-(female?2.5:4)*bell(eye/23,(y-8)/7)
      const cheek=-(female?4:5)*bell((dx-42)/23,(y+23)/17)+(female?1.3:3.6)*bell((dx-48)/21,(y+51)/20)
      const nose=-(female?8:11.5)*bell(x/11,(y+17)/24)
        -(female?12:14)*bell(x/10.5,(y+34)/9.5)-(female?6:7.8)*bell((dx-12)/6,(y+36)/5.1)
        +1.55*bell((dx-16)/5,(y+29)/13)
      const mouth=-7*bell(x/22,(y+51)/21)-1.1*bell((dx-4)/3,(y+47)/6)
        +1.2*bell((dx-24)/5,(y+58)/6)+.7*bell(x/15,(y+68)/6)
      const chin=-(female?3.8:6.5)*bell(x/(female?22:27),(y+83)/14)
      return center-(front+center)*oval+(socket+cheek+nose+mouth+chin)*(1-smoothstep(t,.78,1))
    }
    function sample(a:number,y:number):Point{
      const {w,back,center}=profile(y)
      const x=sin(a)*w
      return [x,y,cos(a)>0?skinZ(x,y):center-(back-center)*cos(a)]
    }
    // Spend the angular samples on the bridge and eyes, not under the hair.
    const n=near?52:18
    const rows=near?skull:skull.filter((_,i)=>[0,2,4,6,8,10,13,15,17,20,23,26,29].includes(i))
    grid(n,rows.length-1,(u,v)=>{
      const theta=(u-.5)*2*PI,y=rows[Math.round(v*(rows.length-1))][0]
      const a=near?theta-.34*sin(theta)-.078*sin(2*theta):theta
      const p=sample(a,y),x=abs(p[0]),front=smoothstep(cos(a),0,.32)
      const cheek=bell((x-41)/21,(y+29)/18)
      const eye=bell((x-32)/18,(y+4)/11)
      const shade=1-front*(.38*eye+.28*bell((x-10)/11,(y+41)/4)+.14*bell(x/16,(y+67)/5))
      const beard=female?0:smoothstep(cos(a),-.25,.35)*(
        .42*smoothstep(-y,51-.49*x,76-.36*x)*(.55+.45*smoothstep(x+1.5*abs(y+58),14,34))
        +.23*bell((x-14)/16,(y+50-.05*x)/5))
      const c=skin.clone().lerp(flush,front*(.29*cheek+.19*bell(x/16,(y+35)/12))).lerp(hair,beard)
      c.multiplyScalar(shade*(.65+.35*smoothstep(y,-104,-74)))
      return [p,c.lerp(hair,.7*smoothstep(y-hairline(a),3,23))]
    })
    // Grow hair from hairline to crown. A swept short crop and a tied-back
    // cut have different silhouettes even from the player's usual rear view.
    function hairline(a:number){
      const front=cos(a)
      const line=lerp(female?-53:-23,female?58:62,smoothstep(front,-.65,.75))
      const temple=bell((front-.31)/.153,0)
      return line-(female?23:24)*temple+(female?25:5)*bell((front-.015)/.21,0)
        +max(0,front)*(female?9*sin(a*4-.67):3*sin(a*4+.4)-6*bell(a/.32,0))
    }
    function hairAt(a:number,v:number,offset=0):[Point,T.Color]{
      const h=hairline(a),crown=sin(v**1.28*PI*.5)
      const [x,y,z]=sample(a,lerp(h,115,crown))
      const wave=female?crown*4*sin(a):crown*9
      const locks=cos(a*19+wave)+.55*sin(a*24-wave*1.8)
      const crop=female?1:smoothstep(y,23,67)
      const tuft=(female?6:7)+locks*(female?.7:1.65)
      const rise=v*(female?6:9)+(female?2:8)*max(0,cos(a))*sin(v*PI)
      const flare=(2.3+tuft*(.14+.62*crop)*min(1,.22+v*12))*(1-v*.52)+offset
      const shell=1-v**20
      const c=hair.clone().multiplyScalar((.93+.32*locks+.42*crown)*(.72+.28*smoothstep(v,0,.2)))
      return [[(x+sin(a)*flare)*shell-v*3,y+rise,(z-8-cos(a)*flare)*shell+8],
        c.lerp(skin,.13*(1-crop)+.05*(1-smoothstep(v,0,.1)))]
    }
    grid(near?56:18,near?9:4,(u,v)=>hairAt((u-.5)*PI*2,v),true)
    // Fold the edge inwards; the hair otherwise floats above the temples
    // at shallow viewing angles, which also leaves daylight in the outline.
    if(near)grid(56,1,(u,v)=>hairAt((u-.5)*PI*2,0,-6*(1-v)),true)
    // Tapered locks share the cap's profile, forming a swept part on one
    // cut and breaking up the contour of the shorter crop on the other.
    if(near)for(let i=-5;i<=5;i++){
      grid(3,6,(u,v)=>{
        const t=u*2-1,root=i*.17
        const a=root+(female?.47:-.27)*sin(v*PI*.63)+.11*t*(1-v)
        const length=(female?.57:.39)+.051*sin(i*4)
        const [p,c]=hairAt(a,v*length,.65+(1-t*t)*(female?2:3)*sin(PI*v))
        p[1]-=(1-v)**3*(female?.7+8*bell((root+.55)/.41,0):2.5+2.1*cos(9*root))*(1-.38*t*t)
        return [p,c.multiplyScalar((1.2+.17*sin(i*5))*(1-.23*t*t))]
      },true)
    }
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
    const dark=rgb(0x3b2a23),rim=rgb(0x946857)
    for(const s of [-1,1]){
      // A single helix rolling into the recessed concha instead of two beads.
      const ear=female?70:73
      grid(near?14:6,near?6:3,(u,v)=>{
        const a=u*2*PI,r=sin(v*PI*.5),h=sin(a)*r
        const x=ear+(near?4+4*bell((v-.67)/.19,0):7)-8*v**7+2*h+3*r*cos(a)
        const c=skin.clone().lerp(flush,.66*(1-r))
        return [[s*x,-12+25*h,1+12*r*cos(a)+3*h],c.multiplyScalar(.55+.45*r)]
      },s<0)
      const eye=female?30.5:32,half=female?14.8:14.3
      function strip(mid:number,width:number,midline:(t:number)=>number,thickness:(t:number)=>number,color:T.Color,depth:number){
        grid(near?14:4,near&&color===brow?3:1,(u,v)=>{
          const t=u*2-1,x=s*(mid+width*t),y=midline(t)+thickness(t)*(v-.5)
          const c=color===brow?color.clone().lerp(skin,.18*t*t+.27*(2*v-1)**4):color
          return [[x,y,skinZ(x,y)-depth],c]
        },s>0)
      }
      const lid=(t:number)=>-5.3+t*(female?1.3:.7)+.4*(1-t*t)
      const height=(t:number)=>(female?9.6:8.4)*max(0,1-t*t)**.77
      if(near){
        // Build the iris on the eye itself, so the upper lid covers it from
        // every viewing angle and the pupil never floats above the sclera.
        const white=rgb(0xc6b8ac),pupil=rgb(0x251e1c),iris=rgb(female?0x70513b:0x654534)
        grid(24,8,(u,v)=>{
          const t=u*2-1,x=s*(eye+t*half),y=lid(t)+height(t)*(v-.5)
          const r=Math.hypot(t*half,y+4.75)
          const c=pupil.clone().lerp(iris,smoothstep(r,2.1,3.2))
            .lerp(dark,smoothstep(r,4.3,5.5)).lerp(white,smoothstep(r,5.7,6.25))
          c.multiplyScalar((1-.52*t*t)*(1-.62*v**3))
          return [[x,y,skinZ(x,y)-2-1.65*(1-t*t)*sin(v*PI)],c]
        },s>0)
        oval(s*eye-1.5,-3.7,skinZ(s*eye-1.5,-3.7)-3.65,.77,.75,.4,rgb(0xe5d7bd),5,3)
        strip(eye,half,t=>lid(t)-height(t)/2-.5,t=>1.25*(1-t*t),rim,2.3)
        strip(eye,half+1,t=>lid(t)+height(t)/2+3.1,t=>1.25*(1-t*t),rim,1.9)
        strip(eye,half+1,t=>lid(t)+height(t)/2,t=>1.6*(1-t*t)+.45,dark,2.7)
        strip(female?8.5:9.5,3.6,t=>-39.8+.8*t-.75*t*t,t=>1.8*(1-t*t),rgb(0x724838),1.6)
      }else strip(eye,half,lid,t=>4*(1-t*t),rim,3.8)
      strip(eye+1.6,20,t=>female?10.8+4.6*(1-t*t)+1.45*sin(PI*t):8+2.9*(1-t*t)+.9*sin(PI*t),
        t=>(female?4:5.7)*(1-.73*t*t-.23*t)*smoothstep(t,-1,-.73),brow,near?2.1:4)
    }
    grid(near?20:6,near?6:1,(u,v)=>{
      const t=2*u-1,x=t*(female?23:24),w=1-t*t
      const seam=-57+(female?1.7:.55)*t*t-.55*bell(t/.18,0)+.3*cos(t*PI*3)
      const y=seam+(v-.5)*w*(female?12:9.5)+v*1.5*bell((abs(t)-.24)/.16,0)
      const shade=near&&v===.5?.34:.86+.13*(1-v)
      return [[x,y,skinZ(x,y)-(near?.95:2.6)-w*(.55+.61*abs(sin(v*2*PI)))],
        lip.clone().lerp(skin,.27*t*t+.12*abs(v-.5)).multiplyScalar(shade*(1-.22*t*t))]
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
