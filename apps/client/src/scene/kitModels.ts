import * as T from 'three'
import {mistProjector} from './mist.js'
import {paintSupply} from './supplyFrames.js'
import {bloomModel} from './bloom.js'
import {isScope,modelEnds} from '@rift/game'
import {Batch,hoop,soft,tube} from './geometry.js'

// Art is authored in the supplied sheets' side view. One illustrated unit
// maps to .01 scene units, screen right points down the avatar's local -Z.
const ink=0x1b2026, charcoal=0x33383e, slate=0x515a63, steel=0x838c92, silver=0xc2c9ca
const olive=0x777b58, moss=0x555c44, sand=0xc2a475, khaki=0x95815e
const walnut=0x925334, heartwood=0x613525, copper=0xca8650, orange=0xfa7629, mint=0x97f1df
const sides=[-1,1]
type Line=number[]

export class Paint {
  batch=new Batch()

  // Give the stepped outlines a small bevel so they catch the ambient key.
  panel(color:number,depth:number,points:Line,offset=0){
    const shape=new T.Shape()
    shape.moveTo(points[0],points[1])
    for(let n=2;n<points.length;n+=2)shape.lineTo(points[n],points[n+1])
    shape.closePath()
    const bevel=Math.min(.26,depth*.12)
    const mesh=new T.ExtrudeGeometry(shape,{depth:depth-2*bevel,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1})
    mesh.translate(0,0,-depth/2+bevel)
    this.batch.part(mesh,color,offset*.01,0,0,.01,.01,.01,0,Math.PI/2)
    mesh.dispose()
  }
  block(color:number,x:number,y:number,w:number,h:number,d:number,angle=0){
    this.batch.part(soft,color,0,y*.01,-x*.01,d*.01,h*.01,w*.01,angle)
  }
  rod(color:number,x:number,y:number,length:number,width:number){
    this.batch.part(tube,color,0,y*.01,-x*.01,width*.01,length*.01,width*.01,Math.PI/2)
  }
  mark(color:number,x:number,y:number,w:number,h:number,d:number,angle=0){
    for(const s of sides)this.batch.box(color,s*d*.005,y*.01,-x*.01,.004,h*.01,w*.01,angle)
  }
  rivet(x:number,y:number,d:number,size=1){
    for(const s of sides){
      this.batch.part(tube,ink,s*d*.005,y*.01,-x*.01,size*.015,.006,size*.015,0,0,Math.PI/2)
      this.batch.part(tube,steel,s*(d*.005+.003),y*.01,-x*.01,size*.009,.005,size*.009,0,0,Math.PI/2)
    }
  }
  stripes(x:number,end:number,y:number,d:number,count:number,height=3,color=ink,angle=0){
    const step=(end-x)/count
    for(let i=0;i<count;i++)this.mark(color,x+step*(i+.5),y,step*.53,height,d,angle)
  }
  rim(from:number,to:number,y=5.4){
    this.block(ink,(from+to)*.5,y,to-from,1.5,4.4)
    for(let i=from+.6;i<to;i+=1.67)this.batch.box(slate,0,(y+.9)*.01,-i*.01,.05,.009,.011)
  }
  line(from:number,to:number,y=0,width=3.2,color=slate){
    this.rod(color,(from+to)*.5,y,to-from,width)
    this.rod(ink,to-1.7,y,4,width+1.5)
    this.rod(steel,to-3.6,y,.65,width+1.7)
    this.stripes(to-2.9,to-.5,y,width+1.5,2,1.8,slate)
  }
  notch(x:number,h:number,raised=false){
    this.panel(charcoal,3.2,[x-1.5,h,x-.9,h+3,x+.55,h+3,x+1.5,h])
    this.rivet(x,h+1.3,3.2,.74)
    if(raised)this.block(mint,x,h+3.12,.93,.3,1)
  }
  handle(color:number){
    this.panel(color,5.1,[-.5,-3,4,-4,4.5,-7,1,-17,-5,-15,-2,-8])
    this.mark(ink,-.1,-11.2,3.5,6.7,5.13,-.37)
    this.mark(color,-.1,-11,2.8,6,5.23,-.37)
    this.block(ink,-1.9,-16.2,6.6,.98,5.38,-.33)
    this.block(charcoal,6.3,-9.3,7,1.1,1.5)
    this.block(charcoal,9.7,-7,.9,5.4,1.5,.1)
  }
  lattice(color:number,x:number,open=false){
    this.block(slate,(x+6)/2,-.25,6-x,3.55,3.45)
    this.panel(color,5.4,[x-13,2.5,x+3,2.5,x+3,-2,x-1,-2,x-13,-13,x-16,-13,x-16,2.2])
    for(const s of sides){
      const cover=[x-13,-2.2,x-4.6,-2.2,x-13,-9.7]
      this.panel(open?charcoal:ink,.5,cover,s*2.81)
      this.panel(color,.7,[x-13.3,-10,x-4.8,-2.6,x-3.4,-2.6,x-13.3,-11.4],s*2.96)
    }
    this.block(ink,x-16.2,-5.4,1.4,16,6.2)
    this.stripes(x-14.7,x+.6,.3,5.6,open?3:2,.84)
    this.rivet(x-14.2,-3.6,5.55)
    this.rivet(x-14.2,-11,5.55)
  }
  solid(color:number,end=-31){
    this.panel(color,6.45,[end,2,end+14,2,end+17,1,0,3,2,-2,-10,-4,end,-13])
    this.block(ink,end,-5.4,1.6,15.6,6.6)
    this.mark(slate,end+7,.5,12,.52,6.52)
    this.rivet(end+2,-1.2,6.5)
  }
  wood(end:number){
    this.panel(walnut,5.8,[end,.4,end+17,1.9,end+20,1,-8,2,3,5,7,4,7,-2,1,-2,-5,-4,-9,-9,-14,-7,end,-15])
    this.block(ink,end,-7.3,1.4,15.7,6.15,.05)
    this.mark(copper,end+9,.06,15,.67,5.85,.084)
    this.mark(heartwood,end+8,-6.2,13,.62,5.85,.18)
    this.mark(heartwood,end+5,-8.8,8,.47,5.85,.26)
    this.mark(copper,end+4,-10,6,.48,5.85,.26)
    this.stripes(-12,-7,-4.9,5.9,5,3.6,heartwood,-.48)
    this.rivet(end+4,-3,5.86,.82)
    this.block(ink,6,-6.5,8,1.2,1.4)
    this.block(ink,1.5,-4.3,1.4,4,1.4,.24)
    this.block(ink,10,-4.3,1.4,4,1.4,-.24)
  }
}

