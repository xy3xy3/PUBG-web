import type {MonsoonLayout} from './monsoonLayout.js'

// An open limestone works below the old southeast ridge. Keep the active
// floor and haul grades in the simulation height field, not render-only slabs.
export const quarryLabel={name:'Chalk Quarry',x:224,z:44}
const {x:cx,z:cz}=quarryLabel
const {abs,max,min,sqrt}=Math
const floor=1.8, yard=6.75

// Offset octagon: clip the northeast corner short of the through road.
const radius=(u:number,v:number)=>max(abs(u),1.14*abs(v),.74*abs(u+v),.71*(v-u),.9*(u-v))
function ease(a:number,b:number,t:number){
  if(t<=a)return 0
  if(t>=b)return 1
  const k=(t-a)/(b-a)
  return k*k*(3-2*k)
}

export function inQuarry(x:number,z:number){
  const u=x-cx,v=z-cz
  return (u>-73&&u<-54&&abs(v+1)<19)||(abs(u)<61&&abs(v)<54&&radius(u,v)<61)
}

// Paint the work roads without letting the general road grader fill the pit.
// The worn apron follows the first bench, reached from either end of the ramp.
export function quarryTrackDistance(x:number,z:number){
  const u=x-cx,v=z-cz
  if(abs(u)>82||abs(v)>82)return 28
  const r=radius(u,v)
  return min(28,abs(r-32),max(abs(u+v)*Math.SQRT1_2,u-37,-v-37,v-62,-u-62))
}

export function quarryGround(x:number,z:number,y:number){
  const u=x-cx,v=z-cz
  // Lower only the old hills around the industrial site, blending before the
  // boundary. A haul road should not meet the previous hill as a vertical cliff.
  if(abs(u)<90&&abs(v)<90){
    const grading=(1-ease(66,90,Math.hypot(u,v)))*ease(-84,-72,u)
    y-=max(0,y-yard)*grading
    // The west loading yard sits outside the rock cuts. Flatten only the
    // apron, blending back into Bhan's eastern slope before its road pad.
    if(u>-74&&u<-54&&abs(v+1)<22)
      y+=(yard-y)*ease(0,1,min((u+74)/3,(-54-u)/2,(22-abs(v+1))/5))
  }
  if(abs(u)>=61||abs(v)>=54)return y
  const r=radius(u,v)
  if(r>=61)return y

  // Two rain-filled cuts on opposite sides of the dry crossing. Their beds
  // are below the common sea plane but above the forced swimming threshold.
  let poolDepth=0
  if(r<23){
    const side=u<0?-1:1,dx=u-side*11,dz=v-side*9
    poolDepth=2.8*(1-ease(3.7,7.6,sqrt(dx*dx+1.4*dz*dz)))
  }

  const level=floor+3.4*ease(22,29,r)+4*ease(35,41,r)+4*ease(46,52,r)
  const rim=level+(y-level)*ease(49,56,r)
  // Flared junctions at the loading bench. A continuous 9 m wide road
  // avoids the cliff faces, with both exits blending into natural ground.
  const ramp=floor+3.4*ease(9,29,r)+.8*ease(35,52,r)
  const verge=ramp+(y-ramp)*ease(40,61,r)
  return verge+(rim-verge)*ease(6.5,18,abs(u+v))-poolDepth
}

export function buildQuarry(a:MonsoonLayout){
  // Facing goods doors leave a through alley. A service stair reaches the
  // north roof; the other roof is separated by a short, jumpable gap.
  const west=cx-63,roof=5.1+.32
  a.building(west,cz-8,14,12,1,'works')
  a.building(west,cz+8,14,12,-1,'depot')
  for(let i=0;i<22;i++)a.box('stair',west+5.75-i*.5,cz-16,.5,2.5,roof*(i+1)/22)
  a.box('poi-metal',west-6,cz-15.875,2,2.75,roof)
  a.box('poi-gold',west-6.9,cz-15.875,.2,2.75,.9,roof)
  a.box('poi-gold',west-6,cz-17.15,2,.2,.9,roof)

  // Travelling block hoist over the east apron. The suspended grab leaves
  // room underneath for a vehicle, with supports outside the dry crossing.
  function frame(u:number,v:number,y:number,w:number,h:number,d:number,kind='poi-metal'){
    a.part(kind,cx+u,y,cz+v,w,h,d)
  }
  for(const side of [-1,1]){
    for(const u of [17,21]){
      frame(u,side*4.7,.5,1.15,2.9,1.15,'poi-concrete')
      frame(u,side*4.7,3.4,.52,6.5,.52,'poi-gold')
    }
    frame(19,side*4.7,9.9,5.6,.65,.75)
    frame(19,side*4.7,5.7,4.1,.28,.4)
  }
  for(const u of [17.5,20.5])frame(u,0,10.55,.58,.78,13,'poi-gold')
  frame(19,-1,11.33,3.9,.78,2)
  for(const u of [18.2,19.8])frame(u,-1,7.1,.09,4.23,.09)
  frame(19,-1,6.6,2.2,.5,1.38,'poi-gold')

  // Staggered stacks of sawn blocks, with supplies beside (not underneath)
  // them. The first bench and both haul approaches stay free of obstacles.
  for(const side of [-1,1]){
    for(const [u,v,w,d,h] of [
      [6,17,4.5,2.6,1.25],[20,8.8,3.3,2.2,1.35],[43,9,3,6,2.2],
      [13,38,5.8,2.6,1.1],[24,34,5,2.2,1.6]
    ]){
      a.box('poi-limestone',cx+side*u,cz+side*v,w,d,h+.4,-.4)
      a.box('poi-rock',cx+side*(u+.25),cz+side*v,w*.7,d*.82,h*.6,h)
    }
    a.box('cargo',cx+side*43,cz-side*2.8,2.6,7,2.6)
    a.box('crate',cx+side*5.7,cz+side*3.1,1.65,1.45,1.25)
    for(const [u,v] of [[4,3],[11,2.4],[16,3],[7,14.8],[3,18],[19,11.8],
      [29.2,9],[10,25.6],[23,19],[43,13],[41,-7],[13,36]]){
      a.loot(cx+side*u,cz+side*v)
    }
    a.spawn(cx+side*8,cz)
  }
}
