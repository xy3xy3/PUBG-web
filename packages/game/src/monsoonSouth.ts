import type {MonsoonLayout} from './monsoonLayout.js'

// Monsoon's two coastal districts share the east road but have very
// different waterfronts: a timber fishing jetty and a working cargo pier.
// Keep the ends clear of scatter beyond the circular building pads.
export function insideSouth(x:number,z:number){
  return x>=281&&x<=337&&z>=176&&z<=193 ||
         x>=275&&x<=332&&z>=253&&z<=302
}

function fishingVillage(a:MonsoonLayout){
  // The long sight line down the market lane opens out onto the sea.
  // The western forecourt is reserved for the motorcycle and through road.
  a.building(222,165,12,11, 1,'lodge',2)
  a.building(238,166,10, 9, 1,'store')
  a.building(230,196,15,11,-1,'lodge')
  a.building(259,165,10, 9, 1,'store')
  a.building(274,169,11,10, 1,'lodge',2)
  a.building(266,197,12,11,-1,'store')
  a.building(281,194,10, 9,-1,'lodge')

  // Open fish market with alternating canvas and timber drying tables.
  for(const [x,z,side] of [[269,177,-1],[277,187,1],[285,177,-1]]){
    for(const u of [-2.5,2.5])for(const v of [-1.4,1.4])
      a.box('poi-post',x+u,z+v,.18,.18,2.6)
    a.box(side<0?'poi-awning':'poi-cloth',x,z,6,3.7,.16,2.6)
    a.box('poi-wood',x,z+side,4.8,.85,.88)
    a.loot(x,z-.45*side)
  }
  a.box('crate',260,186,1.6,1.5,1.1)
  a.box('crate',229,173,1.6,1.5,1.1)
  a.box('fence',219,189,9,.32,1.3)
  a.loot(225,187)
  a.loot(227,173)
  a.loot(261,175)

  // An over-water landing on piles, separate from the actual seabed.
  // The north/south gap between the piles stays open for small boats.
  a.part('poi-planks',308,4.82,182,42,.32,3.6)
  a.part('poi-planks',331,4.82,182,4,.32,13)
  for(const x of [291,300,309,318,328])for(const side of [-1,1]){
    a.part('poi-post',x,-9,182+1.56*side,.26,14.95,.26)
    if(x<318)a.part('poi-rail',x+4.5,5.74,182+1.56*side,9,.16,.2)
  }
  for(const side of [-1,1])a.part('poi-post',332,-9,182+side*5.6,.4,14.8,.4)
  a.spawn(241,182)
  a.spawn(257,182)
  a.vehicle(254,198)
}

function southCamp(a:MonsoonLayout){
  // Four gates line up with the two full-width circulation axes. Clip
  // the corners of the enclosing wall to stay on the small southern pad.
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      a.box('poi-concrete',34+side*30,277+end*13,.46,16,1.8)
      a.box('poi-concrete',34+side*13,277+end*30,16,.46,1.8)
      a.box('poi-brick',34+side*30,277+end*5,.78,.78,2.35)
      a.box('poi-brick',34+side*5,277+end*30,.78,.78,2.35)
    }
  }
  a.building(17,261,17,11, 1,'barracks')
  a.building(51,261,15,12, 1,'station',2)
  a.building(51,294,15,10,-1,'barracks')
  a.building(18,299,14, 9,-1,'store')
  for(const [x,z] of [[27,270],[43,270],[56,284],[26,292]]){
    a.box('crate',x,z,1.7,1.5,1.12)
    a.loot(x+1.8,z)
  }
  a.box('cargo',54,252,7,2.6,2.45)
  a.box('cargo',46,302,7,2.6,2.45)

  // A manned lookout beside the west gate. The stairwell faces the
  // parade square, its last tread flush with the covered landing.
  for(const side of [-1,1]){
    for(const end of [-1,1])a.box('poi-metal',12+side*2.4,287+end*2.4,.36,.36,6.4)
    a.box('poi-metal',12,287+side*2.5,5.4,.24,.84,3.5)
  }
  a.box('deck',12,287,5.4,5.4,.25,3.25)
  a.box('poi-metal',9.5,287,.24,5.4,.84,3.5)
  a.box('poi-awning',12,287,6,6,.22,6.4)
  for(let i=0;i<14;i++)a.box('stair',21.45-i*.5,287,.5,2.4,(i+1)*.25)
  for(let i=0;i<5;i++)a.box(i%2?'poi-brick':'poi-plaster',12,287,.45,.45,1.45,6.62+i*1.45)
  for(const level of [10.6,12.75])a.box('poi-metal',12,287,2.8,.18,.18,level)
  a.loot(12,287)
  a.spawn(26,277)
  a.spawn(42,277)
  a.vehicle(39,293)
}

