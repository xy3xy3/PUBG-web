import * as T from 'three'
import {mistCapsule} from './mist.js'
import {Batch,soft,padded,tube} from './geometry.js'

const graphite=0x20282d, trim=0x424a48, steel=0xa0a5a0, bone=0xf2ead7, orange=0xf16d24

const foldedTire=new T.TorusGeometry(.265,.034,6,18)
export function supplies(type:string){
  if(type==='mistPod')return mistCapsule()
  const b=new Batch()
  if(type==='air'||type==='crate'){
    const large=type==='air',w=large?1.85:.89,d=large?1.4:.52,h=large?1.34:.39
    const tarp=large?0x287278:0x56614e
    b.part(soft,graphite,0,.09*h,0,w,.18*h,d)
    b.part(soft,large?0xc5512c:0x8e7355,0,.53*h,0,.977*w,.72*h,.975*d)
    b.part(padded,tarp,0,.89*h,0,1.01*w,.32*h,d)
    b.part(soft,trim,0,.69*h,0,w,.07*h,d)
    for(const sign of [-1,1]){
      b.part(soft,graphite,sign*w*.32,h*.54,0,w*.052,h*1.08,1.03*d)
      b.part(soft,graphite,0,h*.54,sign*d*.31,w*1.02,h*1.08,.064*d)
      for(const side of [-1,1]){
        b.box(steel,side*w*.32,.5*h,d*.523*sign,w*.099,h*.115,.026)
        b.box(trim,side*w*.32,.5*h,d*.527*sign,w*.061,h*.067,.031)
        b.box(orange,w*.511*side,.44*h,d*.31*sign,.017,h*.19,.051*d)
      }
      b.box(bone,0,h*.495,d*.495*sign,w*.17,h*.24,.024)
      for(let i=0;i<7;i++)b.box(trim,(.059-i*.018)*w,h*.5,d*.501*sign,w*.01,h*.16,.027)
      if(large)for(let i=0;i<3;i++) b.box(trim,w*.511*sign,.48+h*.07*i,0,.025,.046,d*.34)
    }
    return b
  }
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
    const red=0xc84a22,shadow=0x8c321f
    b.part(soft,red,0,.204,0,.329,.386,.173)
      .part(tube,graphite,-.106,.405,0,.086,.062,.086)
      .part(soft,red,.043,.463,0,.185,.033,.071)
    for(const s of [-1,1]){
      b.box(shadow,0,.201,.087*s,.341,.026,.012,0,0,s*.86)
      b.box(red,.043+s*.077,.422,0,.031,.08,.067)
      b.box(bone,0,.205,.09*s,.109,.109,.013,0,0,.785)
    }
    return b
  }
  if(type==='boost'){
    b.part(tube,steel,0,.117,0,.123,.23,.123)
    b.part(tube,0x24879a,0,.123,0,.124,.193,.124)
    b.part(tube,orange,0,.16,0,.126,.043,.126)
    b.part(tube,trim,0,.234,0,.042,.011,.042)
    return b
  }
  const heal=type==='heal',color=heal?0xd9462b:type==='mod'?0x626b74:0xcba052
  b.part(soft,color,0,.092,0,.335,.16,.245)
  b.box(graphite,0,.132,0,.338,.024,.248)
  for(const side of [-1,1]){
    b.box(trim,side*.126,.091,0,.03,.175,.255)
    b.box(steel,side*.126,.159,.127,.043,.041,.013)
  }
  if(heal){
    b.box(bone,0,.175,0,.131,.008,.039).box(bone,0,.175,0,.039,.009,.131)
    b.box(bone,0,.071,.124,.084,.021,.008).box(bone,0,.071,.124,.021,.081,.008)
  }else{
    b.box(bone,0,.173,0,.169,.008,.13)
    for(let i=0;i<5;i++)b.box(trim,-.055+i*.026,.178,0,.012,.007,.074)
  }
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
