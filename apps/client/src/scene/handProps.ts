import * as T from 'three'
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
  if(id==='pan'){
    grip(b,orange)
    b.part(soft,slate,0,.104,0,.039,.073,.023)
      .part(hoop,steel,0,-.094,0,.036,.035,.047)
    // A shallow spun bowl with a rolled edge and an enamel sun on the back.
    const profile=[[0,.026],[.087,.026],[.101,.019],[.124,-.016],[.125,-.022],
      [.119,-.022],[.098,.012],[.086,.018],[0,.018]]
    const bowl=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),32)
    b.part(bowl,slate,0,.249,0,1,1,1,Math.PI/2)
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
  }else if(id==='blade'){
    grip(b,aqua)
    b.part(soft,steel,0,.088,0,.084,.019,.036)
    relief(b,steel,.014,[-.027,.099,.027,.099,.026,.253,.004,.328,-.023,.267])
    relief(b,light,.015,[-.026,.099,-.016,.099,-.014,.258,.004,.328,-.023,.267])
    for(const side of [-1,1]){
      b.box(slate,.008,.172,.008*side,.01,.116,.002)
      b.box(aqua,.008,.125,.009*side,.006,.017,.002)
    }
  }else return
  return b
}
