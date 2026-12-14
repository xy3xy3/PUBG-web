import {seatMount} from '@rift/game'
import {Batch,hoop,padded,soft,tube} from './geometry.js'
import {aluminium,black,blue,bone,iron,orange,pane,sides} from './fleet.js'

// Original harbor launch; each station is [local Z, beam / 2, gunwale height].
// Near and distant hulls use the same chine and waterline.
const teal=0x35595b, cream=0xc0baa5
const stations=[[-2.09,.115,.852],[-1.65,.722,.78],[-1.03,.986,.703],[1.33,.986,.679],[1.74,.853,.666]]
function hull(detail:boolean){
  const b=new Batch()
  for(let i=1;i<stations.length;i++){
    const [z,w,y]=stations[i-1],[Z,W,Y]=stations[i]
    const deck=i<3
    // Lowered, walk-in deck between the foredeck and transom.
    const floor=deck?y:.427,next=deck?Y:.427
    b.part(pane([-w,floor,z],[-W,next,Z],[W,next,Z],[w,floor,z]),deck?cream:blue,0,0,0)
    for(const s of sides){
      const face=(a:number[],d:number[],e:number[],f:number[],colour:number)=>
        b.part(s>0?pane(a,d,e,f):pane(f,e,d,a),colour,0,0,0)
      const lo=[s*w*.71,.03,z],hi=[s*w,y,z],LO=[s*W*.71,.03,Z],HI=[s*W,Y,Z]
      face(lo,hi,HI,LO,teal)
      face(hi,[s*(w-.115),y,z],[s*(W-.115),Y,Z],HI,cream)
      if(!deck)face([s*(w-.115),.427,z],[s*(W-.115),.427,Z],[s*(W-.115),Y,Z],[s*(w-.115),y,z],iron)
      if(detail){
        // Narrow waterline stripe follows the changing chine and sheer.
        const stripe=(w:number,y:number,z:number,f:number)=>[s*(w*(1-.29*f)+.003),y+(.03-y)*f,z]
        face(stripe(w,y,z,.58),stripe(w,y,z,.52),stripe(W,Y,Z,.52),stripe(W,Y,Z,.58),cream)
        b.beam(black,hi,HI,.066)
        b.beam(orange,[s*w*.954,y-.105,z],[s*W*.954,Y-.105,Z],.066)
        if(deck)b.beam(aluminium,[s*w*.88,y+.145,z],[s*W*.88,Y+.145,Z],.028)
      }
    }
  }
  b.box(cream,0,.48,-2.055,.204,.741,.086)
    .box(teal,0,.332,1.689,1.683,.644,.102)
    .box(teal,0,.074,.244,1.339,.085,2.978)
    .box(iron,0,.538,-1.018,1.804,.334,.058)
    .box(black,0,.433,1.899,.281,.838,.205)
    .box(iron,0,.819,1.875,.461,.41,.409)
    .box(orange,0,.872,1.877,.47,.068,.422)
  return b
}

export function boatFrame(){
  const b=hull(true)
  for(const s of sides){
    for(const [z,w,y] of stations.slice(0,3))b.beam(aluminium,[s*w*.88,y,z],[s*w*.88,y+.145,z],.027)
    b.box(black,s*.836,.753,-1.049,.119,.084,.122)
      .beam(aluminium,[s*.903,.704,.955],[s*.86,.825,1.577],.035)
      .beam(aluminium,[s*.86,.825,1.577],[s*.839,.67,1.669],.035)
      .part(soft,cream,s*.556,.664,1.284,.57,.365,.486)
      .box(teal,s*.556,.825,1.284,.59,.083,.497)
    for(const z of [-.74,.26,1.08])b.part(padded,black,s*.978,.555,z,.105,.363,.179,.22)
  }
  b.box(iron,0,.751,-1.318,.484,.042,.423,.12)
    .box(teal,0,.762,-1.317,.431,.042,.36,.12)
    .box(aluminium,0,.796,-1.399,.151,.017,.031,.12)
  b.part(hoop,orange,.556,.882,1.284,.434,.434,.434,Math.PI/2)
  for(let n=0;n<6;n++)b.box(black,0,.918+n*.012,2.081,.304,.006,.007)
  return b
}

export function boatLights(){
  const b=new Batch()
  for(const s of sides)b.box(s<0?0xff4738:0x6dff99,s*.836,.805,-1.049,.1,.04,.101)
  return b
}

export function boatCabin(){
  const b=new Batch()
  for(let i=0;i<4;i++){
    const {x,y,forward}=seatMount(i,'boat')
    b.box(iron,x,.554,-forward,.415,.258,.395)
      .part(padded,cream,x,y-.049,-forward,.607,.145,.531)
      .part(padded,teal,x,.951,-forward+.228,.605,.591,.147,.114)
      .part(padded,cream,x,.973,-forward+.191,.556,.497,.138,.114)
  }
  const x=seatMount(0,'boat').x
  b.part(soft,cream,x,.833,-1.013,.717,.734,.376)
    .part(soft,black,x,1.114,-.887,.584,.197,.087)
    .part(tube,iron,x,1.062,-.822,.108,.149,.108,1.34)
  for(const a of [x-.11,x+.11])b.part(tube,aluminium,a,1.117,-.846,.145,.03,.145,Math.PI/2)
    .part(tube,black,a,1.117,-.831,.128,.023,.128,Math.PI/2)
  for(const x of [-.138,-.076])b.box(orange,x,.984,-.819,.032,.048,.038)
  return b
}

export function boatDistant(){
  return hull(false).box(bone,-.44,.93,-1.013,.717,.534,.376)
    .box(teal,0,.973,-.242,1.49,.539,.163)
    .box(teal,0,.973,.848,1.49,.539,.163)
}
