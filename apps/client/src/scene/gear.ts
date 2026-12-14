import * as T from 'three'
import {Batch,hoop,oval,padded,soft,suitProfile,tube} from './geometry.js'
import type {Player} from '@rift/game'
import type {Models} from './pilot.js'

const black=0x1b2022,coal=0x424743,steel=0x646b6b,silver=0xb2b2a6,amber=0xb47e46
const olive=0x737862,moss=0x444c39,sage=0xa09977,brown=0x64503c,khaki=0x987b5c,sand=0xbda888
const {PI}=Math
const both=[-1,1]

function strap(b:Batch,c:number,x:number,width:number,points:number[][]){
  for(let i=1;i<points.length;i++){
    const [y,z]=points[i-1],[ny,nz]=points[i]
    b.box(c,x,(ny+y)/2,(nz+z)/2,width,Math.hypot(ny-y,nz-z)+.005,.011,Math.atan2(nz-z,ny-y))
  }
}

function buckle(b:Batch,x:number,y:number,z:number,color:number){
  const d=Math.sign(z)
  b.box(black,x,y,z,.053,.054,.018)
   .box(color,x,y,z+d*.01,.042,.033,.009)
   .box(black,x,y,z+d*.016,.025,.016,.006)
}

// Keep the same socket name in old replays and head-clearance checks.
export {hood} from './portrait.js'

// Small recessed marks and roll ends don't need full sphere/torus meshes.
const vent=new T.SphereGeometry(.5,8,4)
const binding=new T.RingGeometry(.358,.49,14)
function helmet(level:number){
  const b=new Batch()
  const shell=level===1?0xac9b7e:level===2?olive:coal
  const rim=level===1?brown:level===2?moss:black
  const dome=suitProfile([[.172,.05,.074],[.158,.16,.196],[.124,.237,.266],
    [.082,.278,.315],[.032,.294,.347],[.014,.294,.348],[.002,.282,.342]])
  b.part(dome,shell,0,0,.007)
   .part(tube,rim,0,.011,.008,.302,.018,.35)
   .part(soft,rim,0,-.008,.133,.214,.092,.079,.24)
   .part(soft,shell,0,-.004,.149,.196,.07,.068,.22)
  for(const s of both){
    b.beam(rim,[s*.128,.006,.094],[s*.107,-.071,-.01],.019)
     .beam(rim,[s*.121,.014,-.069],[s*.099,-.109,-.073],.016)
     .beam(rim,[s*.107,-.07,-.01],[s*.092,-.11,-.078],.016)
     .beam(rim,[s*.094,-.109,-.074],[s*.032,-.134,-.101],.017)
     .box(silver,s*.106,-.081,-.069,.013,.014,.026)
  }
  b.part(soft,rim,0,-.132,-.104,.082,.02,.039)
  if(level===1){
    for(const s of both){
      b.part(soft,brown,s*.144,.048,.006,.018,.038,.158,.09)
       .part(soft,khaki,s*.15,.046,.003,.012,.022,.151,.09)
       .part(padded,black,s*.065,.05,-.147,.141,.094,.064,.162,-s*.28,-s*.1)
       .part(padded,0xb3a581,s*.065,.05,-.157,.13,.082,.062,.16,-s*.28,-s*.1)
       .part(padded,0x35484e,s*.065,.051,-.17,.112,.068,.046,.18,-s*.28,-s*.1)
       .part(soft,0x8dabb2,s*.075,.064,-.191,.012,.036,.004,.18,-s*.28,-.24)
      for(const z of [-.066,.006,.078])
        b.part(vent,rim,s*.079,z===.006?.147:.132,z,.025,.009,.046,0,0,-s*.47)
    }
    b.part(soft,black,0,.07,-.178,.033,.032,.018)
  }else{
    b.part(soft,rim,0,.085,-.131,.091,.113,.023,.52)
     .part(soft,shell,0,.085,-.146,.074,.102,.019,.52)
     .box(black,0,.087,-.159,.046,.055,.011,.52)
     .box(steel,0,.086,-.165,.026,.046,.006,.52)
    for(const s of both){
      b.part(soft,rim,s*.134,.041,0,.044,.051,.163)
       .box(shell,s*.157,.044,0,.008,.027,.14)
       .part(tube,black,s*.124,-.037,.016,.134,.037,.134,0,0,PI/2)
       .part(padded,rim,s*.152,-.036,.016,.056,.144,.114)
       .part(padded,shell,s*.17,-.038,.017,.038,.117,.096)
       .part(tube,rim,s*.192,-.041,.016,.052,.01,.052,0,0,PI/2)
       .part(tube,steel,s*.198,-.041,.016,.022,.006,.022,0,0,PI/2)
       .beam(black,[s*.158,.045,-.038],[s*.185,-.036,.003],.012)
      for(let j=0;j<4;j++)b.box(level===3&&j===1?amber:black,s*.162,.042,-.055+j*.034,.006,.017,.013)
    }
    if(level===2){
      b.part(soft,moss,0,.014,-.134,.252,.022,.13,.099)
       .part(soft,olive,0,.027,-.136,.234,.017,.105,.099)
       .beam(black,[.185,-.059,.018],[.142,-.097,-.153],.011)
       .beam(black,[.142,-.097,-.153],[.052,-.093,-.167],.01)
       .part(soft,black,.043,-.093,-.167,.046,.024,.027)
      for(const s of both)b.part(soft,moss,.091*s,.003,.11,.055,.134,.081,-.28,.22*s)
    }else{
      b.part(soft,black,0,-.036,-.14,.291,.181,.096,.1)
       .part(soft,0x50565d,0,-.041,-.153,.274,.16,.095,.11)
       .part(soft,black,0,-.021,-.198,.243,.071,.023,.11)
       .part(soft,0x302f2c,0,-.022,-.207,.213,.043,.016,.11)
       .box(0x677271,-.053,-.022,-.216,.013,.032,.005,.11,0,-.42)
       .box(amber,.072,-.104,-.203,.012,.029,.006,.11,0,-.19)
      for(const s of both){
        b.part(soft,rim,s*.133,-.018,-.099,.051,.135,.132,0,.16*s)
         .part(tube,steel,s*.163,.004,-.105,.041,.012,.041,0,0,PI/2)
         .box(amber,s*.078,.117,-.083,.013,.018,.074,.71,0,-s*.41)
         .box(amber,s*.078,.086,.115,.015,.051,.021,-.47,.48*s)
      }
    }
  }
  return b
}

