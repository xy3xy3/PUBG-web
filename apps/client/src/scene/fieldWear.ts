import {type Batch,soft,padded} from './geometry.js'

// Shared outlines across both world LODs; the small folds, piping and
// fasteners are reserved for close views. Y runs down each local bone.
type Ring=[number,number,number,number]
export const twill=0x92907e, yoke=0x74766a, denim=0x3e4951, facing=0x4d575c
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
    .part(soft,0x303a40,.101,-.129,.013,.031,.059,.159,.09)
    .part(soft,0x74614a,.119,-.143,.04,.009,.042,.022)
}
export function sleevePatch(b:Batch){
  b.part(soft,0x3b423f,.076,-.116,.005,.023,.103,.091)
    .part(soft,0x222b2b,.087,-.117,.005,.009,.082,.076)
  for(let i=-1;i<=1;i++)b.box(i===0?0xdf712c:0xc0b9a2,.093,-.117,.005+i*.018,.005,.043,.009,-.38)
}