// Reuse identical decorative shapes in the base mesh and the animated view model.
const cells:Record<string,[number,number,number,number,number,number]>={
  aurora:[13,-5,10,8,.8,0x375b66],ember:[-12,-5,16,8.5,5,0x884634],iris:[-13,-6,14,8,1.6,0x4b6050],
  pulse:[13,-4,16,7.6,3,slate],helix:[-10,-4,15,8.4,2.8,sand],
  forge:[13,-4,18,7.9,7.6,charcoal],echo:[13,-5,16,8.5,3.5,sand],
  flux:[12,-4,16,4.8,4.2,slate],drift:[13,-4,18,5,2.3,charcoal],
  vectora:[17,-12,12,5,-3.5,slate],prism:[14,-3,11,7.5,1.7,slate],
  relay:[12,-4,12,7.8,.3,slate],arc:[12,-4,15,8.9,.8,charcoal],
  dragon:[14,-3,12,8,1.7,charcoal],frost:[14,-3,17,9.4,4.3,slate],
  storm:[14,-5,14,9,.3,olive],atlas:[12,-5,13,10,2.6,charcoal]
}

function addCell(p:Paint,id:string,mods:string[]){
  const [x,y,h,w,dx,c]=cells[id]
  const ext=mods.includes('extended')||mods.includes('combo')
  const d=id==='storm'?11:id==='atlas'?14:5.38
  const height=h+(ext?4:0),bend=id==='forge'||id==='flux'?.21:.49
  const r=w*.5
  const y1=y-height*.55,y2=y-height,x1=x+dx*bend,x2=x+dx
  p.panel(c,d,[x-r,y,x+r,y,x1+r,y1,x2+r,y2+dx*.21,x2-r,y2-dx*.21,x1-r,y1])
  if(c===sand){
    for(let i=0;i<4;i++)p.mark(khaki,x+dx*(i+.6)/4,y-height*(i+.6)/4,w-.6,.52,d+.11,.14)
    p.stripes(x+dx*.5-r+.7,x+dx*.5+r-.7,(y+y2)*.5,d+.07,4,height-2,khaki,Math.atan(dx/height))
  }else if(id==='atlas'){
    p.block(slate,x+1,y-6.9,10.8,14,15,.22)
    p.stripes(x-3,x+4,y-7,15.14,3,10,ink,.22)
  }else if(id==='storm'){
    p.block(moss,x,y-1.9,10,3,11.62)
    p.mark(khaki,x+.1,y-3.1,7.5,.83,11.68)
    p.mark(moss,x+.4,y-8.2,8.5,.75,11.1,.73)
  }else{
    for(let i=0;i<3;i++){
      const left=(i-1)*w*.265
      for(const s of sides){
        const u=x+left,v=x1+left,w2=x2+left
        p.panel(i===2?steel:ink,.35,[u-.31,y-.3,u+.31,y-.3,v+.31,y1,w2+.31,y2+.85,w2-.31,y2+.85,v-.31,y1],s*(d*.5+.07))
      }
    }
  }
  p.block(ext?khaki:ink,x2,y2+.04,w+.64,1,d+.46,Math.atan(dx/(height*.93)))
}
export function kitCell(id:string,mods:string[]):Batch|null{
  if(!cells[id])return null
  const p=new Paint()
  addCell(p,id,mods)
  return p.batch
}

