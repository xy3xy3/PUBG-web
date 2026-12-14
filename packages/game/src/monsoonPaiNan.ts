import type {MonsoonLayout} from './monsoonLayout.js'

// Addresses are in Monsoon's own metre grid. Two quays face each other
// across the tidal channel, upstream of the asphalt crossing at z=90.
const quay=6, footway=66
const smooth=(n:number)=>n<=0?0:n>=1?1:n*n*(3-2*n)

// Suppress map scatter around the quays, including the approaches to the
// footbridge. Leave the wooded outer slopes and the next town untouched.
export function insidePaiNan(x:number,z:number){
  return x>=-143&&x<=-6&&z>=44&&z<=132
}

export function gradePaiNan(x:number,z:number,y:number){
  if(x<=-154||x>=-3||z<=30||z>=178)return y
  // Keep the traffic lanes and the bridge's submerged channel untouched.
  const road=Math.abs(z-90)
  if(road<=4)return y
  const west=x<-70
  if((!west&&(z<=56||z>=144))||(x>=-73&&x<=-52))return y
  const margin=west
    ? Math.min((x+154)/14,(z-30)/17,(178-z)/50)
    : Math.min((-3-x)/5,(z-56)/8,(144-z)/15)
  const edge=west?-100-x:x+38
  // The steep western ridge previously reached right to the water.
  // Grade its shoulder as well, without blocking the river with a berm.
  const bank=edge>=0?quay:Math.min(y,quay)+Math.max(0,quay-y)*smooth(1+edge/14)
  const blend=smooth(Math.min(margin,(road-4)/4))
  return blend===1?bank:y+(bank-y)*blend
}

function crossing(a:MonsoonLayout){
  // The narrow timber walk has its own floor, not a raised terrain strip:
  // boats can pass beneath. Both ends overlap the level banks by 2 m.
  const y=quay+.14
  a.part('poi-planks',-69,y-.34,footway,66,.34,4.2)
  for(const side of [-1,1]){
    const z=footway+side*1.92
    a.part('poi-post',-69,y-.64,z,66,.3,.24)
    a.part('poi-rail',-69,y+.77,z,66,.16,.16)
    for(let x=-101;x<=-37;x+=8){
      const bottom=x===-93||x===-85||x===-53||x===-45?-9:y-.08
      a.part('poi-post',x,bottom,z,.27,y+1.04-bottom,.27)
    }
  }
}

function stall(a:MonsoonLayout,x:number,z:number,teal:boolean){
  // Open-sided produce stalls alternate their counter and canopy colours.
  for(const u of [-2,2])for(const v of [-1.3,1.3])
    a.box('poi-post',x+u,z+v,.16,.16,2.65)
  a.box(teal?'poi-awning':'poi-cloth',x,z,4.8,3.4,.16,2.65)
  a.box('poi-planks',x,z+(teal?.94:-.94),3.6,.75,.9)
  a.loot(x,z)
}

export function buildPaiNan(a:MonsoonLayout){
  // Offset the two rows to give the small lanes distinct silhouettes.
  // The two-storey shops face the crossing; the huts open into yards.
  a.building(-130,54,12,10, 1,'lodge',2)
  a.building(-111,54,10,9,  1,'lodge')
  a.building(-132,75,11,9,  1,'store')
  a.building(-112,76,12,10,-1,'store',2)
  a.building(-131,106,11,9, 1,'lodge')
  a.building(-112,106,12,10,-1,'store',2)
  a.building(-117,121,11,9,-1,'lodge')

  a.building(-28,76,12,10,-1,'store',2)
  a.building(-13,76,9,9,   1,'lodge')
  a.building(-27,105,11,10,-1,'lodge')
  a.building(-13,106,9,9, -1,'store')
  a.building(-24,122,12,10,-1,'lodge',2)

  crossing(a)
  stall(a,-121,76,true)
  stall(a,-122,106,false)
  stall(a,-34,116,true)
  for(const [x,z] of [[-138,61],[-132,116],[-103,108],[-35,101],[-13,120]]){
    a.box('crate',x,z,1.65,1.45,1.1)
    a.loot(x,z+1.65)
  }
}