// Cut the top corners back towards the collarbones. Only deform the two
// shared prototypes; the finished carrier still draws as one cached mesh.
function panelCut(source:T.BufferGeometry){
  const panel=source.clone()
  const p=panel.attributes.position
  for(let i=0;i<p.count;i++){
    const y=p.getY(i)
    const taper=1-.29*T.MathUtils.smoothstep(y,.13,.5)-.09*T.MathUtils.smoothstep(-y,.2,.5)
    p.setX(i,p.getX(i)*taper)
  }
  panel.computeVertexNormals()
  return panel
}
const liner=panelCut(padded),cover=panelCut(soft)

function vest(level:number){
  const b=new Batch()
  const fabric=level===1?steel:level===2?olive:coal
  const web=level===1?coal:level===2?moss:0x736749
  const trim=level===1?0x898e93:level===2?sage:khaki
  const light=level===1
  if(!light){
    for(const face of both){
      b.part(liner,black,0,.328,face*.12,.335,.365,.069)
       .part(cover,fabric,0,.33,face*.131,.316,.345,.061)
       .box(web,0,.416,face*.164,.144,.048,.011)
       .box(level===3?amber:trim,0,.417,face*.171,.094,.021,.007)
      for(let n=0;n<3;n++)b.box(web,0,.293+n*.032,face*.164,.217,.015,.011)
    }
  }else{
    b.box(coal,0,.433,.12,.251,.066,.028)
     .box(steel,0,.425,.134,.165,.032,.011)
  }
  for(const s of both){
    // Light webbing lies directly on cloth. On heavier cuts it follows
    // the plate, then angles inward over the shoulder to meet the back.
    const depth=light?.126:.16
    const x=s*.112
    strap(b,web,x,light?.044:.052,[[.165,.112],[.34,depth],[.439,depth],[.526,.105],[.567,.045],
      [.568,-.047],[.528,-.111],[.439,-depth-.005],[.339,-depth-.005],[.229,light?-.124:-.158]])
    for(const f of both){
      const z=f<0?-depth-.009:depth+.004
      buckle(b,x,.437,z,trim)
      for(let j=0;j<3;j++)b.box(trim,x,.475+j*.022,z+f*(.111-depth)*(j+.8)/2.8,.043,.006,.014,-.53*f)
    }
    // Side adjustments wrap both edges of the plate rather than forming
    // long straight rails between the elbows.
    for(const y of [.18,.263]){
      const side=y>.2?.17:.161
      b.box(web,s*side,y,0,.018,.039,.144)
      for(const f of both)b.box(web,s*(side-.025),y,f*.098,.018,.039,.088,0,-s*f*.69)
    }
    b.part(soft,fabric,s*.172,.213,-.026,.057,.144,.124)
     .part(soft,trim,s*.187,.251,-.026,.041,.052,.126)
    if(level===3){
      b.part(padded,black,s*.224,.502,.005,.183,.133,.237,0,0,-s*.47)
       .part(soft,steel,s*.234,.522,.002,.164,.081,.222,0,0,-s*.47)
       .part(soft,amber,s*.255,.504,.002,.112,.023,.226,0,0,-s*.47)
       .part(soft,coal,s*.135,.536,.013,.064,.081,.199,0,0,-s*.28)
    }
  }
  const n=light?4:3
  b.box(web,0,.173,.111,.309,.081,.038)
  for(let j=0;j<n;j++){
    const width=.312/n,x=width*(j-(n-1)/2)
    const z=(light?-.137:-.161)+.011*(x/.11)**2
    b.part(soft,black,x,.212,z,width-.003,.144,.069)
     .part(soft,level===3?web:fabric,x,.205,z-.01,width-.012,.131,.071)
     .part(soft,trim,x,.238,z-.037,width-.012,.053,.023)
     .box(web,x,.202,z-.049,.018,.062,.008)
     .box(black,x,.213,z-.055,.026,.018,.01)
  }
  if(level===2)b.beam(black,[.182,.258,-.061],[.19,.406,-.045],.01)
  if(level===3)b.part(soft,steel,0,.504,-.112,.159,.071,.064,.21)
  return b
}