function frame(p:Paint,id:string,mods:string[]){
  switch(id){
    case 'pulse':
      p.lattice(sand,-12)
      p.panel(olive,7.6,[-6,3.6,0,5,20,5,20,-5,17,-8,10,-8,9,-5,-4,-5,-6,-2])
      p.handle(sand)
      p.mark(slate,11,1.1,13,3,7.7)
      p.mark(ink,12,1.1,9.9,1.6,7.8)
      p.mark(silver,12.5,1.1,6,.66,7.9)
      p.mark(orange,1.4,-2,1.6,.9,7.75)
      p.rivet(-2,-2,7.6)
      p.block(olive,33,.52,26,8.9,7.9)
      p.stripes(22,46,2.75,8.02,5,1)
      p.stripes(22,46,-.55,8.02,17,3,khaki)
      p.block(ink,33,-3.72,24,1,6)
      p.rim(-3,45)
      p.notch(-1,6.1)
      p.notch(43,6.1,true)
      p.line(46,59)
      break
    case 'helix':
      p.panel(olive,7.8,[-30,4,-25,5,17,5,19,3,33,3,33,-2,23,-3,17,-4,5,-4,0,-5,-7,-6,-19,-8,-23,-12,-24,-16,-28,-16])
      p.block(ink,-29,-6,1.6,20,7.7,.1)
      p.mark(moss,-19.8,2.5,15.4,1.7,7.9)
      p.mark(ink,-6.7,2.5,8,1.4,7.9)
      p.mark(khaki,-21,-2,11,1,8)
      p.panel(olive,5.1,[1,-3,7,-3,1,-15,5,-15,16,-3,20,-3,7,-17,-4,-17])
      p.panel(charcoal,8.1,[12,5,29,5,32,3,32,-1,13,-1])
      p.mark(ink,21,2.3,13,1.9,8.2)
      p.mark(orange,28.1,.08,3,.7,8.2)
      p.rivet(-26,2,7.86)
      p.rivet(-15,-3.6,7.86)
      p.rim(3,27)
      p.notch(4,6.3)
      p.notch(26,6.3,true)
      p.line(31,49,.5)
      if(!mods.some(m=>['half','tilted','grip','thumb','light'].includes(m)))p.block(olive,29,-8,4,12,5,.06)
      break
    case 'forge':
      p.lattice(charcoal,-12,true)
      p.panel(slate,7.8,[-8,1,-3,5.5,23,5.5,24,-2,14,-3,11,-5,-7,-4])
      p.handle(charcoal)
      p.mark(ink,8,2.2,19,1.1,8)
      p.mark(steel,5,.15,14,.73,8.2,.18)
      p.rivet(-4,-1.6,7.8)
      p.rivet(13,-.56,7.8)
      p.mark(orange,18.5,4.5,2,.9,7.96)
      p.block(ink,30,.23,17,8,8)
      p.block(charcoal,30,-.82,16.5,4,8.8)
      p.stripes(23,38,2.66,8.15,5,1.1,slate)
      p.stripes(23,38,-1.2,8.91,8,3.1,ink,-.28)
      p.rim(-1,18)
      p.rim(24,37)
      p.rod(slate,43,2.1,12,2.3)
      p.line(38,64,-.43,3)
      p.notch(53,1.3,true)
      p.block(ink,53,3.2,1.2,5.1,2)
      break
    case 'echo':
      p.lattice(slate,-13,true)
      p.handle(charcoal)
      p.panel(slate,7.2,[-10,2.6,-7,5.4,21,5.4,23,3.4,23,-5,20,-8,9,-8,8,-4,-9,-4])
      p.mark(steel,6,2.45,26,1.53,7.4)
      p.mark(charcoal,6.4,1.7,25,1.3,7.53)
      p.rivet(14,.5,7.55,2.3)
      p.rivet(6.3,-2.32,7.54,1.4)
      p.mark(orange,-.65,-2.4,2,.86,7.54)
      p.block(khaki,32,.45,19,8,7.6)
      p.stripes(24,40,2.19,7.65,5,1.54)
      p.stripes(24,40,-1.27,7.65,12,2.1,charcoal)
      p.rim(-7,39)
      p.notch(-6,6.18,true)
      p.notch(38,6.18)
      p.line(41,51)
      break
    case 'vectora':
      p.block(ink,-13,2,20,3,4.6)
      p.panel(khaki,4,[-24,2,-17,2,-13,5,-3,5,-3,2,-11,2,-15,-1,-22,-1,-22,-13,-25,-13])
      p.block(ink,-25,-6,3.3,16,5.4)
      p.block(khaki,-20,-6,2,12,3,-.24)
      p.handle(sand)
      p.panel(sand,7.6,[-1,4,31,4,31,-3,24,-4,19,-15,6,-15,13,-1,2,-1])
      p.block(charcoal,14,3,34,5,8.2)
      p.mark(ink,17.5,2.52,6,3,8.45)
      p.mark(orange,10,1.75,2.5,.72,8.4)
      p.mark(khaki,16,-6.2,4.36,.85,7.68,.94)
      p.mark(khaki,13.5,-6.2,4.36,.85,7.68,-.94)
      p.block(khaki,1,-2.4,5.3,3.6,4.5)
      p.rivet(3,2.1,8.2,1.4)
      p.rivet(27,1.95,8.2,1.3)
      p.rivet(10,-13,7.62)
      p.block(charcoal,4,-14.3,10,1.5,3,-.34)
      p.rim(-2,30)
      p.notch(0,6.25,true)
      p.notch(27,6.25)
      p.line(30,36)
      break
    case 'drift':
      p.block(moss,-16,1.2,23,3.6,5.6)
      p.block(moss,-27,-3.5,3,13,5.8)
      p.block(moss,-16,-5.62,24,2.4,4.5,.37)
      p.block(ink,-28.3,-3.54,1.2,13,6.1)
      p.block(moss,-13.75,-2,2.1,8.4,5,.31)
      p.handle(moss)
      p.panel(olive,7.63,[-7,4,10,4.5,33,4.5,35,-2,18,-3,18,-7,8,-7,6,-4,-5,-3])
      p.block(moss,14,3.65,39,2.72,7.94)
      p.mark(slate,11,.27,7.55,3,7.82)
      p.mark(orange,-.8,-2.2,1.91,.79,7.8)
      p.rivet(11,.26,7.8)
      p.stripes(20,33,.42,7.72,9,2.6,charcoal)
      p.rim(-4,18)
      p.notch(-1,6)
      p.notch(31,5,true)
      p.line(34,42)
      break
    case 'flux':
      p.handle(charcoal)
      p.block(ink,-7.3,-2,5.5,9,6.7)
      p.block(ink,-10.6,-4,2.31,15,5.3,-.02)
      p.block(charcoal,7,-1.5,24,9,7.78)
      p.rod(slate,11,3.25,33,5.13)
      p.rod(steel,11.7,4.1,27,2)
      p.mark(ink,8,1.5,21,.87,7.91)
      p.mark(orange,3,-2,4,.57,8)
      p.rivet(10,-3.25,7.8)
      p.rivet(-3,-1.8,7.88)
      p.panel(sand,8,[19,3,30,3,30,-6,28,-7,28,-3,19,-3])
      if(!mods.some(m=>['half','tilted','grip','thumb','light'].includes(m))){
        p.block(khaki,24,-8.3,4.27,11,5.3)
        p.stripes(22,26,-9,5.39,4,6,sand)
      }
      p.line(30,38,.66)
      p.notch(1,5.4)
      p.notch(29,5.37,true)
      break
  }
}

