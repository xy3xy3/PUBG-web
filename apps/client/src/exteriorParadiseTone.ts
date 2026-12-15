import * as T from 'three'
import type {CampHallBox} from '@rift/game'
import type {HallSite} from './exteriorHall.js'

type Point=Readonly<{x:number;z:number}>
export type ParadiseSurface=Readonly<{outline:readonly Point[];tone:'slate'|'sandstone'|'earth'|'turf'|'stone-end'}>
const smooth=(t:number)=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}

export function surfaceBound(q:ParadiseSurface){
  const left=Math.min(...q.outline.map(p=>p.x)),right=Math.max(...q.outline.map(p=>p.x))
  const north=Math.min(...q.outline.map(p=>p.z)),south=Math.max(...q.outline.map(p=>p.z))
  return {x:(left+right)*.5,z:(north+south)*.5,w:right-left,d:south-north}
}
function signedDistance(x:number,z:number,outline:readonly Point[]){
  let near=Infinity,inside=false
  for(let i=0,j=outline.length-1;i<outline.length;j=i++){
    const a=outline[j],b=outline[i],dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz
    if(!l)continue
    const f=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.z)*dz)/l))
    near=Math.min(near,(x-a.x-dx*f)**2+(z-a.z-dz*f)**2)
    if((a.z>z)!==(b.z>z)&&x<a.x+dx*(z-a.z)/dz)inside=!inside
  }
  return Math.sqrt(near)*(inside?-1:1)
}

// Reuse the existing Garden chart; R still encodes shadows and G stores
// separate, terrain-following stone/soil patches in actual paint order.
export function paintParadise(site:HallSite,patches:readonly ParadiseSurface[]){
  const {sunHeight,sunOrigin,sunStep}=site.uniforms
  const {data,width:n}=sunHeight.value.image,{x:ox,z:oz}=sunOrigin.value,s=sunStep.value
  for(let k=1;k<data.length;k+=2)data[k]=0
  for(const patch of patches){
    const {x,z,w,d}=surfaceBound(patch),band=patch.tone==='earth'?2.35:patch.tone==='turf'?1.37:patch.tone==='stone-end'?.72:1.48,margin=band+1
    const l=Math.max(0,Math.floor((x-w*.5-margin-ox)/s)),r=Math.min(n-1,Math.ceil((x+w*.5+margin-ox)/s))
    const a=Math.max(0,Math.floor((z-d*.5-margin-oz)/s)),b=Math.min(n-1,Math.ceil((z+d*.5+margin-oz)/s))
    const ink=patch.tone==='earth'?84:patch.tone==='sandstone'?162:patch.tone==='turf'?0:patch.tone==='stone-end'?254:233
    for(let j=a;j<=b;j++)for(let i=l;i<=r;i++){
      const u=ox+(i+.5)*s,v=oz+(j+.5)*s
      const X=u+.33*Math.sin(v*.30+u*.31)+.14*Math.sin(v*1.37-u*.25)
      const Z=v+.29*Math.sin(u*.44-v*.31)+.17*Math.sin(u*1.22+v*.51)
      const weight=smooth(.59-signedDistance(X,Z,patch.outline)/band),k=2*(j*n+i)+1
      data[k]=Math.round(data[k]+(ink-data[k])*weight)
    }
  }
}

export const paradiseGroundTint=`
  float paved=texture2D(sunHeightGarden,gardenUV).g;
  if(paved>.004){
    // The locality remains the Garden chart: no new terrain pass and
    // the same active-road R mask keeps the original road shoulder clear.
    float wear=texture2D(grit,xz*.032+vec2(.13,.43)).g;
    float oldRoad=1.-smoothstep(.15,.43,road);
    float opacity=smoothstep(.025,.36,paved);
    float flagstone=smoothstep(.29,.59,paved);
    float slate=smoothstep(.655,.883,paved);
    float stoneEnds=smoothstep(.923,.991,paved);
    float wash=smoothstep(.068,.245,wear*.63+rock.r*.37+grain.g*.52);
    vec3 dirt=mix(vec3(.151,.091,.058),vec3(.223,.146,.102),wash);
    vec3 sand=mix(vec3(.142,.131,.101),vec3(.248,.217,.169),wash);
    vec3 stoneGrey=mix(vec3(.113,.124,.117),vec3(.198,.204,.172),wash);
    vec2 grid=xz*vec2(.52,.77);
    grid.x+=.5*mod(floor(grid.y),2.);
    vec2 q=abs(fract(grid+.5)-.5);
    float pixel=length(fwidth(grid));
    float seam=(1.-smoothstep(.009,.030+.22*pixel,min(q.x,q.y)))*(1.-smoothstep(.056,.38,pixel));
    float moss=smoothstep(.153,.291,grass.g*.76+.42*cover.g+wear*.33);
    vec3 pave=mix(sand,stoneGrey,slate)*(1.-.19*seam);
    pave=mix(pave,stoneGrey*vec3(1.30,1.28,1.16),stoneEnds*(.58+.34*wash));
    pave=mix(pave,pave*vec3(.53,.70,.56),.29*moss*(.28+.72*slate));
    vec3 finish=mix(dirt,pave,flagstone)*(.70+.48*smoothstep(.058,.27,grain.r+rock.g*.42));
    lit=mix(lit,finish,oldRoad*opacity*(.92-.30*moss*(1.-flagstone)));
  }
`

// Bounded opaque ornamental water. Triangulate the exact registered inner
// rim once, so the pond has no sea volume, phase waves, or reflection pass.
export function paradiseFilm(interior:readonly Point[],y:number){
  const face=interior.map(p=>new T.Vector2(p.x,p.z)),tri=T.ShapeUtils.triangulateShape(face,[])
  const points:number[]=[],uv:number[]=[]
  for(const [a,b,c] of tri){
    const p=face[a],q=face[b],r=face[c]
    const sorted=(q.y-p.y)*(r.x-p.x)-(q.x-p.x)*(r.y-p.y)>0?[p,q,r]:[p,r,q]
    for(const v of sorted){points.push(v.x,y,v.y);uv.push(v.x,v.y)}
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}

export function capShadow(b:CampHallBox,{h,a,c}:{h:number;a:number;c:number}){
  if(!h)return []
  return Array.from({length:8},(_,i)=>{
    const t=(i+.5)/8
    return {x:b.x,z:b.z,y:b.y+b.h*.5+h*t,w:b.w*(1-t)+2*a*t,d:b.d*(1-t)+2*c*t,h:h/8}
  })
}
