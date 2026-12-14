import * as T from 'three'
import type {VehicleType} from '@rift/game'
import {Batch,soft,padded,tube} from './geometry.js'
import {pane,black,blue,iron,bone,aluminium,sides,PI} from './fleet.js'
import {crown,wheelLip,wipers} from './coachwork.js'
import {raftHull} from './raft.js'
import {boatFrame,boatLights,boatDistant} from './motorboat.js'
import {sailBody,sailLights} from './skySail.js'
import {cycleFrame,cycleReflectors} from './mountainBike.js'
import {motoFrame,motoLamp} from './mesa.js'
import {buggyFrame,buggyLights,buggyDistant} from './buggy.js'

type Variant=Exclude<VehicleType,'rover'>
type Road=Exclude<Variant,'buggy'|'boat'|'glider'|'raft'|'bike'|'motorcycle'>
const paint={sedan:0x496774,coupe:0x8e3c2d}
const axle=PI/2
const cabin={
  sedan:{front:-.631,rear:.865,base:1.354,top:1.698,half:.744},
  coupe:{front:-.46,rear:.228,base:1.554,top:1.652,half:.711}
}

// Extrude one continuous rocker panel with real wheel openings. This follows
// the same four hub anchors as the rover, while keeping the cabin hollow.
function flank(sport:boolean){
  const shape=new T.Shape()
  shape.moveTo(-2.043,.576)
  for(const z of [-1.31,1.31]){
    shape.lineTo(z-.525,.484)
    for(let i=0;i<=12;i++){
      const a=i*PI/12
      shape.lineTo(z-.52*Math.cos(a),.477+.485*Math.sin(a))
    }
    if(z<0)shape.lineTo(z+.551,.417).lineTo(.762,.417)
  }
  shape.lineTo(2.033,.59).lineTo(2.045,sport?1.052:.994)
    .lineTo(1.246,sport?1.152:1.065).lineTo(-.885,1.034)
    .lineTo(-1.425,.996).lineTo(-2.043,sport?.81:.947).closePath()
  return new T.ExtrudeGeometry(shape,{depth:.112,bevelEnabled:false})
}