function longFrame(p:Paint,id:string){
  switch(id){
    case 'prism':
      p.lattice(sand,-14)
      p.handle(khaki)
      p.panel(sand,6.7,[-7,1,44,2.5,45,-2,25,-2,12,-4,-7,-4])
      p.block(slate,11,3.15,21,3.4,5.47)
      p.block(sand,-4,-4.7,6,2.2,5.3)
      p.mark(khaki,33,-.4,16,1.16,6.83)
      p.stripes(28,41,1.41,6.9,5,.87)
      p.rivet(7,-1,6.92)
      p.rivet(20,-1,6.92)
      p.line(43,70,1.3,2.82)
      p.block(ink,45,1,1.8,6,7)
      p.block(slate,54,1,1.3,5,3.88)
      p.notch(54,3,true)
      p.rim(3,18,5)
      break
    case 'relay':
      p.solid(charcoal,-33)
      p.handle(charcoal)
      p.panel(slate,7.4,[-7,4,21,4,21,-4,9,-7,-6,-4])
      p.rim(-2,18,4.7)
      p.mark(ink,9,1,11,1.84,7.43)
      p.mark(steel,8,1,7.3,1,7.52)
      p.rivet(-4,-1.66,7.58)
      p.rivet(6,-3.4,7.5)
      p.line(47,71)
      p.block(khaki,35,.45,31,7.42,8)
      p.block(sand,35,.15,30,2.56,8.13)
      p.rim(20,49,4.3)
      p.stripes(22,49,2.1,8.2,10,1.15)
      p.stripes(22,49,-1.8,8.2,10,1.1)
      p.block(ink,42,-4.18,7,1.95,5.9)
      p.rod(slate,52,-6.7,23,2)
      p.block(charcoal,41,-6.39,5,4.53,6,-.12)
      p.rivet(41,-6,6.1)
      p.rod(charcoal,62,-6.7,1.6,3.33)
      break
    case 'arc':
      p.solid(charcoal,-32)
      p.handle(slate)
      p.panel(slate,7,[-6,4,19,4,23,2,23,-3,9,-6,-3,-4])
      p.mark(steel,7,1.3,19,1.2,7.1)
      p.mark(ink,9,.3,19,.5,7.2)
      p.rivet(5,-2,7.14)
      p.rim(-3,18,4.7)
      p.line(44,73,.5)
      p.block(slate,36,.54,26,7.5,6.75)
      p.block(ink,36,-2.8,24,1.4,7)
      p.stripes(32,48,2,6.82,4,1.26)
      p.mark(steel,13,10,10,2.63,6.75,-.06)
      p.mark(charcoal,18,6.6,1.3,8.24,6.75,.1)
      p.notch(49,4,true)
      p.block(ink,50,.75,2.25,6.6,7.1)
      break
    case 'dragon':
      p.panel(khaki,5.97,[-30,1,-3,1,-3,-2,-28,-2,-28,-11,-5,-10,-5,-13,-30,-14])
      p.block(ink,-31,-6.3,1.4,15,6)
      p.block(walnut,-20,1.84,12,3.76,6.4)
      p.block(khaki,-19,-5.4,4,11,5.2,-.07)
      p.panel(khaki,5.36,[-6,-1,3,-2,-1,-14,-8,-12])
      p.mark(sand,-4,-5,3,7,5.4,-.32)
      p.block(slate,7.7,1.6,31,7.9,7.8)
      p.mark(steel,8,1.33,17,1.56,7.89,.09)
      p.rivet(-1,-.45,8.03)
      p.rivet(18,.61,8.03,1.48)
      p.rim(-4,15,5.1)
      p.line(42,80,.44,2.8)
      p.rod(slate,53,2.6,18,1.51)
      p.panel(khaki,7.2,[23,4.6,47,4.13,47,-1.37,23,-3.2])
      p.mark(sand,29,1.89,8,1.24,7.28)
      p.stripes(32,46,1.34,7.3,4,1.07)
      p.stripes(29,46,-.54,7.3,4,.91)
      p.block(ink,48,.5,1.4,6,7)
      p.notch(71,2,true)
      break
    case 'surge':
      p.panel(charcoal,7,[-34,0,-24,0,-18,1,-8,-3,-4,2,15,2,17,1,51,1,51,-4,7,-5,0,-6,-4,-13,-9,-12,-12,-9,-26,-11,-29,-14,-34,-14])
      p.block(ink,-35,-6.8,2.4,16,7.4)
      p.panel(slate,7.5,[-30,2,-15,2,-18,-6,-29,-6])
      p.mark(ink,-24,-1.78,1.11,5.1,7.58)
      p.rivet(-24,-2,7.8,1.6)
      p.rod(steel,13,3.4,26,3.5)
      p.line(49,85,1.81,3.97)
      p.mark(slate,32,-.17,31,.84,7.14)
      p.block(ink,6,-6.3,1,5.6,1.8,.26)
      p.block(ink,9.7,-8.7,9.4,1.4,1.6)
      p.block(ink,14,-6.2,1.1,5.2,1.8,-.16)
      p.rim(4,20)
      p.rivet(4,1,8.2,1.36)
      break
    case 'zenith':
      p.wood(-35)
      p.panel(walnut,5.4,[3,4,53,2.66,63,1,64,-1,10,-3,3,-3])
      p.mark(copper,31,.24,33,.6,5.51,.024)
      p.mark(heartwood,23,-1.34,26,.48,5.54,.046)
      p.mark(copper,44,-.58,12,.29,5.53,.03)
      p.rod(ink,14,3.52,28,2.65)
      p.rim(3,22,4.3)
      p.rivet(5,1.27,6.12)
      p.rivet(24,-.76,5.51)
      p.block(charcoal,54,.8,2,5.18,6.04)
      p.line(63,80,.91,2.47)
      p.notch(77,2.3,true)
      break
    case 'frost':
      p.lattice(moss,-12)
      p.handle(charcoal)
      p.panel(slate,8,[-7,3,-4,5,22,5,22,-4,11,-4,-5,-4])
      p.rim(-1,21)
      p.mark(steel,6,1.8,17,.9,8.2,.16)
      p.rivet(-4,-1.6,8.06)
      p.rivet(13,.05,8.06,1.14)
      p.line(37,61,0,3.65)
      p.block(moss,31,1.1,21,8.24,8.32)
      p.rim(22,39,5.3)
      p.stripes(21,41,3,8.43,5,1.6)
      p.stripes(21,41,-.85,8.4,13,4.1,charcoal)
      p.notch(40,4.6,true)
      break
    case 'twin':
      p.wood(-33)
      p.panel(steel,6.42,[2,4,16,5,21,2,19,-3,2,-3])
      p.mark(silver,9,-1,10,1.49,6.53)
      p.rivet(16,-.75,6.48,1.42)
      p.rod(ink,42,4,61,3.1)
      p.rod(charcoal,43,.75,59,3.15)
      p.block(walnut,31,-1,25,5.09,6.66)
      p.mark(copper,31,.4,20,.57,6.8)
      p.mark(heartwood,29,-1.8,15,.51,6.8)
      p.block(orange,69,5.73,.9,.63,1.3)
      break
    case 'scatter':
      p.wood(-33)
      p.panel(slate,6.67,[0,3,6,5,24,5,24,-3,6,-3,0,-4])
      p.mark(ink,14,2.3,10,2,6.74)
      p.mark(steel,15,1.51,7,.64,6.97)
      p.rivet(4,-1.01,6.69)
      p.rod(ink,45,2.84,43,3.8)
      p.rod(slate,41,-1,37,3.8)
      p.block(steel,45,3.57,26,2.84,4.33)
      p.stripes(32,58,3.61,4.44,13,1.37)
      p.block(walnut,41,-1.86,17,4.73,6.33)
      p.stripes(33,49.5,-1.86,6.39,11,4.52,heartwood)
      p.notch(64,4,true)
      break
  }
}

