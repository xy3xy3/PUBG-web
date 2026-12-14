import {crown} from './coachwork.js'
import {seatMount} from '@rift/game'
import {Batch,soft,tube} from './geometry.js'
import {black,iron,aluminium,sides,PI,pane} from './fleet.js'

const amber=0xb67d36, rust=0x854126, steel=0x68645c
const axle=PI/2
const front=-1.31,rear=1.31

// A centre cockpit and a rear perch share the original suspension contacts.
// Keep the rear crossbar behind the passenger and the power pod below the boots.
export function buggyFrame(){
  const b=new Batch()
  const nose=crown([[-1.954,.295,.661],[-1.784,.389,.77],[-1.417,.441,.921],[-1.016,.639,1.014]],.137)
  b.part(nose,amber,0,0,0)
  nose.dispose()
  b.box(black,0,.494,-.286,1.45,.136,1.664)
    .box(iron,0,.567,1.282,.798,.297,1.306)
    .box(rust,0,.679,-1.422,.57,.186,1.047,-.26)
    .box(iron,0,.924,-1.033,1.463,.157,.193)
    .box(black,0,.785,.638,1.134,.337,.647)
  for(const s of sides){
    const x=s*.805,top=s*.695
    // Folded outer rocker panel and a recessed trim strip, kept below
    // the shoulder rail so the two open cockpit silhouettes stay distinct.
    const l=[x,.527,-.826],m=[x,.842,-.815],n=[x,.698,.281],o=[x,.587,.281]
    const outside=s>0?pane(l,m,n,o):pane(o,n,m,l)
    const inside=s>0?pane(o,n,m,l):pane(l,m,n,o)
    b.part(outside,rust,0,0,0)
      .part(inside,iron,0,0,0)
      .box(iron,s*.808,.677,-.32,.016,.107,.493,.116)
      .box(amber,s*.821,.67,-.346,.014,.015,.396,.116)
      .beam(iron,[s*.494,.694,-1.584],[s*.655,.916,-1.119],.035)
      .part(tube,0xafa792,s*.408,.728,-1.878,.153,.01,.153,axle)
      .part(soft,0x782b21,s*.458,.773,1.927,.143,.069,.02)
    outside.dispose();inside.dispose()
    // Front bumper to hoop, sill to rear, with a tapered double roll bar.
    b.beam(amber,[s*.316,.533,-1.965],[x,1.001,-.961],.074)
      .beam(black,[x,1.001,-.961],[top,1.82,-.511],.078)
      .beam(black,[top,1.82,-.511],[top,1.82,.175],.078)
      .beam(black,[top,1.82,.175],[x,.524,.29],.087)
      .beam(amber,[top,1.82,.175],[s*.455,.773,1.868],.075)
      .beam(amber,[x,.521,-.859],[x,.583,.338],.096)
      .beam(iron,[x,1.001,-.961],[x,.521,-.859],.081)
      .beam(amber,[x,1.001,-.961],[x,.734,.313],.068)
      .beam(iron,[s*.432,.652,1.862],[x,.576,.308],.068)
    // Narrow chamfered panels, not wide fenders. The undertray and frame
    // meet well inside the swept front tires, even at full steering lock.
    const a=[s*.325,.617,-1.928], c=[s*.71,1.016,-1.043]
    const d=[s*.48,.763,-1.027], e=[s*.267,.438,-1.867]
    b.part(s>0?pane(a,c,d,e):pane(e,d,c,a),rust,0,0,0)
      .beam(black,[s*.235,.399,-1.859],[s*.677,.469,-.782],.072)
      .beam(iron,[x,.551,-.849],[x,1.032,.251],.051)
      .beam(black,[s*.67,.575,.264],[s*.413,.643,1.951],.061)
      .beam(black,[s*.404,.667,1.884],[s*.379,.468,2.018],.065)
      .beam(iron,[s*.379,.468,2.018],[s*.402,.443,1.114],.054)
      .beam(iron,[s*.6,1.324,.952],[s*.551,.653,.681],.049)
      .beam(iron,[s*.663,1.439,.747],[s*.522,.821,1.723],.046)
      .part(tube,black,s*.408,.728,-1.767,.223,.174,.223,axle)
      .part(tube,aluminium,s*.408,.728,-1.857,.195,.041,.195,axle)
      .part(soft,black,s*.458,.771,1.872,.176,.111,.109)
    for(const z of [front,rear]){
      // Two wishbones and a contrasting spring/damper at each exposed hub.
      const tower=z<0?1.026:1.191
      for(const k of [-1,1]){
        b.beam(steel,[s*.281,.473,z+k*.31],[s*.738,.418,z],.059)
          .beam(black,[s*.311,.706,z+k*.227],[s*.74,.574,z],.056)
      }
      b.beam(iron,[s*.331,.669,z+.157],[s*.455,tower,z],.082)
        .beam(aluminium,[s*.455,tower,z],[s*.731,.484,z],.056)
      for(let i=0;i<6;i++){
        const f=.09+i*.099
        b.part(tube,i===0||i===5?steel:0x8c3923,s*(.455+f*.276),tower+f*(.484-tower),z,.116,.033,.116,0,0,s*Math.atan2(.276,tower-.484))
      }
    }
    // Rear power pod with paired pipes, ribs and exposed gearbox.
    b.part(soft,iron,s*.278,.755,1.369,.354,.275,.721)
      .part(tube,steel,s*.372,.984,1.53,.139,.729,.139,axle)
      .part(tube,black,s*.372,.984,1.896,.089,.017,.089,axle)
      .beam(steel,[s*.34,.765,1.024],[s*.372,.984,1.216],.075)
      .beam(black,[s*.339,.504,-1.976],[s*.267,.421,-1.739],.075)
    for(let i=0;i<6;i++)b.box(steel,s*.265,.907,1.114+i*.08,.266,.039,.035)
  }
  for(const z of [-.511,.175])b.beam(black,[-.701,1.82,z],[.701,1.82,z],.075)
  b.beam(black,[-.441,.534,-1.966],[.441,.534,-1.966],.081)
    .beam(black,[-.49,.735,1.876],[.49,.735,1.876],.084)
  b.beam(iron,[-.675,1.814,-.517],[.675,1.814,.177],.05)
    .beam(iron,[.675,1.814,-.517],[-.675,1.814,.177],.05)
    .beam(iron,[-.68,1.749,.173],[.676,.573,.312],.055)
    .beam(iron,[.68,1.749,.173],[-.676,.573,.312],.055)
    .beam(iron,[-.412,.472,2.019],[.412,.472,2.019],.058)
    .beam(black,[-.77,1.304,.223],[.77,1.304,.223],.059)
    .part(soft,rust,0,.966,.702,1.037,.101,.458)
    .part(tube,iron,0,.744,1.597,.372,.542,.372,axle)
    .part(tube,steel,0,.744,1.867,.256,.057,.256,axle)
    .part(tube,black,0,.744,1.904,.186,.063,.186,axle)
    .box(iron,0,.943,-1.32,.329,.055,.321,-.237)
  for(let i=0;i<5;i++)b.box(black,0,.923+i*.014,-1.457+i*.057,.281,.035,.024,-.237)
  for(const x of [-.368,-.123,.123,.368])
    b.part(tube,black,x,1.852,-.529,.179,.137,.179,axle)
      .part(tube,steel,x,1.852,-.602,.157,.024,.157,axle)
  return b
}

