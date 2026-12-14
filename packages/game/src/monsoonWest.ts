import type {MonsoonLayout} from './monsoonLayout.js'

// Placement is relative to the existing dry pads. The east/west street
// through the ruins and Ha Tinh becomes an approach to the river bridges.
function yard(a:MonsoonLayout,x:number,z:number){
  return {
    box:(kind:string,u:number,v:number,w:number,d:number,h:number,y=0)=>
      a.box(kind,x+u,z+v,w,d,h,y),
    house:(u:number,v:number,w:number,d:number,front:number,style:Parameters<MonsoonLayout['building']>[5],levels=1)=>
      a.building(x+u,z+v,w,d,front,style,levels),
    supply:(u:number,v:number)=>a.loot(x+u,z+v)
  }
}
type Yard=ReturnType<typeof yard>

// A roof that can be landed on, with two complete routes back down.
// A long ground-level arcade opens into three chambers; the entrance
// facing the street lines up with a second gate in the southern garden.
function ruins({box,house,supply}:Yard){
  house(-31,10,10,9,1,'lodge')
  const stone='poi-limestone',dark='poi-rock'
  function pier(u:number,v:number,base:number,height:number){
    box(dark,u,v,1.9,1.9,.42,base)
    box(stone,u,v,1.28,1.28,height-.84,base+.42)
    box(dark,u,v,1.72,1.72,.42,base+height-.42)
  }
  // Both gallery floors span the openings under them. No generated house
  // or sloping roof is hidden inside this structure.
  box(dark,0,-20,40,20,.36,3.64)
  box(stone,0,-20,18,14,.32,6.68)
  for(const s of [-1,1]){
    for(const u of [3.6,10.5,18.8]){
      pier(s*u,-11.1,0,3.64)
      pier(s*u,-28.9,0,3.64)
    }
    for(const v of [-11.1,-28.9]){
      box(stone,s*14.65,v,7.02,1.08,2.98)
      box(stone,s*7.05,v,5.65,1.08,.62,3.02)
      box(dark,s*14.65,v,7.2,1.22,.9,4)
      box(stone,s*12.5,v,2.9,1.16,.65,4.9)
    }
    for(const v of [-14.65,-25.35]){
      box(stone,s*18.8,v,1.1,5.85,3.64)
      box(dark,s*9,v,1.22,6.4,3.64)
      pier(s*7.8,v,4,2.68)
    }
    // The long flights reach the terrace from the side courtyards.
    // Short flights climb to the top from that same terrace.
    for(let i=0;i<16;i++)
      box('stair',s*(27.75-i*.5),-20,.5,4.6,(i+1)*.25)
    for(let i=0;i<12;i++)
      box('stair',s*(14.75-i*.5),-20,.5,3.4,(i+1)*.25,4)
    for(const v of [-14,-26]){
      box(dark,s*5.3,v,4.6,1.1,.82,7)
      box(stone,s*7.4,v,1.25,1.25,1.32,7)
    }
    // A broken cloister and a short, freestanding gate on the other
    // side of the street. Leave the southern access road wide open.
    pier(s*7,20,0,4.1)
    pier(s*15,20,0,4.1)
    box(dark,s*11,20,10.2,2,.65,4.1)
    for(let i=0;i<3;i++){
      const v=10+i*8
      box(stone,s*23,v,2.3,2.3,.5)
      box(dark,s*23,v,1.4,1.4,1.15+((i+s+1)%3)*.87,.5)
      box(stone,s*31,-9-i*8,2.5,6.4,1.35+(i===2?1.05:0))
    }
    box(dark,s*15,28,11,2,1.42)
    box(stone,s*19,28,2.1,1.8,1.1,1.42)
    box(dark,s*13,10,6,1.6,1)
    for(const [u,v] of [[3,-16],[5,-23],[7,-20],[13,-15],[14,-24],
      [17,-20],[23,-13],[20,12],[12,18],[21,24],[26,-26]])supply(s*u,v)
  }
  // Offset the crown from the stair axis; an uninterrupted strip down
  // the middle lets players cross the roof from east to west.
  for(const [i,w] of [5.4,4.4,3.2,2].entries())
    box(i%2?stone:dark,0,-24,w,w,.64,7+i*.64)
  box('poi-gold',0,-24,.72,.72,1.8,9.56)
}