function special(p:Paint,id:string,ext:boolean){
  switch(id){
    case 'storm':
      p.solid(charcoal,-33)
      p.handle(slate)
      p.block(slate,13,-.05,47,10.4,9.9)
      p.mark(charcoal,7,2.3,23,2,10)
      p.mark(steel,5,2,19,.6,10.1)
      p.rivet(-4,2,10)
      p.rivet(12,1,10)
      p.block(charcoal,36,-.34,29,8.3,11.18)
      p.mark(slate,35,.35,24,1.4,11.38)
      p.rivet(40,-1,11.33,2.3)
      p.stripes(30,48,2.72,11.27,7,1.1)
      p.block(ink,30,7.4,1.63,6.8,2.1)
      p.block(slate,25,10.4,12.7,2.2,2.9,-.16)
      p.rim(-3,15)
      p.line(47,73)
      p.rod(slate,52,-3,15,2.7)
      p.rod(steel,38,-5,31,2.3)
      p.notch(51,3,true)
      break
    case 'atlas':
      p.lattice(olive,-14,true)
      p.handle(olive)
      p.panel(olive,9,[-8,4,24,5,29,3,30,-3,16,-5,5,-5,-7,-4])
      p.mark(moss,5,2.25,20,2.6,9.18)
      p.mark(ink,15,1.7,8,2,9.32)
      p.rivet(-3,-.33,9.07)
      p.block(olive,34,.3,24,9.34,9.28)
      p.stripes(24,44,2.9,9.47,4,1.35)
      p.stripes(24,44,.52,9.47,6,1.22)
      p.stripes(24,44,-2.14,9.39,12,2.1,charcoal,-.31)
      p.rim(-5,40)
      p.line(46,57)
      p.notch(5,6.24)
      p.notch(43,4.56,true)
      break
    case 'bolt':
      p.block(khaki,7,0,27,6,5.6)
      p.panel(sand,5.63,[-5,0,18,1,20,-2,5,-3,2,-15,-4,-15,-1,-3])
      p.mark(khaki,.07,-9.1,4,8,5.71,-.23)
      p.block(ink,-2.3,-14,6.63,1.1,5.9)
      p.block(slate,-3,-17,4.9,ext?13:9,4.4,-.22)
      p.block(ink,9,2.54,20,3.13,5.9)
      p.block(charcoal,15,-4.3,7,3.7,5.2)
      p.stripes(12,18,-4.3,5.29,5,2,slate)
      p.rim(-4,14,4.7)
      p.mark(orange,9,2.57,4,.6,6)
      p.line(19,25,1.45,2.6)
      break
    case 'nova':
      p.panel(slate,6.21,[-6,-1,-4,5,3,5,4,3.6,24,3.6,23,-2,1,-3,-5,-3])
      p.handle(charcoal)
      p.mark(ink,11,2.59,13,1.02,6.36)
      p.mark(steel,12,-1.1,16,.68,6.38)
      p.stripes(-5,2,.8,6.41,7,4.24,charcoal,-.35)
      p.rivet(-2,2.1,6.46)
      p.notch(22,3.4,true)
      p.block(ink,-1.6,-16.5,7.4,ext?3:1.7,6.1,-.11)
      break
  }
}