function pack(level:number){
  const b=new Batch()
  const fabric=level===1?khaki:level===2?olive:coal
  const web=level===1?brown:level===2?moss:0x706446
  const trim=level===1?sand:level===2?sage:0x978368
  const width=[0,.287,.346,.382][level],depth=[0,.155,.195,.214][level]
  const top=[0,.493,.563,.586][level],bottom=[0,.106,.059,.018][level]
  const back=.151+depth
  const rows=[[top,.35,.52],[top-.024,.72,.74],[top-.072,.91,.94],
    [top-.136,1,.98],[bottom+.154,1.025,1],[bottom+.049,1,1],[bottom+.015,.91,.91],[bottom,.58,.69]]
  b.part(suitProfile(rows.map(([y,w,d])=>[y,w*width,d*depth])),fabric,0,0,.151+depth/2)
   .part(hoop,web,0,top,.192,.125,.102,.087)
  for(const s of both){
    strap(b,web,s*.111,.039,[[top-.07,.18],[top+.007,.119],[top-.019,.059],[.23,.07],[bottom+.065,.159]])
    if(level>1){
      const x=s*width*.489
      b.part(padded,web,x,bottom+.157,.247,.108,.246,.164)
       .part(soft,fabric,x,bottom+.151,.257,.116,.204,.163)
       .part(soft,trim,x,bottom+.209,.261,.12,.055,.166)
       .box(web,x+s*.061,bottom+.157,.246,.012,.124,.031)
       .box(black,x+s*.068,bottom+.175,.246,.011,.02,.043)
    }
  }
  const pocketWidth=width*.885
  b.part(padded,web,0,bottom+.13,back-.018,pocketWidth+.016,.238,.153)
   .part(padded,fabric,0,bottom+.126,back-.004,pocketWidth,.219,.158)
   .part(soft,web,0,bottom+.17,back+.074,pocketWidth*.86,.016,.009)
   .box(trim,-pocketWidth*.32,bottom+.153,back+.082,.018,.046,.01)
  // Two bound seam tapes, a reinforced foot and a small folded identification tab.
  for(const s of both){
    strap(b,web,s*pocketWidth*.39,.009,[[bottom+.042,back+.048],[bottom+.09,back+.07],[bottom+.166,back+.07],[bottom+.206,back+.041]])
    b.box(black,s*pocketWidth*.39,bottom+.09,back+.076,.015,.016,.007)
  }
  b.box(web,0,bottom+.031,back+.035,pocketWidth*.73,.026,.021)
   .box(sand,pocketWidth*.24,bottom+.125,back+.077,.044,.024,.005)
   .box(brown,pocketWidth*.24,bottom+.126,back+.081,.031,.006,.004)
  if(level===1){
    for(const s of both){
      b.beam(web,[s*.13,.25,.257],[s*.121,.424,.254],.012)
       .beam(web,[s*.121,.424,.254],[s*.054,.491,.244],.012)
       .part(padded,brown,s*.123,.194,.218,.076,.128,.104)
    }
    b.beam(web,[.029,.481,.26],[.066,.373,.316],.009)
     .beam(web,[.066,.373,.316],[.092,.46,.268],.009)
     .box(sand,.029,.384,.304,.078,.024,.011)
  }else{
    b.part(padded,web,0,top-.106,back-.011,pocketWidth+.022,.189,.144)
     .part(padded,fabric,0,top-.114,back+.007,pocketWidth,.167,.144)
     .box(web,0,top-.114,back+.079,.13,.061,.013)
     .box(trim,0,top-.113,back+.088,.102,.038,.007)
    for(let i=0;i<3;i++)b.box(web,0,bottom+.046+i*.047,back+.076,pocketWidth*.83,.023,.011)
    if(level===2){
      for(const x of [-.054,.054])b.box(moss,x,bottom+.094,back+.083,.012,.13,.005)
      for(const s of both)b.box(trim,s*.028,top-.206,back+.066,.013,.066,.01,.26,0,s*.14)
    }else{
      const rollY=top+.028
      b.part(tube,olive,0,rollY,.27,.158,.463,.158,0,0,PI/2)
      for(const s of both){
        b.part(tube,moss,s*.233,rollY,.27,.14,.01,.14,0,0,PI/2)
        for(const d of [.114,.075,.036])b.part(binding,olive,s*.24,rollY,.27,d,d,1,0,s*PI/2)
        b.part(tube,web,s*.119,rollY,.27,.166,.041,.166,0,0,PI/2)
        strap(b,web,s*.118,.034,[[top+.023,.348],[top-.042,back+.047],[top-.121,back+.081],[bottom+.07,back+.081],[bottom+.019,back+.059],[bottom,.27]])
        buckle(b,s*.118,.353,back+.093,trim)
      }
      b.part(hoop,silver,0,.312,back+.043,.064,.069,.085)
    }
  }
  return b
}

