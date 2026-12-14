import * as T from 'three'
import {panBowl} from '@rift/game'
import {Batch,hoop,soft,tube} from './geometry.js'

// One baked mesh per prop for the hand, inventory and world pickups. The palm
// is the origin and local +Y points along the artwork, not the view direction.
const ink=0x1c232a,slate=0x4a555c,steel=0x89949a,light=0xdbe6e5
const orange=0xd97d31,red=0xba4835,aqua=0x67bdb6,wood=0xa56b3e

function relief(b:Batch,color:number,depth:number,points:number[],z=0){
  const shape=new T.Shape()
  shape.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)shape.lineTo(points[i],points[i+1])
  shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth,bevelSize:.0015,bevelThickness:.0015,bevelSegments:1})
  b.part(g,color,0,0,z-depth*.5)
  g.dispose()
}

function grip(b:Batch,paint:number){
  b.part(soft,ink,0,0,0,.034,.172,.036)
  for(const side of [-1,1])b.part(tube,paint,0,.078*side,0,.036,.009,.038)
  for(let i=-3;i<=3;i++)b.part(tube,slate,0,i*.019,0,.035,.011,.038,0,0,-.13)
}

export function handProp(id:string):Batch|undefined{
  const b=new Batch()
  if(id==='repairKit'){
    // Moulded dampers, a recessed handle and a contrasting tool-case badge.
    b.part(soft,ink,0,.008,0,.155,.027,.035)
      .part(soft,0xb16c2e,0,.16,0,.25,.18,.112)
      .box(ink,0,.131,0,.254,.018,.114)
      .box(ink,0,.192,.057,.097,.05,.006)
    for(const s of [-1,1]){
      b.box(slate,s*.065,.043,0,.021,.068,.026)
        .box(steel,s*.065,.125,.056,.032,.053,.015)
        .box(ink,s*.065,.115,.065,.022,.012,.005)
        .box(slate,s*.102,.092,0,.033,.03,.111)
        .box(slate,s*.102,.227,0,.033,.031,.111)
        .box(0x8c5025,s*.081,.189,0,.01,.074,.115)
    }
    for(const x of [-.024,0,.024])b.box(light,x,.192,.061,.012,.037,.004,0,0,.36)
  }else if(id==='spareTire'){
    const rubber=new T.TorusGeometry(.133,.045,10,30)
    b.part(rubber,ink,0,.134,0)
      .part(tube,steel,0,.134,0,.19,.054,.19,Math.PI/2)
      .part(tube,slate,0,.134,0,.15,.061,.15,Math.PI/2)
      .part(tube,steel,0,.134,0,.05,.074,.05,Math.PI/2)
    rubber.dispose()
    // Paired tread blocks replace the expensive rounded cubes on the sidewall.
    for(const s of [-1,1]){
      for(let i=0;i<24;i++){
        const a=(i+s*.17)*Math.PI/12
        b.box(0x2e3536,.171*Math.cos(a),.134+.171*Math.sin(a),s*.013,.011,.035,.026,0,0,a)
      }
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3
        b.box(ink,.056*Math.cos(a),.134+.056*Math.sin(a),.031*s,.021,.022,.005,0,0,a)
        b.box(steel,.034*Math.cos(a),.134+.034*Math.sin(a),.032*s,.009,.009,.008,0,0,a)
      }
    }
  }else if(id==='pan'){
    grip(b,orange)
    b.part(soft,slate,0,.104,0,.039,.073,.023)
      .part(hoop,steel,0,-.094,0,.036,.035,.047)
    // A shallow spun bowl with a rolled edge and an enamel sun on the back.
    const bowl=panBowl()
    b.part(bowl,slate,0,0,0)
      .part(hoop,steel,0,.249,-.021,.253,.253,.048)
      .part(tube,ink,0,.249,.027,.168,.004,.168,Math.PI/2)
      .part(hoop,orange,0,.249,.031,.125,.125,.026)
      .part(tube,slate,0,.249,.032,.086,.005,.086,Math.PI/2)
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4
      b.box(steel,.073*Math.sin(a),.249+.073*Math.cos(a),.031,.005,.012,.003,0,0,-a)
    }
    for(const side of [-1,1])b.part(tube,light,.011*side,.142,.003,.009,.016,.009,Math.PI/2)
    bowl.dispose()
  }else if(id==='crowbar'){
    grip(b,aqua)
    const arch=new T.CatmullRomCurve3([[-.018,-.135],[0,-.074],[0,.221],[-.015,.294],[.028,.319],[.063,.267]]
      .map(([x,y])=>new T.Vector3(x,y,0)))
    const curve=new T.TubeGeometry(arch,36,.014,8,false)
    b.part(curve,red,0,0,0)
      .part(soft,steel,.065,.262,0,.026,.042,.029,0,0,.24)
      .part(soft,steel,-.019,-.136,0,.032,.035,.025,0,0,-.25)
    for(const y of [.176,.19])b.part(tube,orange,.001,y,0,.031,.009,.031)
    curve.dispose()
  }else if(id==='pickaxe'){
    b.part(soft,wood,0,.11,0,.041,.456,.036)
      .part(soft,ink,0,.309,0,.059,.086,.047)
      .part(soft,orange,0,.279,0,.047,.014,.042)
    for(let i=0;i<5;i++)b.part(tube,slate,0,-.084+i*.029,0,.046,.019,.044,0,0,-.12)
    relief(b,slate,.038,[-.167,.266,-.116,.324,-.046,.347,.058,.349,.142,.325,.16,.275,.071,.297,.008,.296,-.048,.303,-.106,.291])
    relief(b,steel,.041,[-.167,.266,-.116,.324,-.097,.332,-.107,.292])
    relief(b,steel,.042,[.132,.327,.142,.325,.16,.275,.143,.28])
    b.part(soft,ink,0,.321,0,.068,.065,.057)
      .part(tube,orange,0,.32,0,.035,.062,.035,Math.PI/2)
      .part(tube,steel,0,.32,0,.017,.065,.017,Math.PI/2)
  }else return
  return b
}