export function buggyLights(){
  const b=new Batch()
  for(const s of sides)b.part(tube,0xffe9bf,s*.408,.728,-1.886,.154,.022,.154,axle)
    .box(0xe52b16,s*.458,.775,1.932,.143,.065,.017)
  for(const x of [-.368,-.123,.123,.368])b.part(tube,0xffebc8,x,1.852,-.619,.124,.017,.124,axle)
  return b
}

// Past 67 m, rectangular rails preserve the open silhouette at a fraction
// of the triangle cost of the close-up tubes, shocks and power unit.
export function buggyDistant(){
  const b=new Batch()
  b.box(black,0,.532,-.282,1.43,.173,1.66)
    .box(iron,0,.724,1.226,.953,.603,1.484)
    .box(amber,0,.704,-1.441,.809,.214,1.041,-.258)
    .box(black,0,1.815,-.513,1.464,.121,.098)
    .box(black,0,1.815,.175,1.464,.085,.091)
  for(const s of sides){
    const x=.733*s
    b.box(black,x,1.4,-.739,.093,.956,.094,.49)
      .box(black,x,1.819,-.169,.096,.088,.699)
      .box(black,x,1.161,.226,.098,1.332,.109,-.087)
      .box(amber,x,1.276,1.016,.086,.088,2.031,.566)
      .box(amber,x,.831,-.839,.105,.112,1.881,-.258)
  }
  for(const seat of [0,1]){
    const {x,y,forward,facing}=seatMount(seat,'buggy')
    b.box(iron,x,y+.266,-forward+(facing?-.222:.222),.52,seat?.55:.81,.154)
  }
  return b
}