export function gearModel(id:string){
  const level=Number(id.at(-1))
  if(id.startsWith('helmet'))return helmet(level)
  if(id.startsWith('armor'))return vest(level)
  return pack(level)
}

// Shared centered geometry is also used by pickups and inventory renders.
// Move only the wearing instance back to the skeleton's attachment point.
export class Outfit {
  private pieces=new Map<string,T.Mesh>()
  constructor(private lib:Models){}
  private equip(parent:T.Object3D,kind:string,level:number,cut=1){
    const old=this.pieces.get(kind)
    const id=kind+level
    if(old?.name===id){
      // A spectator can change body cut without changing equipment.
      if(kind==='armor')old.scale.x=cut
      return
    }
    if(!old&&!level)return
    old?.removeFromParent()
    this.pieces.delete(kind)
    if(level){
      const next=this.lib.gear(id)
      next.name=id
      // Fit in socket space. Keep the shared ground pickup and the
      // camera/head-clearance skeleton independent of the fitted mesh.
      if(kind==='helmet')next.scale.set(.81,.93,.855)
      if(kind==='armor')next.scale.x=cut
      next.position.copy(next.geometry.userData.anchor).multiply(next.scale)
      if(kind==='helmet')next.position.y+=.012
      // Seat the pack against the jacket instead of the old padded shell.
      if(kind==='pack')next.position.z-=.032
      parent.add(next)
      this.pieces.set(kind,next)
    }
  }
  update(p:Player,head:T.Object3D,chest:T.Object3D,back?:T.Object3D){
    this.equip(head,'helmet',p.helmet.level)
    this.equip(chest,'armor',p.armor.level,p.appearance==='female'?.935:1)
    if(back)this.equip(back,'pack',p.motion==='fall'||p.motion==='chute'?0:p.pack)
  }
}