// The west road runs through a pair of low yards. The open watch deck
// has a proper stair and a gap in the rail instead of a cosmetic ladder.
function alpha({box,house,supply}:Yard){
  house(-17,16,16,12,-1,'works')
  house(17,17,16,11,-1,'barracks')
  house(17,-14,14,13,1,'station',2)
  for(const dx of [-3,3])for(const dz of [-2.4,2.4]){
    box('poi-concrete',-13+dx,-15+dz,1,1,.7)
    box('poi-metal',-13+dx,-15+dz,.36,.36,5.65,.7)
  }
  box('deck',-13,-15,7.4,6,.25,2.75)
  box('poi-metal',-13,-15,8.1,6.5,.25,6.35)
  box('poi-metal',-13,-17.8,7.4,.2,.9,3)
  for(const sign of [-1,1]){
    box('poi-metal',-13+sign*3.5,-15,.2,5.5,.9,3)
    box('poi-metal',-13+sign*2.45,-12.15,2.5,.2,.9,3)
    // Leave an east gate between the wall returns; the through road runs
    // north–south, well clear of the adjoining rock shelves.
    box('poi-concrete',29,sign*4.25,.65,2.5,1.9)
    box('fence',sign*29,sign*13,.36,13,1.4)
    box('poi-concrete',sign*15,sign*27,16,.6,1.55)
    box('cargo',sign*8,-24,2.8,6.4,2.55)
    box('crate',sign*21,6,2,2,1.1)
    for(const [u,v] of [[18,6],[9,-8],[16,-24],[26,-3]])supply(sign*u,v)
  }
  for(let i=0;i<12;i++)
    box('stair',-13,-6.25-i*.5,2.4,.5,(i+1)*.25)
  box('cargo',-22,-14,2.6,8,2.5)
  box('poi-metal',-20,-24,.65,.65,10)
  box('poi-gold',-20,-24,3.8,.44,.4,9.1)
  box('poi-metal',-20,-24,.18,.18,3.5,10)
  box('poi-concrete',-29,0,.65,11,1.9)

  // A weathered outcrop on the east rim, with a broken high face and a
  // walkable spine. Both ends step back down to the unmodified town pad.
  box('poi-rock',34,-7.5,4.6,3,2.5)
  box('poi-limestone',37.25,-7.85,1.9,2.3,3.65)
  box('poi-rock',37.1,-5.4,1.6,2.6,2.8)
  for(const sign of [-1,1]){
    let edge=1.5
    for(const [i,depth] of [.7,.5,.45,.6,.45,.75,.5,.6,.45].entries()){
      const width=4.5-i*.19+.32*Math.sin(i*2+sign)
      box('poi-rock',36.3-width/2,-7.5+sign*(edge+depth/2),width,depth,(9-i)*.25)
      edge+=depth
    }
  }
  supply(-13,-15)
  supply(-19,-15)
}

// Staggered shopfronts face the bridge road. The produce canopy makes
// a second pedestrian route through the two rows on the north bank.
function haTinh({box,house,supply}:Yard){
  house(-24,-11,10,9,1,'lodge')
  house(-11,-12,11,9,1,'store',2)
  house(-15,-25,11,9,1,'lodge')
  house(-23,13,11,11,-1,'store',2)
  house(-10,16,10,9,-1,'lodge')
  house(13,12,10,10,-1,'store')
  house(25,13,10,9,-1,'lodge')
  house(15,24,11,9,-1,'lodge')
  house(13,-23,11,10,1,'store')
  for(const u of [10,19,28]){
    const v=u===19?-10.25:-10
    for(const dx of [-3.3,3.3])for(const dz of [-2,2])
      box('poi-post',u+dx,v+dz,.22,.22,2.85)
    box(u===19?'poi-cloth':'poi-awning',u,v,8,5,.23,2.85)
    box('poi-planks',u,v-1.5,4.9,.78,.83)
    box('crate',u-2.65,v+1.3,1.1,1.2,1.13)
    supply(u,v+.5)
  }
  box('poi-rail',-24,-19,7.6,.48,1)
  box('poi-rail',26,-19,7.6,.48,1)
  box('crate',-23,23,2.8,1.45,1.2)
  supply(-20,23)

  // The market's freight shed opens onto the hillside and the road.
  // Keep the raised roof on two transverse beams and the centre aisle clear.
  for(const side of [-1,1]){
    const end=-27+side*5.25
    for(const x of [-6,6]){
      box('poi-metal',x,end,.28,.28,4.2)
      box('poi-metal',x/3,end,.22,.28,.68,4.5)
    }
    box('poi-metal',0,end,12.28,.28,.3,4.2)
    box('poi-metal',side*4.25,-27,4.5,11.6,.2,4.5)
    box('poi-concrete',side*6,-27,.32,6.6,1.08)
  }
  box('poi-awning',0,-27,4.8,11.6,.22,5.18)
  box('cargo',-3.4,-27.4,2.5,6.2,2.55)
  box('cargo',3.4,-26.6,2.5,6.2,2.55)
}

export function buildWest(a:MonsoonLayout,siteName:string):boolean{
  function district(x:number,z:number,build:(site:Yard)=>void){
    build(yard(a,x,z))
    a.spawn(x-8,z)
    a.spawn(x+8,z)
    a.vehicle(x+5,z+16)
    return true
  }
  switch(siteName){
    case 'Bell Court': return district(-201,90,ruins)
    case 'Ironwood': return district(-195,-179,haTinh)
    case 'Salt Pier': return district(-302,-111,alpha)
    default: return false
  }
}
