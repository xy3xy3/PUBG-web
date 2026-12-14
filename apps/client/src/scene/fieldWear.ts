import * as T from 'three'
import {type Batch} from './geometry.js'

// A rounded, slightly flattened patch with a small indexed vertex buffer.
// RoundedBoxGeometry produces 324 vertices on these tiny pads; this uses
// 45 shared vertices, which also keeps the distant crowd inexpensive.
function pad(power:number){
  const g=new T.SphereGeometry(.5,8,4)
  const p=g.attributes.position
  const edge=(x:number)=>Math.sign(x)*Math.pow(Math.abs(2*x),power)*.5
  for(let i=0;i<p.count;i++)
    p.setXYZ(i,edge(p.getX(i)),edge(p.getY(i)),edge(p.getZ(i)))
  g.computeVertexNormals()
  return g
}
export const soft=pad(.31),padded=pad(.52)

// Shared outlines across both world LODs; the small folds, piping and
// fasteners are reserved for close views. Y runs down each local bone.
type Ring=[number,number,number,number]
export const twill=0x8c826c, yoke=0x756f5b, denim=0x505248, facing=0x615f51
export const sleeveCut:Ring[]=[
  [.082,.031,.042,0],[.065,.111,.132,0],[.038,.148,.164,0],[.008,.163,.18,.004],
  [-.055,.164,.173,.005],[-.126,.153,.165,.003],[-.182,.139,.149,0],
  [-.205,.151,.16,0],[-.232,.135,.138,.004],[-.264,.145,.149,.009],
  [-.306,.126,.129,0],[-.333,.095,.101,0],[-.341,.017,.028,0]
]
export const thighCut:Ring[]=[
  [.064,.078,.142,0],[.037,.177,.217,0],[-.012,.198,.234,.005],
  [-.082,.194,.229,.006],[-.153,.185,.208,.003],[-.227,.177,.193,0],
  [-.284,.165,.181,-.005],[-.309,.179,.174,-.003],[-.342,.152,.164,0],
  [-.408,.142,.156,0],[-.446,.138,.15,0],[-.47,.087,.109,.004]
]
export const calfCut:Ring[]=[
  [.072,.058,.072,0],[.04,.137,.146,0],[-.003,.144,.159,0],[-.068,.148,.164,.005],
  [-.124,.156,.176,.015],[-.193,.141,.158,.018],[-.226,.13,.147,.012],
  [-.239,.146,.159,.015],[-.255,.126,.146,.012],[-.289,.111,.13,.011]
]

// The shared mesh has a single outer pocket. Mirror it per limb rather than
// duplicating the flap inside the hip, where it would clip while walking.
export function cargo(b:Batch){
  b.part(padded,denim,.083,-.187,.011,.048,.175,.159)
    .part(soft,facing,.101,-.19,.011,.022,.151,.143)
    .part(soft,0x3d3e34,.101,-.129,.013,.031,.059,.159,.09)
    .part(soft,0x74614a,.119,-.143,.04,.009,.042,.022)
}
export function sleevePatch(b:Batch){
  b.part(soft,0x3b423f,.076,-.116,.005,.023,.103,.091)
    .part(soft,0x222b2b,.087,-.117,.005,.009,.082,.076)
  for(let i=-1;i<=1;i++)b.box(i===0?0x987959:0x99957d,.093,-.117,.005+i*.018,.005,.043,.009,-.38)
}


// A second athletic cut, fitted along the actual cloth mesh rather than by
// scaling bones. Never alter bone length, the ankle plane or hand sockets.
export function refit(base:T.Mesh,key:string){
  const g=base.geometry.clone()
  const {position,normal,color}=g.attributes
  const hand=key==='glove',boot=key==='boot'
  for(let i=0;i<position.count;i++){
    const y=position.getY(i)
    let w=1,d=1
    if(key==='jacket'){
      const waist=Math.exp(-((y-.2)**2)/.021)
      w=1.016-.097*T.MathUtils.smoothstep(y,0,.31)-.108*waist
      d=.984-.073*waist
    }else if(key==='thigh'){
      w=d=.89+.105*T.MathUtils.smoothstep(y,-.35,-.01)
    }else if(key==='lowerLeg'){
      w=.91
      d=.96
    }else if(key==='sleeve'){
      w=d=.866+.07*T.MathUtils.smoothstep(y,-.26,.012)
    }else if(key==='arm'||hand||boot){
      w=hand?.927:boot?.94:.88
      d=hand?.93:boot?.96:.89
    }
    position.setXYZ(i,position.getX(i)*w,y,position.getZ(i)*d)
    const nx=normal.getX(i)/w,ny=normal.getY(i),nz=normal.getZ(i)/d
    const len=Math.hypot(nx,ny,nz)||1
    normal.setXYZ(i,nx/len,ny/len,nz/len)
    // Cypress waxed cloth against the other cut's earth-toned field jacket.
    if(key==='jacket'||key==='sleeve'||key==='arm')
      color.setXYZ(i,color.getX(i)*.72,color.getY(i)*.93,color.getZ(i)*1.1)
  }
  g.boundingBox=g.boundingSphere=null
  const mesh=new T.Mesh(g,base.material)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
