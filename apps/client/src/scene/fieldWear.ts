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
export const twill=0x817966, yoke=0x696550, denim=0x56574c, facing=0x615f51
// Tailor the shirt to the body. Hard plates, shoulder pads and load pouches
// belong to the equipped vest, never to a second vest underneath it.
export const jacketCut:Ring[]=[
  [.6,.156,.146,0],[.568,.286,.205,0],[.535,.367,.232,0],
  [.482,.379,.254,-.004],[.403,.368,.263,-.006],[.328,.347,.24,-.004],
  [.238,.313,.22,0],[.19,.316,.218,0],[.161,.329,.23,.002],
  [.139,.32,.222,0],[.113,.339,.248,.003],[.09,.333,.227,0],
  [.068,.33,.222,0]
]
export const seatCut:Ring[]=[
  [.098,.333,.229,0],[.04,.368,.244,.004],[-.011,.373,.242,.006],
  [-.043,.319,.185,.012],[-.072,.165,.121,.015],[-.084,.033,.04,.013]
]
export const beltCut:Ring[]=[
  [.106,.334,.237,0],[.098,.348,.253,0],[.05,.369,.259,0],[.045,.362,.249,0]
]
// Shift the sleeve cap medially and slope it out to meet the unchanged
// elbow. The same mirrored local frame is used by both world LODs.
export const sleeveX=-.027, sleeveRoll=.092
export const sleeveCut:Ring[]=[
  [.076,.049,.056,0],[.059,.116,.126,0],[.028,.141,.15,0],
  [-.013,.151,.16,.002],[-.066,.157,.167,.002],[-.126,.159,.17,0],
  [-.174,.151,.16,-.002],[-.199,.146,.153,-.002],[-.232,.137,.14,.002],
  [-.264,.13,.135,.004],[-.304,.125,.13,.003],[-.332,.105,.108,.003],
  [-.352,.066,.073,.003],[-.362,.018,.023,.003]
]
// The common elbow is at -.304 on the sleeve and 0 on the lower arm.
// Round the overlap in the cloth itself, instead of stacking elbow pads.
// Most of the forearm's volume sits just below that pivot, not at the cuff.
export const forearmCut:Ring[]=[
  [.049,.081,.09,0],[0,.123,.13,.002],[-.067,.134,.142,.003],
  [-.137,.129,.132,.001],[-.217,.101,.105,0],[-.267,.097,.1,0],
  [-.323,.078,.085,0]
]
export const thighCut:Ring[]=[
  [.064,.078,.142,0],[.037,.176,.215,0],[-.012,.199,.232,.005],
  [-.082,.202,.23,.006],[-.153,.198,.221,.003],[-.227,.192,.204,0],
  [-.284,.179,.189,-.005],[-.309,.186,.186,-.003],[-.342,.165,.177,0],
  [-.408,.155,.161,0],[-.446,.148,.154,0],[-.47,.091,.11,.004]
]
export const calfCut:Ring[]=[
  [.072,.058,.072,0],[.04,.145,.15,0],[-.003,.15,.16,0],[-.068,.158,.17,.005],
  [-.124,.17,.184,.015],[-.193,.156,.167,.018],[-.226,.14,.155,.012],
  [-.239,.153,.164,.015],[-.255,.138,.149,.012],[-.289,.119,.136,.011]
]

// Low-profile pockets sit on the curved shirt, not on a broad flat plate.
export function shirtDetails(b:Batch){
  for(const side of [-1,1]){
    b.part(padded,yoke,side*.084,.382,-.114,.108,.117,.028,0,-side*.37)
      .part(soft,twill,side*.086,.424,-.124,.115,.033,.016,0,-side*.37)
      .part(soft,0x534e40,side*.084,.415,-.132,.028,.01,.005,0,-side*.37)
      .part(soft,0x3d3930,side*.11,.075,-.107,.024,.075,.016,0,-side*.42)
      .part(soft,0x3d3930,side*.104,.075,.11,.024,.075,.016,0,side*.42)
      .part(soft,facing,side*.169,.073,.022,.032,.068,.084)
  }
  b.part(soft,0x2f302b,0,.074,-.13,.078,.053,.017)
    .part(soft,0x70695b,0,.074,-.14,.066,.038,.008)
    .box(0x464537,0,.074,-.144,.048,.026,.006)
}

// The shared mesh has a single outer pocket. Mirror it per limb rather than
// duplicating the flap inside the hip, where it would clip while walking.
export function cargo(b:Batch){
  b.part(padded,denim,.09,-.187,.011,.048,.175,.159)
    .part(soft,facing,.108,-.19,.011,.022,.151,.143)
    .part(soft,0x3d3e34,.108,-.129,.013,.031,.059,.159,.09)
    .part(soft,0x74614a,.126,-.143,.04,.009,.042,.022)
}
export function sleevePatch(b:Batch){
  b.part(soft,0x3b423f,.056,-.116,.005,.021,.098,.085,0,0,sleeveRoll)
    .part(soft,0x222b2b,.067,-.117,.005,.009,.076,.073,0,0,sleeveRoll)
  for(let i=-1;i<=1;i++)b.box(i===0?0x987959:0x99957d,.073,-.117,.005+i*.018,.005,.043,.009,-.38,0,sleeveRoll)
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
      w=1.022-.099*T.MathUtils.smoothstep(y,.04,.4)-.104*waist
      d=.984-.045*waist
    }else if(key==='thigh'){
      w=d=.956+.051*T.MathUtils.smoothstep(y,-.35,-.01)
    }else if(key==='lowerLeg'){
      w=.955
      d=.971
    }else if(key==='sleeve'){
      w=d=.94+.016*T.MathUtils.smoothstep(y,-.26,.012)
    }else if(key==='arm'||hand||boot){
      w=hand?.96:boot?.95:.933
      d=hand?.96:boot?.96:.948
    }
    position.setXYZ(i,position.getX(i)*w,y,position.getZ(i)*d)
    const nx=normal.getX(i)/w,ny=normal.getY(i),nz=normal.getZ(i)/d
    const len=Math.hypot(nx,ny,nz)||1
    normal.setXYZ(i,nx/len,ny/len,nz/len)
    // Dye just the shirt. The seat shares the jacket batch for animation,
    // but its cloth must stay the same colour as the independent thighs.
    if((key==='jacket'&&y>.1)||key==='sleeve'||key==='arm')
      color.setXYZ(i,color.getX(i)*.72,color.getY(i)*.93,color.getZ(i)*1.1)
  }
  g.boundingBox=g.boundingSphere=null
  const mesh=new T.Mesh(g,base.material)
  mesh.castShadow=mesh.receiveShadow=true
  return mesh
}
