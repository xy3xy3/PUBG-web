import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mistCapsule} from './mist.js'
import {Batch,soft,padded,tube} from './geometry.js'

const graphite=0x20282d, trim=0x424a48, steel=0xa0a5a0, bone=0xf2ead7, orange=0xf16d24
const strap=0x343934,canvas=0x877259,red=0xb83c31,signal=0xe8b646
const sides=[-1,1]
const foldedTire=new T.TorusGeometry(.265,.034,6,18)
const caseBody=new RoundedBoxGeometry(1,1,1,1,.06)
const sleeve=new T.CylinderGeometry(.5,.5,1,12,1,true)
const tab=new T.RingGeometry(.29,.5,10)

// Use different structures, not just different colours, for a cargo pallet
// and a recovered field case. Both still bake to a single ground mesh.
function container(air:boolean){
  const b=new Batch()
  if(air){
    // Feet, slatted sides, overhanging rain fly and two crossing sling pairs.
    for(const x of [-.71,0,.71])b.box(0x65533d,x,.056,0,.181,.112,1.37)
    b.box(0x80684d,0,.153,0,1.85,.082,1.4)
      .box(0x582f20,0,.608,0,1.75,.837,1.3)
      .part(caseBody,0x356064,0,1.208,0,1.87,.393,1.412)
      .box(0x274548,0,1.038,0,1.848,.072,1.394)
    for(const s of sides){
      for(let j=0;j<5;j++){
        const wall=j%2?0xa54b31:0xb75536
        b.box(wall,0,.276+j*.163,s*.661,1.799,.155,.034)
          .box(wall,s*.891,.276+j*.163,0,.034,.155,1.312)
      }
      b.box(graphite,s*.592,.78,0,.085,1.312,1.429)
        .box(strap,0,.77,s*.436,1.901,1.282,.074)
        .box(bone,-.074,.65,s*.684,.449,.286,.012)
      for(let j=0;j<6;j++)b.box(trim,-.24+j*.057,.662,s*.693,.013+(j%3)*.009,.17,.009)
      for(const k of sides){
        b.box(steel,s*.592,.637,k*.72,.144,.176,.022)
          .box(trim,s*.592,.648,k*.734,.098,.092,.013)
          .box(0xc58d4f,s*.592,.622,k*.743,.091,.017,.013)
          .box(0x704333,s*.844,.593,k*.679,.09,.809,.044)
          .box(signal,s*.951,.539,k*.436,.012,.113,.064)
      }
    }
    return b
  }
  b.part(caseBody,0x545743,0,.179,0,.864,.313,.493)
    .box(graphite,0,.291,0,.887,.044,.511)
    .part(caseBody,0x767559,0,.354,0,.89,.11,.52)
    .box(0x464b3d,0,.406,0,.605,.018,.35)
    .box(0x8c8568,0,.416,0,.56,.009,.303)
  for(const s of sides){
    b.box(strap,s*.318,.212,0,.044,.415,.53)
      .box(trim,0,.174,s*.25,.251,.087,.021)
      .box(graphite,0,.17,s*.263,.203,.03,.016)
      .box(trim,s*.431,.166,0,.037,.136,.223)
      .box(graphite,s*.454,.179,0,.016,.062,.179)
      .box(steel,s*.466,.194,0,.015,.018,.161)
    for(const k of sides){
      b.box(graphite,s*.421,.068,k*.224,.067,.126,.072)
        .box(steel,s*.318,.28,k*.269,.073,.106,.016)
        .box(graphite,s*.318,.27,k*.278,.052,.043,.013)
        .box(canvas,s*.318,.279,k*.287,.04,.013,.01)
        .box(0x68684e,s*.202,.159,k*.245,.041,.202,.028)
    }
  }
  for(let i=0;i<3;i++)b.box(0xd5c799,-.065+i*.068,.423,0,.032,.006,.158,0,-.38)
  return b
}