export function variantFrame(kind:Variant){
  if(kind==='motorcycle')return motoFrame()
  if(kind==='raft')return raftHull()
  if(kind==='bike')return cycleFrame()
  if(kind==='boat')return boatFrame()
  if(kind==='glider')return sailBody()
  if(kind==='buggy')return buggyFrame()
  const b=new Batch(),colour=paint[kind],sport=kind==='coupe'
  const {front,rear,base,top,half}=cabin[kind],sill=1.064
  const side=flank(sport),trim=sport?black:0x777e7c
  const bonnet=crown([
    [-2.047,.78,sport?.844:.965],[-1.895,.885,sport?.911:.993],
    [-1.44,.916,sport?1.017:1.043],[-1.088,.887,1.067],[-.977,.832,1.052]
  ],.123)
  const boot=crown([[base-.089,.839,sport?1.16:1.092],[base+.031,.9,sport?1.17:1.112],
    [1.834,.903,sport?1.145:1.069],[2.033,.846,sport?1.108:1.025]],.125)
  const roof=crown([[front-.069,half-.01,top+.041],[front+.074,half+.051,top+.072],
    [(front+rear)/2,half+.059,top+.083],[rear-.066,half+.041,top+.067],
    [rear+.064,half-.015,top+.051]],.067)
  b.part(soft,black,0,.47,0,1.399,.193,3.956)
    .part(soft,iron,0,.51,-.141,1.769,.158,1.701)
    .part(soft,colour,0,.677,-1.55,1.406,.356,.983)
    .part(soft,colour,0,.766,1.542,1.485,.47,1.014)
    .part(bonnet,colour,0,0,0)
    .part(boot,colour,0,0,0)
    .part(soft,black,0,sport?.491:.567,-2.019,1.822,.151,.146)
    .part(soft,black,0,.576,2.018,1.861,.158,.145)
    .part(soft,trim,0,.623,2.066,1.843,.045,.076)
    .part(soft,iron,0,.73,2.039,.499,.143,.065)
    .part(soft,bone,0,.732,2.074,.415,.093,.017)
    .part(soft,black,0,.714,-2.031,1.813,sport?.189:.274,.081)
    .part(roof,colour,0,0,0)
    .box(black,0,top-.008,front-.018,half*2,.038,.054)
    .box(black,0,top-.008,rear+.018,half*2,.038,.054)
  wipers(b,1.066,-1.103)
  // Cowl vent and the inset between bumper and grille.
  for(let i=-7;i<=7;i++)b.box(iron,.065*i,1.07-.015*(i/7)**2,-1.168,.034,.01,.077,-.083)
  b.box(black,0,.583,-2.052,1.605,.055,.073)
    .box(iron,0,.728,-2.097,.125,.085,.029)
    .box(trim,0,.733,-2.116,.086,.024,.012)
  for(const s of sides){
    const x=.853*s,u=half*s
    for(const z of [-1.31,1.31])wheelLip(b,s,z,sport?0x62352d:0x37494f)
    b.part(side,colour,s>0?.927:-.815,0,0,1,1,1,0,-axle)
      .beam(colour,[x,1.023,-1.134],[u,top+.012,front],.104)
      .beam(colour,[x,1.067,base],[u,top,rear],sport?.131:.106)
      .box(black,u,top-.031,(front+rear)/2,.086,.067,rear-front+.072)
      .box(colour,u,top+.003,(front+rear)/2,.096,.051,rear-front+.079)
      .box(black,x,1.06,(base-1.121)/2,.076,.061,base+1.121,-.012)
      .box(colour,s*.869,1.015,.171,.142,.081,2.623,-.013)
      .box(trim,s*.931,1.043,.134,.018,.023,2.588,-.013)
      .box(iron,s*.936,.54,0,.021,.031,1.602)
      .box(black,s*.914,.465,1.818,.083,.237,.048,.11)
      .beam(black,[s*.837,1.067,-1.026],[s*(half-.014),top-.034,front+.069],.039)
      .part(soft,black,s*.917,.481,0,.09,.099,1.602)
      .beam(iron,[x,1.035,-.846],[s*1.024,1.146,-.888],.04)
      .part(padded,sport?colour:iron,s*1.009,1.151,-.888,.226,.116,.128)
      .part(soft,aluminium,s*1.022,1.156,-.831,.169,.076,.027)
      .box(iron,s*.931,.757,-.818,.014,.398,.013)
    const post=sport?.224:-.034
    b.beam(black,[s*.85,sill,post],[u,top,post],sport?.072:.094)
    for(const z of sport?[.246]:[-.043,.772]){
      b.box(iron,s*.931,.775,z,.014,.452,.014)
        .part(soft,trim,s*.947,.944,z-.122,.03,.036,.16)
    }
    if(sport){
      // A solid buttress on each side of the rear glass, a deep C-pillar
      // and a short upswept deck rather than a separate cargo-like spoiler.
      const a=[x,1.062,.342],c=[u,top,.179],d=[u,top,.305],e=[x,1.082,1.592]
      b.part(pane(a,c,d,e),colour,0,0,0)
        .part(pane(e,d,c,a),colour,0,0,0)
        .beam(colour,[u,top,.213],[x,1.071,.35],.099)
        .beam(iron,[s*.804,1.167,.465],[s*.765,1.379,.398],.046)
        .beam(iron,[s*.807,1.167,.565],[s*.769,1.379,.498],.046)
        .box(black,.935*s,.737,.532,.026,.165,.272,-.077)
        .box(aluminium,.95*s,.733,.525,.019,.029,.204,-.077)
        .part(tube,black,s*.665,.751,-2.057,.251,.113,.251,axle)
        .part(tube,aluminium,s*.665,.751,-2.114,.198,.031,.198,axle)
        .part(tube,iron,s*.573,.477,2.046,.117,.231,.117,axle)
        .part(tube,black,s*.573,.477,2.165,.088,.014,.088,axle)

      for(const z of [1.608,1.685,1.762])b.box(iron,s*.418,1.167-(z-1.608)*.103,z,.347,.016,.035,-.095)
      for(const x of [.537,.758])b.part(tube,black,x*s,.895,2.047,.194,.075,.194,axle)
        .part(tube,0x82241a,x*s,.895,2.087,.145,.008,.145,axle)
    }else{
      b.beam(colour,[x,1.07,.786],[u,top,.721],.089)
        .box(black,s*.935,.71,0,.033,.069,1.673)
        .box(trim,s*.95,.725,0,.016,.017,1.673)
        .part(soft,iron,s*.697,.769,-2.079,.439,.187,.052)
        .part(soft,0xe9dcbf,s*.667,.781,-2.112,.287,.131,.035)
        .part(soft,0xe88a2e,s*.85,.781,-2.109,.076,.113,.027)
        .part(soft,black,s*.696,.846,2.047,.407,.184,.081)
        .part(soft,0x911e13,s*.645,.841,2.088,.261,.131,.019)
        .part(soft,0xec8439,s*.83,.841,2.088,.083,.131,.019)
    }
  }
  for(let i=0;i<4;i++)b.box(sport?iron:aluminium,0,.666+i*.036,-2.079,sport?.813:.925,.011,.023)
  if(sport)b.part(soft,colour,0,1.097,1.987,1.792,.066,.148,-.136)
    .part(soft,black,0,.44,-2.033,1.851,.058,.186)
    .part(soft,iron,0,.921,2.038,1.763,.214,.038)
  else b.part(soft,aluminium,0,.586,-2.086,1.846,.063,.049)
    .part(soft,colour,0,.922,-2.008,1.781,.101,.125)
  side.dispose();roof.dispose();bonnet.dispose();boot.dispose()
  return b
}

