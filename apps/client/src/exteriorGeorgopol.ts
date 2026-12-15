import * as T from 'three'
import {exteriorGeorgopol,type CampHallBox} from '@rift/game'
import {surveySite,type HallSite} from './exteriorHall.js'
import {dockMaterial,dockRail} from './exteriorDocks.js'
import {Batch,cube} from './scene/geometry.js'

type Box=Omit<CampHallBox,'kind'>
type Sun={density:T.IUniform<number>,fogTint:T.IUniform<T.Color>}

export function georgopolSite(model=exteriorGeorgopol()){
  const cargo={...model,walls:model.walls.flatMap(dockRail)}
  // The bare bank drops below the lowest step. Include dry ground down
  // to sea level so zero (an empty shadow texel) cannot shade the slope.
  return surveySite([{model:cargo,finish:'rust'}],model.paving,model.clearings,false,[],0)
}

// The surface material and rail profiles are shared with the smaller
// pier. This riverfront has its own solid floor, roof and opening layout.
export function georgopolGeometry(site:HallSite,light:Sun,stone:T.Texture,grit=stone){
  const {base,warehouse,containers}=exteriorGeorgopol()
  const {walls,floors}=site.hall,steps=site.sections[0].steps
  const batch=new Batch(),surface:number[]=[]
  const iron=0x354146,edge=0x68757a,paint=0xe8af3e
  const palette={'brick-red':0xb14632,'oxide-blue':0x336d8d,sand:0xc49554,olive:0x64774f}
  const crate=(b:Box)=>containers.find(c=>Math.abs(b.x-c.x)<=c.w/2&&Math.abs(b.z-c.z)<=c.d/2)
  function add(b:Box,tint:number,finish=5,rx=0){
    batch.box(tint,b.x,b.y,b.z,b.w,b.h,b.d,rx)
    while(surface.length<batch.vertexCount)surface.push(finish)
  }
  for(const b of floors){
    const c=crate(b)
    if(b.kind==='foundation')add(b,0x9a9689,0)
    else add(b,c?palette[c.finish]:0x485957,3)
  }
  for(const b of walls){
    if(b.kind==='rail')add(b,b.h<.13?paint:iron)
    else if(b.kind==='column')add(b,iron)
    else if(b.kind==='partition'){
      const c=crate(b)
      if(c)add(b,palette[c.finish],3)
      else add(b,0x9f774b,1)
    }else add(b,0x99553b,6)
  }
  for(const b of steps)add(b,0x9e988c,0)
  const shell=batch.vertexCount/cube.attributes.position.count*cube.index!.count

  // Offset metal bands wrap the panels without closing the south-facing
  // open box. Doors, locking bars and labels occur only at solid ends.
  for(const c of containers){
    const {x,z,w,d,level,height:h}=c,y=level+h/2
    for(const side of [-1,1]){
      add({x:x+side*(w/2-.034),y:level+.059,z,w:.12,h:.108,d:d+.038},iron)
      add({x:x+side*(w/2-.034),y:level+h-.059,z,w:.12,h:.108,d:d+.038},iron)
      const end=z+side*d/2
      for(const s of [-1,1]){
        add({x:x+s*(w/2-.067),y,z:end-side*.047,w:.16,h:h-.02,d:.16},iron)
        add({x:x+s*(w/2-.062),y:level+h-.116,z:end-side*.08,w:.191,h:.201,d:.19},edge)
      }
      add({x,y:level+h-.077,z:end,w:w-.14,h:.144,d:.095},iron)
      if(side>0&&c.open==='south')continue
      add({x,y,z:end,w:.044,h:h-.13,d:.044},iron)
      for(const u of [-.32,-.095,.095,.32]){
        add({x:x+w*u,y,z:end+.066*side,w:.055,h:h-.19,d:.046},0xb7b9a8)
        add({x:x+w*u,y:y-.43,z:end+.082*side,w:.227,h:.072,d:.048},iron)
      }
      add({x:x+w*.21,y:y+h*.19,z:end+.022*side,w:.30,h:.23,d:.024},0xe0d5b9)
    }
  }

  for(const b of walls){
    if(b.kind==='partition'&&!crate(b)){
      for(const side of [-1,1])add({...b,x:b.x+side*b.w*.33,w:.091,h:b.h+.026,d:b.d+.034},0x524e41)
      continue
    }
    if(b.kind==='column'){
      add({...b,h:.86,w:b.w+.065,d:b.d+.065,y:b.y-b.h/2+.43},paint,4)
      add({...b,h:.11,w:b.w+.14,d:b.d+.14,y:b.y+b.h/2-.058},edge)
      continue
    }
    if(b.kind!=='lintel'&&b.kind!=='sill')continue
    const lintel=b.kind==='lintel',along=b.w>b.d
    const span=Math.max(b.w,b.d),depth=Math.min(b.w,b.d)+.11
    const y=b.y+(lintel?-1:1)*(b.h/2-.071)
    const sill=walls.find(q=>q.kind==='sill'&&b.x===q.x&&b.z===q.z)
    const width=(a:number,b:number)=>along?{w:a,d:b}:{w:b,d:a}
    add({...b,...width(span+.24,depth),y,h:.142},sill?iron:paint,sill?5:4)
    if(!lintel)continue
    const lo=base+(sill?.h??0),hi=b.y-b.h/2
    for(const side of [-1,1]){
      const off=side*(span/2+.076)
      const rail={x:b.x+(along?off:0),z:b.z+(along?0:off),...width(.15,depth)}
      add({...rail,y:(lo+hi)/2,h:hi-lo},iron)
      if(!sill)add({...rail,...width(.17,depth+.045),y:lo+.41,h:.817},paint,4)
    }
    if(!sill){
      add({...b,...width(span+.28,depth+.165),y:hi+.37,h:.41},iron)
      for(let i=0;i<4;i++)add({...b,...width(span-.09,depth+.21),y:hi+.254+i*.072,h:.039},edge)
    }
  }

  // The uprights and diagonal ties lie within the headroom above the
  // loading bay. The centre aisle is clear from the stairs to the rear.
  const top=base+warehouse.head
  for(let j=-3;j<=3;j++){
    const x=warehouse.x+j*4.44,z=warehouse.z
    for(const h of [.13,.83])add({x,y:top-h,z,w:.13,h:.107,d:warehouse.d-.65},iron)
    for(let i=-4;i<=4;i++){
      const angle=Math.atan2(.69,1.56)*(i%2?1:-1)
      add({x,y:top-.48,z:z+i*1.56,w:.083,h:.078,d:Math.hypot(1.56,.69)},edge,5,angle)
    }
  }
  for(const b of steps)if(b.h>.087)add({...b,y:b.y+b.h/2-.038,h:.055,w:b.w+.013,d:b.d+.013},paint)
  const mesh=batch.mesh(dockMaterial(site,light,stone,grit,true))
  mesh.geometry.setAttribute('surface',new T.Uint8BufferAttribute(surface,1))
  mesh.geometry.computeBoundingSphere()
  return {mesh,shell}
}