function medical(type:string){
  const b=new Batch()
  if(type==='bandage'){
    // Rolled linen with a short loose end and a cloth tape.
    b.box(0xd7c9ae,.028,.008,.067,.235,.012,.083,0,.13)
      .part(tube,bone,-.032,.064,0,.175,.119,.175)
      .part(tube,0xb7a589,-.032,.125,0,.12,.005,.12)
      .part(tube,0xe6dbc5,-.032,.129,0,.104,.005,.104)
      .part(tube,0x655242,-.032,.132,0,.05,.005,.05)
      .part(sleeve,canvas,-.032,.066,0,.178,.028,.178)
      .box(canvas,.104,.016,.056,.028,.006,.08,0,.13)
  }else if(type==='aid'){
    b.part(soft,0xb19978,0,.06,0,.31,.116,.221)
      .box(0x83715f,0,.06,0,.314,.012,.224)
      .part(soft,0xe7d8b9,0,.095,0,.28,.066,.208)
      .box(red,0,.129,0,.119,.006,.033)
      .box(red,0,.13,0,.033,.006,.119)
      .box(canvas,-.116,.068,0,.03,.134,.219)
      .box(steel,.082,.052,.116,.058,.02,.009)
  }else if(type==='med'){
    b.part(caseBody,red,0,.105,0,.378,.2,.257)
      .box(0x752e27,0,.139,0,.382,.019,.26)
      .box(graphite,0,.232,-.095,.14,.022,.035)
      .box(bone,0,.206,.015,.134,.006,.038)
      .box(bone,0,.207,.015,.038,.006,.13)
      .box(bone,0,.089,.13,.099,.024,.009)
      .box(bone,0,.089,.131,.024,.091,.009)
    for(const s of sides){
      b.box(graphite,s*.063,.21,-.095,.022,.054,.029)
        .box(strap,s*.136,.107,0,.03,.21,.266)
        .box(steel,s*.136,.135,.136,.046,.054,.013)
        .box(graphite,s*.136,.134,.143,.03,.022,.007)
    }
  }else if(type==='pain'){
    b.part(tube,0xc36727,0,.087,0,.135,.166,.135)
      .part(sleeve,bone,0,.092,0,.138,.095,.138)
      .part(tube,0x975421,0,.173,0,.105,.029,.105)
      .part(tube,0xdfdfd3,0,.205,0,.136,.045,.136)
      .part(sleeve,steel,0,.197,0,.139,.007,.139)
    for(const s of sides){
      b.box(red,0,.092,s*.069,.059,.017,.006)
        .box(red,0,.092,s*.069,.017,.059,.007)
    }
  }else if(type==='stim'){
    // A capped pen lying in a narrow blister tray.
    b.box(0x697979,0,.012,0,.307,.022,.118)
      .box(0xccd3c8,0,.025,0,.296,.009,.106)
      .part(tube,0x4f9b98,0,.058,0,.058,.172,.058,0,0,Math.PI/2)
      .part(tube,bone,-.1,.058,0,.065,.039,.065,0,0,Math.PI/2)
      .part(tube,signal,.107,.058,0,.048,.051,.048,0,0,Math.PI/2)
      .box(steel,-.077,.058,0,.012,.068,.094)
    for(let i=0;i<5;i++)b.box(bone,-.052+i*.025,.087,.004,.008,.006,i%2?.017:.031)
  }else{
    b.part(tube,0x295783,0,.117,0,.123,.22,.123)
      .part(tube,steel,0,.011,0,.119,.019,.119)
      .part(tube,steel,0,.231,0,.124,.014,.124)
      .part(sleeve,signal,0,.174,0,.126,.026,.126)
      .part(sleeve,bone,0,.047,0,.126,.011,.126)
      .part(tab,trim,.002,.24,.006,.028,.046,1,-Math.PI/2)
    for(const s of sides){
      b.box(signal,-.006*s,.123,s*.062,.022,.057,.005,0,0,-.44*s)
        .box(signal,.004*s,.093,s*.062,.022,.045,.005,0,0,-.41*s)
    }
  }
  return b
}