export function buildSouth(a:MonsoonLayout,siteName:string):boolean{
  if(siteName==='Pearl Docks')fishingVillage(a)
  else if(siteName==='Reed Bay')southCamp(a)
  else return false
  return true
}

// An open-ended freight shell. A solid cargo prop would block the aisle
// and hide the pickup; instead both ends and the interior are traversable.
function throughContainer(a:MonsoonLayout,x:number,z:number,color:string){
  for(const side of [-1,1]){
    a.box(color,x,z+1.45*side,8,.14,2.65)
    for(const end of [-1,1])a.box('poi-metal',x+end*3.88,z+side*1.45,.24,.24,2.76)
  }
  a.box(color,x,z,8,3.04,.16,2.65)
  a.loot(x,z)
}

// A secondary coastal stop, not a new final-circle centre. The road
// from the fishing village turns west here; all loading bays face inwards.
export function buildDocks(a:MonsoonLayout){
  a.building(228,260,20,15, 1,'works')
  a.building(228,294,20,15,-1,'depot')
  a.building(266,255,19,13, 1,'works')
  throughContainer(a,263,269,'poi-awning')
  throughContainer(a,270,285,'poi-cloth')
  throughContainer(a,257,297,'poi-metal')
  for(const [x,z] of [[258,285],[271,297],[273,268],[242,304]]){
    a.box('cargo',x,z,7.4,2.8,2.65)
    a.loot(x,z+2.3)
  }
  a.box('cargo',271,297,7.4,2.8,2.65,2.65)
  a.box('crate',242,271,1.65,1.45,1.2)
  a.box('crate',254,264,1.65,1.45,1.2)
  a.loot(244,271)
  a.loot(255.8,264)

  // Forked quay. A real deck spans the falling beach, with room for a
  // boat to pass under either arm and berth in the recessed middle.
  a.part('poi-concrete',288,4.5,277,20,.65,36)
  for(const side of [-1,1]){
    const z=277+side*13
    a.part('poi-concrete',312,4.5,z,28,.65,10)
    for(const x of [296,308,324])for(const end of [-1,1])
      a.part('poi-metal',x,-9,z+end*4.1,.68,13.5,.68)
    for(const x of [309,324])a.part('poi-metal',x,5.15,z-side*4.1,.62,.62,.62)
    a.part('cargo',305,5.15,z+side*2,7,2.6,2.65)
  }

  // High travelling crane: two parallel girders, a movable-looking cab
  // and a suspended spreader. The clear lane runs below the hook.
  for(const side of [-1,1]){
    const z=277+side*6
    for(const x of [281,295]){
      a.part('poi-metal',x,5.15,z,2.6,1.25,1.9)
      a.part('poi-brick',x,6.4,z,1.14,10,1.16)
    }
    a.part('poi-brick',293,16.4,z,31,1.25,1.36)
    a.part('poi-metal',293,16.18,z,31,.22,1.52)
  }
  for(const x of [281,295])a.part('poi-metal',x,15.28,277,1.24,.9,13)
  a.part('poi-brick',299,17.65,277,4,1.2,13.7)
  a.part('poi-gold',299,14.45,281,2.3,3.2,2.1)
  for(const side of [-1,1])a.part('poi-metal',299+side*1.4,10.2,277,.12,7.45,.12)
  a.part('poi-gold',299,9.48,277,4.3,.72,1.25)
  mooredFreighter(a)
}

