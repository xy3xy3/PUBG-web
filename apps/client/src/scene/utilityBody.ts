import {crown,wipers} from './coachwork.js'
import {Batch,hoop,padded,soft,tube} from './geometry.js'
import {pane,black,blue,iron,bone,aluminium,sides,PI,cos,sin} from './fleet.js'

const khaki=0x5f634e,canvas=0x454839,webbing=0x282b24,axle=PI/2
export function roverFrame(){
  // Tall utility body, ribbed soft top and square tail. Glazing is separate,
  // so the driver sees the same controls without an opaque cabin shell.
  const b=new Batch()
  const roof=crown([[-.823,.89,1.797],[-.615,.938,1.854],[.499,.941,1.85],[1.697,.941,1.849],[1.87,.898,1.787]],.154)
  const hood=crown([[-2.029,.599,1.079],[-1.927,.68,1.1],[-1.066,.711,1.16],[-.938,.695,1.145]],.132)
  wipers(b,1.144,-.982)
  b.part(soft,black,0,.52,0,1.339,.294,3.882)
    .part(soft,iron,0,.519,0,1.857,.243,1.545)
    .part(soft,khaki,0,.898,-1.487,1.875,.375,1.099,-.044)
    .part(hood,khaki,0,0,0)
    .part(soft,khaki,0,.784,-1.991,1.762,.393,.152)
    .part(soft,iron,0,.555,-2.024,1.984,.159,.16)
    .part(soft,black,0,.836,-2.052,.954,.285,.069)
    .part(soft,khaki,0,.845,1.656,1.851,.577,.567)
    .part(soft,iron,0,.503,1.912,1.965,.183,.197)
    .part(soft,black,0,.88,1.953,1.595,.154,.037)
    .part(roof,canvas,0,0,0)
    .part(soft,canvas,0,1.673,1.799,1.852,.177,.137)
    .part(soft,khaki,0,1.678,-.757,1.811,.141,.111)
    .part(soft,canvas,0,1.193,1.834,1.795,.164,.086)
  for(let i=0;i<5;i++)b.box(khaki,0,.736+i*.05,-2.09,.961,.022,.028)
  for(let i=0;i<4;i++)b.box(webbing,0,1.839,-.595+i*.764,1.48,.029,.041)
  for(const s of sides){
    b.box(black,s*.873,1.621,.093,.111,.049,1.783)
      .box(iron,s*.951,1.675,.549,.032,.043,2.467)
      .box(iron,s*.809,.337,1.837,.296,.301,.035,.098)
      .box(iron,s*.809,.327,-.794,.265,.303,.037,.096)
      .box(black,s*.858,.663,-2.101,.115,.226,.089)
      .box(iron,s*.466,1.071,-1.996,.047,.089,.087)
      .box(webbing,s*.851,1.254,1.871,.035,.297,.034)
      .part(soft,black,s*.898,.446,0,.196,.102,1.73)
      .part(soft,khaki,s*.857,.937,.359,.176,.357,2.897)
      .box(webbing,s*.941,1.089,.38,.035,.048,2.872)
      .part(soft,khaki,s*.882,1.38,-.876,.093,.697,.094,.36)
      .part(soft,khaki,s*.881,1.413,.079,.108,.637,.087)
      .part(soft,khaki,s*.881,1.413,1.058,.119,.638,.113)
      .part(soft,canvas,s*.893,1.383,1.475,.092,.629,.804)
      .part(soft,canvas,s*.746,1.389,1.825,.347,.641,.067)
      .part(soft,canvas,s*.884,1.692,.522,.104,.121,2.682)
      .part(soft,webbing,s*.948,1.405,1.731,.027,.744,.049)
      .part(soft,aluminium,s*.965,1.227,1.735,.024,.062,.086)
      .part(padded,black,s*1.035,1.317,-.802,.176,.217,.118)
      .part(padded,aluminium,s*1.036,1.317,-.757,.149,.176,.05)
      .beam(iron,[s*.91,1.144,-.881],[s*1.043,1.267,-.803],.044)
      .part(tube,black,s*.656,.871,-2.057,.298,.119,.298,axle)
      .part(tube,aluminium,s*.656,.871,-2.117,.253,.036,.253,axle)
      .part(tube,bone,s*.656,.871,-2.142,.212,.019,.212,axle)
      .part(soft,0xe28621,s*.834,.781,-2.078,.084,.077,.053)
      .part(soft,black,s*.779,.916,1.953,.177,.264,.092)
      .part(soft,0x921d14,s*.779,.914,2.007,.132,.21,.029)
      .part(hoop,iron,s*.416,.478,-2.085,.144,.154,.118)
      .part(hoop,iron,s*.522,.426,2.003,.13,.146,.121)
    for(const z of [-.441,.521]){
      b.box(webbing,s*.953,.846,z-.428,.013,.48,.012)
        .box(webbing,s*.967,.571,z,.02,.021,.78)
        .part(soft,khaki,s*.903,.849,z,.095,.522,.942)
        .part(soft,black,s*.952,1.011,z+.219,.039,.039,.196)
        .box(iron,s*.945,.671,z,.022,.036,.702)
      for(const y of [.685,.969])b.box(webbing,s*.952,y,z-.393,.037,.046,.107)
    }
    for(const z of [-1.31,1.31]){
      if(s>0)b.part(tube,iron,0,.445,z,.133,1.729,.133,0,0,axle)
      for(let i=0;i<11;i++){
        const a=(i+.5)*PI/11
        b.box(black,s*.888,.439+sin(a)*.51,z+cos(a)*.51,.26,.158,.086,-a)
          .box(khaki,s*.937,.439+sin(a)*.521,z+cos(a)*.521,.183,.161,.053,-a)
      }
    }
    for(let i=0;i<5;i++)b.box(iron,s*.677,1.062,-1.611+i*.075,.023,.056,.028,.03)
  }
  b.part(soft,khaki,.429,1.048,1.98,.311,.516,.19)
    .beam(webbing,[.277,1.31,2.079],[.567,.788,2.079],.037)
    .beam(webbing,[.567,1.31,2.079],[.277,.788,2.079],.037)
  roof.dispose();hood.dispose()
  return b
}

export function roverGlass(){
  const b=new Batch()
  b.part(pane([-.87,1.105,-.992],[.87,1.105,-.992],[.87,1.676,-.766],[-.87,1.676,-.766]),blue,0,0,0)
    .part(pane([-.612,1.252,1.811],[.612,1.252,1.811],[.612,1.615,1.811],[-.612,1.615,1.811]),blue,0,0,0)
  for(const s of sides){
    const x=s*.883
    b.part(pane([x,1.106,-.989],[x,1.106,1.087],[x,1.686,1.087],[x,1.686,-.766]),blue,0,0,0)
  }
  return b
}

export function roverLights(){
  const b=new Batch()
  for(const s of sides)b.part(soft,0xff3619,s*.779,.925,2.029,.124,.099,.021)
    .part(tube,0xffefce,s*.656,.871,-2.156,.209,.017,.209,axle)
  return b
}

export function roverDistant(){
  const b=new Batch()
  b.box(khaki,0,.811,0,1.859,.616,4.112)
    .box(blue,0,1.394,.12,1.731,.638,1.909)
    .box(canvas,0,1.457,1.435,1.842,.684,.815)
    .box(canvas,0,1.77,.53,1.864,.135,2.696)
    .part(tube,black,-.375,1.196,1.95,.678,.249,.678,axle)
  for(const s of sides)for(const z of [-1.31,1.31])b.part(tube,black,.838*s,.443,z,.865,.341,.865,0,0,axle)
  return b
}