export function supplies(type:string){
  if(type==='mistPod')return mistCapsule()
  if(type==='air'||type==='crate')return container(type==='air')
  if(type==='med'||type==='aid'||type==='bandage'||type==='drink'||type==='pain'||type==='stim')
    return medical(type)
  const b=new Batch()
  if(type==='bike'){
    // Two stacked wheels, folded amber frame and a short carrying strap.
    for(const h of [.045,.157]){
      b.part(foldedTire,graphite,0,h,0,1,1,1,Math.PI/2)
      for(let i=0;i<6;i++){
        const x=.246*Math.cos(i*Math.PI/6),z=.246*Math.sin(i*Math.PI/6)
        b.beam(steel,[-x,h,-z],[x,h,z],.009)
      }
    }
    b.beam(orange,[-.22,.222,-.12],[0,.219,.17],.044)
      .beam(orange,[0,.219,.17],[.225,.222,-.12],.044)
      .beam(orange,[-.22,.222,-.12],[.225,.222,-.12],.04)
      .part(padded,trim,-.21,.248,-.14,.105,.052,.173)
      .box(bone,0,.247,0,.046,.016,.525)
    return b
  }
  if(type==='raft'){
    b.part(padded,0x326971,0,.122,0,.675,.242,.436)
      .part(padded,0xd89128,0,.222,0,.671,.143,.449)
      .part(tube,orange,0,.302,.15,.095,.722,.095,0,0,Math.PI/2)
      .part(soft,graphite,0,.337,0,.215,.029,.044)
    for(const side of [-1,1]){
      b.part(soft,graphite,side*.19,.178,0,.047,.33,.47)
      b.box(steel,side*.19,.345,-.059,.063,.018,.063)
      b.box(steel,side*.094,.309,0,.03,.063,.041)
    }
    return b
  }
  if(type==='fuel'){
    const red=0xb5452b,shadow=0x773323
    b.part(caseBody,red,0,.204,0,.329,.386,.173)
      .part(tube,graphite,-.106,.405,0,.086,.062,.086)
      .part(sleeve,trim,-.106,.39,0,.091,.018,.091)
      .part(soft,shadow,.043,.463,0,.185,.033,.071)
      .box(shadow,0,.036,0,.324,.022,.175)
    for(const s of sides){
      for(const d of sides)b.box(shadow,0,.201,.087*s,.341,.026,.012,0,0,d*.86)
      b.box(red,.043+s*.077,.422,0,.031,.08,.067)
        .box(bone,0,.205,.094*s,.109,.109,.013,0,0,.785)
        .box(red,0,.205,.102*s,.073,.073,.006,0,0,.785)
    }
    return b
  }
  if(type==='mod'){
    b.part(caseBody,0x4c5552,0,.063,0,.37,.122,.214)
      .box(graphite,0,.084,0,.374,.019,.219)
      .box(trim,0,.122,0,.346,.018,.194)
    for(const x of [-.119,.119]){
      b.box(steel,x,.079,.111,.033,.046,.013)
      b.box(graphite,x,.129,0,.019,.019,.176)
    }
    for(let i=0;i<3;i++)b.box(0xc08444,-.043+i*.043,.133,0,.023,.008,.079,0,-.38)
    return b
  }
  b.box(0x856844,0,.056,0,.265,.105,.172)
    .box(0xb49565,0,.112,0,.269,.027,.179)
    .box(0xe7d4ae,0,.068,0,.157,.124,.181)
  for(const side of sides)b.box(strap,side*.103,.068,0,.015,.128,.184)
  for(let i=0;i<5;i++)b.box(trim,-.053+i*.025,.132,0,.009+i%2*.008,.006,.069)
  return b
}

// The drop's suspension lines attach to a lobed fabric canopy, all one draw call.
export function canopy(){
  const b=new Batch(),panels=14
  for(let i=0;i<panels;i++){
    const theta=i*Math.PI*2/panels
    const geometry=new T.SphereGeometry(1,5,7,theta,Math.PI*2/panels,0,Math.PI*.455)
    const pos=geometry.attributes.position
    for(let n=0;n<pos.count;n++){
      const t=geometry.attributes.uv.getX(n)
      pos.setY(n,pos.getY(n)+.09*Math.sin(t*Math.PI)*Math.hypot(pos.getX(n),pos.getZ(n)))
    }
    geometry.computeVertexNormals()
    b.part(geometry,i%4===0?orange:0xdfd4b7,0,7,0,3.55,1.84,3.55)
    // Reverse the canopy interior only; all supply models share the same material.
    const index=geometry.index!
    for(let n=0;n<index.count;n+=3) {
      const first=index.getX(n)
      index.setX(n,index.getX(n+1))
      index.setX(n+1,first)
    }
    geometry.computeVertexNormals()
    b.part(geometry,i%4===0?orange:bone,0,7,0,3.55,1.84,3.55)
    geometry.dispose()
    const x=-Math.cos(theta),z=Math.sin(theta)
    b.beam(0x3f3a32,[x*.86,1.38,z*.61],[x*3.52,7.27,z*3.52],.025)
  }
  return b
}
