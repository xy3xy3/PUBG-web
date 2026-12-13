import type {VehicleType} from '@rift/game'
import {Batch,soft,padded,tube} from './geometry.js'
import {pane,black,blue,iron,bone,aluminium,sides,PI} from './fleet.js'

type Variant=Exclude<VehicleType,'rover'>
const paint={sedan:0x237ba8,coupe:0xc32447,buggy:0xf3bc1c}
const axle=PI/2

// All models share the rover's four wheel contacts and front cabin anchors.
// The sedan has a long roof and twin doors, the coupe a raked rear window,
// and the buggy an open cage with an exposed rear power unit.
export function variantFrame(kind:Variant) {
  const b=new Batch(),colour=paint[kind]
  b.part(soft,black,0,.473,0,1.41,.243,3.87)
    .part(soft,iron,0,.46,0,1.75,.16,1.69)
  for(const z of [-1.31,1.31]) b.part(tube,iron,0,.445,z,.136,1.72,.136,0,0,axle)
  if(kind==='buggy'){
    b.part(soft,colour,0,.9,-1.56,1.31,.237,1.04,.16)
      .part(soft,black,0,.895,1.04,1.17,.608,1.49)
      .part(soft,iron,0,1.05,1.11,1.28,.319,1.17)
    for(let i=0;i<7;i++)b.box(aluminium,0,1.222,.69+i*.143,.92,.043,.059)
    for(const s of sides){
      const x=.837*s
      b.beam(black,[x,.47,-.83],[x,1.095,-1.09],.091)
        .beam(black,[x,1.095,-1.09],[x,1.806,-.655],.087)
        .beam(black,[x,1.806,-.655],[x,1.806,.287],.094)
        .beam(black,[x,1.806,.287],[x,.511,.415],.101)
        .beam(colour,[x,1.806,.287],[s*.64,.783,1.882],.099)
        .beam(colour,[x,.51,-.844],[x,1.02,.385],.075)
        .beam(iron,[x,.914,-.926],[x,.53,.397],.061)
        .part(soft,colour,x,.632,-.251,.11,.26,1.272)
        .part(soft,black,s*.56,.912,-1.988,.26,.23,.14)
      for(const z of [-1.31,1.31]) {
        b.beam(aluminium,[s*.397,.874,z],[s*.811,.49,z],.088)
        b.part(soft,colour,s*.839,.936,z,.384,.078,.697)
      }
    }
    for(const z of [-.655,.287])b.beam(black,[-.846,1.806,z],[.846,1.806,z],.08)
    b.beam(black,[-.825,1.804,-.643],[.825,1.804,.275],.059)
      .beam(black,[.825,1.804,-.643],[-.825,1.804,.275],.059)
      .beam(iron,[-.755,.558,-2.044],[.755,.558,-2.044],.119)
      .beam(iron,[-.755,.572,2.032],[.755,.572,2.032],.119)
      .part(soft,colour,0,.842,1.86,1.478,.188,.184)
    return b
  }

  const sport=kind==='coupe',tail=sport?.26:1.007
  const roofFront=-.666,roofLength=tail-roofFront,roofCentre=(tail+roofFront)/2
  // Keep a recessed floor around the seats rather than filling the cabin.
  b.part(soft,colour,0,.539,0,1.762,.147,3.955)
    .part(soft,colour,0,.736,-1.548,1.801,.44,.964)
    .part(soft,colour,0,.736,1.575,1.8,.44,.903)
    .part(padded,colour,0,.973,-1.51,1.833,.223,1.128,.123)
    .part(soft,colour,0,.971,1.556,1.874,.274,1.061)
    .part(soft,black,0,.617,-2.014,1.79,.212,.139)
    .part(soft,black,0,.737,2.021,1.783,.141,.115)
    .part(soft,iron,0,.83,-2.043,.946,.197,.081)
    .part(soft,sport?black:colour,0,1.737,roofCentre,1.754,.11,roofLength+.133)
  for(const s of sides){
    const x=.861*s
    b.beam(colour,[x,1.049,-1.169],[x,1.741,roofFront],.094)
      .beam(colour,[x,1.04,1.543],[x,1.747,tail],.144)
      .part(soft,colour,s*.878,.739,0,.119,.512,4.037)
      .part(soft,colour,s*.897,1.031,.182,.101,.148,2.751)
      .part(soft,black,s*.959,.511,.021,.092,.116,1.621)
      .part(padded,black,s*1.021,1.213,-.86,.234,.132,.139)
      .part(soft,aluminium,s*1.034,1.217,-.8,.163,.093,.041)
      .part(soft,black,s*.791,.873,-2.015,.337,.173,.123)
      .part(soft,black,s*.763,.931,2.015,.383,.163,.119)
    if(!sport)b.beam(black,[x,1.047,.089],[x,1.741,.089],.093)
    for(const z of sport?[.283]:[-.114,.719]){
      b.box(iron,s*.937,.823,z,.014,.356,.017)
        .part(soft,aluminium,s*.954,.947,z-.123,.033,.041,.158)
    }
    for(const z of [-1.31,1.31]){
      b.part(tube,black,s*.712,.437,z,.936,.059,.936,0,0,axle)
      b.part(soft,colour,s*.901,.918,z,.176,.095,.81)
    }
    if(sport) {
      // Swept C-pillars give the two-seater a solid fastback silhouette from either side.
      const a=[x,1.062,.494],c=[x,1.736,.215],d=[x,1.667,.456],e=[x,1.064,1.558]
      b.part(s===1?pane(a,c,d,e):pane(e,d,c,a),colour,0,0,0)
      b.box(bone,s*.177,1.087,-1.51,.151,.019,.948,.123)
        .box(black,s*.641,1.174,1.844,.063,.162,.196)
        .box(black,s*.961,.625,.511,.025,.119,.347)
    }else b.box(aluminium,s*.94,.735,0,.019,.047,1.642)
  }
  if(sport){
    // Glazed fastback over a closed deck, with a short lip under the spoiler.
    b.part(soft,colour,0,.987,1.24,1.705,.169,1.279)
      .part(soft,colour,0,1.08,1.701,1.812,.069,.433)
      .part(soft,black,0,1.262,1.843,1.794,.071,.254)
  }
  return b
}