export function variantGlass(kind:Road){
  const b=new Batch(),{front,rear,top,half,base}=cabin[kind]
  b.part(pane([-.849,1.034,-1.122],[.849,1.034,-1.122],[half,top,front],[-half,top,front]),blue,0,0,0)
    .part(pane([-.846,1.06,base],[.846,1.06,base],[half,top,rear],[-half,top,rear]),blue,0,0,0)
  for(const s of sides){
    const x=s*.851,u=half*s
    b.part(pane([x,1.049,-1.124],[x,1.064,kind==='coupe'?.349:base],[u,top,rear],[u,top,front]),blue,0,0,0)
  }
  return b
}

export function variantLights(kind:Variant){
  if(kind==='motorcycle')return motoLamp()
  if(kind==='raft')return new Batch()
  if(kind==='bike')return cycleReflectors()
  if(kind==='boat')return boatLights()
  if(kind==='glider')return sailLights()
  if(kind==='buggy')return buggyLights()
  const b=new Batch()
  for(const s of sides){
    if(kind==='coupe'){
      b.part(tube,0xffefc5,s*.665,.751,-2.137,.171,.016,.171,axle)
      for(const x of [.537,.758])b.part(tube,0xf13319,x*s,.895,2.09,.141,.022,.141,axle)
    }else b.part(soft,0xfff3c9,s*.667,.781,-2.134,.262,.105,.018)
      .part(soft,0xe83115,s*.645,.841,2.102,.223,.095,.016)
  }
  return b
}

export function variantDistant(kind:Variant){
  if(kind==='motorcycle')return motoFrame(true)
  if(kind==='raft')return raftHull(true)
  if(kind==='bike')return cycleFrame(true)
  if(kind==='boat')return boatDistant()
  if(kind==='glider')return sailBody(true)
  const b=kind==='buggy'?buggyDistant():new Batch()
  if(kind!=='buggy'){
    const {front,rear,top,half,base}=cabin[kind]
    b.box(paint[kind],0,.74,0,1.824,.577,4.073)
      .box(paint[kind],0,top,(front+rear)/2,half*2+.125,.11,rear-front+.152)
      .box(blue,0,(top+1.02)/2,(front+rear)/2,half*2,top-1.02,rear-front)
    for(const z of [-1.126,base]){
      const h=z<0?front:rear
      const a=Math.atan2(z-h,top-1.027)
      b.box(blue,0,(top+1.027)/2,(z+h)/2,half*2,.059,Math.hypot(z-h,top-1.027),PI/2-a)
    }
  }
  for(const s of sides)for(const z of [-1.31,1.31])b.part(tube,black,.838*s,.442,z,.864,.341,.864,0,0,axle)
  return b
}