// The north pier ends at (326,264). Keep the hull outboard of that tip,
// clear of both boat lanes and the small craft moored in the central notch.
// All parts use absolute heights: the ground beneath the ship is deep water.
function mooredFreighter(a:MonsoonLayout){
  const keel=335,deck=5.15
  const fit=(kind:string,u:number,v:number,z:number,w:number,h:number,d:number)=>
    a.part(kind,keel+u,deck+v,z,w,h,d)

  // Deep teal hull with a red working deck, stepping in towards the bow.
  for(const [z,w,d] of [[248.5,12,37],[229,10,2],[227,7,2],[225,4,2]]){
    fit('poi-tank',0,-7,z,w,6.68,d)
    fit('poi-brick',0,-.32,z,w,.32,d)
  }
  fit('poi-planks',-7.5,-.24,264,3,.24,3)
  for(const side of [-1,1]){
    fit('poi-metal',-7.5,.73,264+side*1.43,3,.09,.12)
    for(const u of [-8.92,-6.08])fit('poi-metal',u,0,264+side*1.43,.12,.73,.12)
  }
  // Port rail has a break for the gangway. The two side aisles and
  // central cargo passage each lead from the bridge house to the bow.
  fit('poi-awning',-5.88,0,246.25,.24,.76,32.5)
  fit('poi-awning',-5.88,0,266.25,.24,.76,1.5)
  fit('poi-awning',5.88,0,248.5,.24,.76,37)
  fit('poi-awning',0,0,266.88,11.52,.76,.24)
  fit('poi-metal',0,0,227,.22,5.6,.22)
  fit('poi-metal',0,4.6,227,2.7,.14,.16)
  fit('poi-gold',0,5.6,227,.42,.45,.42)
  for(const y of [0,2.45])fit('cargo',-3.22,y,238,2.43,2.45,7)
  fit('cargo',3.22,0,244,2.43,2.45,7)
  fit('crate',3.25,0,233,1.65,1.19,1.45)
  for(const side of [-1,1])fit('poi-cloth',1.32*side,0,238,.16,2.45,7)
  fit('poi-metal',0,2.45,238,2.8,.15,7)

  // Walk through the lower cabin, or take the outside steps to the
  // bridge gallery. Split bulkheads leave both central doors open.
  for(const side of [-1,1]){
    fit('poi-salt',3.18*side,0,257,.24,2.74,8)
    for(const z of [253.12,260.88]){
      fit('poi-salt',side*2,0,z,2.12,2.74,.24)
      fit('poi-salt',side*.47,2.19,z,.94,.55,.24)
    }
    fit('poi-wood',2.7*side,0,257,.72,.9,3.2)
  }
  for(let i=0;i<12;i++)fit('stair',-4.5,0,247.25+i*.5,1.8,(i+1)*.25,.5)
  fit('poi-salt',0,2.74,257,10.8,.26,8)
  fit('poi-salt',0,3,258,5.6,1.22,4)
  fit('poi-tank',0,4.22,258,5.55,.96,3.95)
  fit('poi-salt',0,5.18,258,6.2,.32,4.6)
  for(const u of [-2.72,-.91,.91,2.72])fit('poi-salt',u,4.22,256,.13,.96,.14)
  for(const side of [-1,1]){
    fit('poi-metal',side*5.3,3.86,257,.1,.1,8)
    for(const z of [253.1,257,260.9])fit('poi-metal',side*5.3,3,z,.12,.86,.12)
  }
  fit('poi-brick',0,5.5,259,1.35,2.2,1.15)
  fit('poi-metal',0,7.7,259,1.5,.4,1.3)
}