export function variantGlass(kind:Exclude<Variant,'buggy'>) {
  const b=new Batch(),front=-.666,tail=kind==='coupe'?.26:1.007
  b.part(pane([-.859,1.05,-1.16],[.859,1.05,-1.16],[.859,1.727,front],[-.859,1.727,front]),blue,0,0,0)
  b.part(pane([-.859,1.05,1.543],[.859,1.05,1.543],[.859,1.727,tail],[-.859,1.727,tail]),blue,0,0,0)
  for(const s of sides){
    const x=s*.858
    b.part(pane([x,1.05,-1.16],[x,1.05,kind==='coupe'?.49:1.543],[x,1.727,tail],[x,1.727,front]),blue,0,0,0)
  }
  return b
}

export function variantLights(kind:Variant) {
  const b=new Batch()
  for(const s of sides){
    if(kind==='buggy')b.part(tube,0xffefc5,s*.56,.912,-2.061,.19,.025,.19,axle)
      .part(soft,0xff371e,s*.557,.851,1.965,.264,.077,.026)
    else b.part(soft,0xfff6d8,s*.748,.884,-2.087,.342,.078,.028)
      .part(soft,0xff3721,s*.735,.941,2.092,.317,.082,.029)
  }
  return b
}

export function variantDistant(kind:Variant){
  const b=new Batch(),colour=paint[kind]
  b.box(colour,0,.754,0,kind==='buggy'?1.355:1.858,.564,4.072)
  if(kind==='buggy'){
    for(const s of sides){
      b.beam(black,[s*.82,1,-1.09],[s*.82,1.76,-.66],.105)
        .beam(black,[s*.82,1.76,.29],[s*.68,.788,1.865],.113)
    }
    b.box(black,0,1.769,-.17,1.733,.092,1.055)
  }else{
    const sport=kind==='coupe',len=sport?1.377:2.121,z=sport?-.17:.133
    b.box(blue,0,1.366,z,1.676,.642,len).box(sport?black:colour,0,1.732,z,1.712,.118,len)
  }
  for(const s of sides)for(const z of [-1.31,1.31])b.part(tube,black,.838*s,.442,z,.864,.341,.864,0,0,axle)
  return b
}