function accents(p:Paint,id:string,mods:string[]){
  const end=modelEnds[id]
  const tail=id==='flux'?19:id==='vectora'?25:31
  const ctr=id==='twin'?2.3:id==='scatter'?2.82:id==='surge'?1.8:id==='prism'||id==='bolt'||id==='nova'?1.3:.31
  if(mods.includes('heavy')){
    p.block(khaki,6-tail,-4.3,20,13,9)
    p.block(ink,1-tail,-5,8,16,9.34)
    p.mark(sand,7-tail,-3.2,11,2,9.47)
  }else if(mods.includes('stock')){
    p.block(charcoal,8-tail,2,17.3,3.26,7.7)
    p.block(olive,-tail,-4.5,3.2,15.55,7.7)
    p.stripes(1-tail,16-tail,2,7.8,6,1.85,steel,.3)
  }else if(mods.includes('cheek'))p.block(moss,-20,3.2,16,5.7,8.5)
  else if(mods.includes('loops')){
    p.block(heartwood,-22,-4,14,8.71,7.2)
    p.stripes(-28,-16,-4,7.42,6,6.8,copper)
  }
  const grip=mods.find(m=>['tilted','thumb','grip','light','half'].includes(m))
  if(grip){
    const at=Math.min(36,end-11)
    const tilt=grip==='tilted'?-.49:grip==='thumb'?.43:grip==='light'?-.31:0
    const size=grip==='half'?8:grip==='light'?9:13
    p.block(ink,at,-4.43,8,2,5.53)
    p.block(grip==='half'?heartwood:charcoal,at,-4.1-size*.41,5.62,size,4.48,tilt)
    p.block(ink,at+Math.sin(tilt)*size*.4,-4.6-size*.8,6.24,1.8,5.12,tilt)
  }
  if(mods.includes('suppressor')){
    p.rod(charcoal,end+8.3,ctr,18,6.2)
    p.rod(ink,end+16.6,ctr,1.43,6.6)
    p.rod(ink,end+2.2,ctr,1,6.55)
  }else if(mods.includes('compensator')||mods.includes('brake')){
    p.rod(slate,end+3.4,ctr,8,6.65)
    p.stripes(end,end+7,ctr,6.71,3,3,ink,-.32)
  }else if(mods.includes('shroud')||mods.includes('choke')||mods.includes('duck')){
    p.rod(ink,end+3.88,ctr,9,5.56)
    p.rod(steel,end+2.8,ctr,1.33,5.8)
  }

  // Preserve the same screen center as the first-person sight overlay.
  if(mods.some(isScope)){
    p.block(ink,9,6.34,21,3.56,5.86)
    p.rod(slate,10,13.6,28,4.9)
    p.rod(charcoal,1,13.6,9.4,6.52)
    p.rod(charcoal,23,13.6,9.7,8.94)
    p.rod(ink,27,13.6,2,9.26)
    p.rod(steel,22,13.6,.54,9.17)
    for(const x of [5,15])p.block(ink,x,11,2.47,8.2,6.11)
    p.block(slate,10,16.5,3.41,4,3.3)
    p.rivet(10,13.6,6.18,2.8)
  }else if(mods.includes('holo')||mods.includes('dot')){
    const x=id==='bolt'||id==='nova'?4.19:8
    p.block(ink,x,7.8,11.21,2.2,6.34)
    if(mods.includes('holo')){
      for(const s of sides)p.batch.part(soft,khaki,s*.049,.137,-x*.01,.013,.1,.068)
      p.block(charcoal,x,18.1,6.8,1.62,10.85)
    }else{
      for(const i of [0,1])p.batch.part(hoop,i?ink:slate,0,.136,-(x+i)*.01,.114,.114,.114)
      p.block(charcoal,x+1,9.41,7.54,1.57,6.6)
    }
  }
}

export function kitModel(id:string,mods:string[],separate:boolean){
  if(id==='mist')return mistProjector()
  if(id==='orb')return bloomModel()
  const p=new Paint()
  paintSupply(p,id)
  frame(p,id,mods)
  longFrame(p,id)
  special(p,id,mods.includes('extended')||mods.includes('combo'))
  if(!separate&&cells[id])addCell(p,id,mods)
  accents(p,id,mods)
  return p.batch
}
