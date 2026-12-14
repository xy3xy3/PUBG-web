import type {MonsoonLayout} from './monsoonLayout.js'

// Ember Yard: a hooked, twin-wing brick hall on the west side of the
// crossroads. Each floor is one connected building, not overlapping houses.
// The flanking doors face a recessed motor court; the two outer flights
// lead directly to the upper galleries. Both wings and the west switchback
// have roof access. All dimensions below refer to the same solid geometry.
export function buildBootcamp(a:MonsoonLayout){
  const rise=3.25,slab=.25
  const wallAt=(level:number)=>level===0?'poi-concrete':'poi-brick'
  type Orientation='x'|'z'
  // A facade runs along the named axis. Cut out the opening instead of
  // drawing a dark pane over a solid wall. No sill = walk-in portal.
  function facade(axis:Orientation,line:number,from:number,to:number,base:number,
    middle=(from+to)/2,span=3,sill=1.06){
    const panel=(lo:number,hi:number,h:number,y:number,kind=wallAt(base))=>{
      const mid=(lo+hi)/2
      if(axis==='x')a.box(kind,mid,line,hi-lo,.3,h,y)
      else a.box(kind,line,mid,.3,hi-lo,h,y)
    }
    const left=middle-span/2,right=middle+span/2
    panel(from,left,rise-slab,base)
    panel(right,to,rise-slab,base)
    if(sill)panel(left,right,sill,base,'sill')
    panel(left,right,.52,base+rise-slab-.52)
  }

  for(let level=0;level<2;level++){
    const base=level*rise,kind=level?'roof':'deck',at=base+rise-slab
    facade('z',-46,-9,9,base,0,5)
    // The arrival court reads as three bays from the air. Preserve the
    // old doorway and leave the flanking windows open on both floors.
    facade('z',-24,-3,3,base,0,3.6,level?1.06:0)
    for(const side of [-1,1])facade('z',-24,side*6-3,side*6+3,base,side*5.5,2.4)

    // The long strip around the stairwell must have actual openings on
    // alternating sides: a single unbroken slab would seal both flights.
    const gap=level?-41.75:-44.25
    const floor=(lo:number,hi:number,z:number,d:number)=>{
      if(hi>lo)a.box(kind,(lo+hi)/2,z,hi-lo,d,slab,at)
    }
    floor(-46,gap-1.25,0,6.5)
    floor(gap+1.25,-24,0,6.5)
    for(let i=0;i<13;i++){
      const t=(i+.5)*.5-3.25
      a.box('stair',gap,level?-t:t,2.5,.5,slab,base+i*.25)
    }
    for(const side of [-1,1]){
      floor(-46,-24,side*6.125,5.75)
      facade('x',side*9,-46,-35,base)
      // Two separate passages between the central concourse and each
      // gallery, with a small room off the side of each gallery.
      a.box(wallAt(base),-30,side*9,5,.3,rise-slab,base)
      facade('x',side*9,-24,-9,base,-18,3.2,level?1.06:0)
      facade('z',-35,side*13-4,side*13+4,base)
      facade('x',side*17,-35,-24,base,-30,3.6,level?1.06:0)
      facade('x',side*17,-24,-18,base,-20.5,2.6,level?0:1.06)
      facade('z',-18,side*20-3,side*20+3,base)
      facade('x',side*23,-18,-9,base)
      facade('z',-9,side*19.5-3.5,side*19.5+3.5,base,side*19.5,2.7,level?1.06:0)
      facade('z',-9,side*12.5-3.5,side*12.5+3.5,base)
      facade('z',-22,side*13-4,side*13+4,base,side*13,3,0)
      a.box(wallAt(base),-12,side*17,6,.3,rise-slab,base)
      if(level===0)a.box(kind,-22,side*13,26,8,slab,at)
      else{
        // Each long roof slot opens directly onto the gallery. Keep full
        // walking strips on both sides, and land beyond the last tread.
        const z=side*13,start=-19.5,end=-13
        floor(-35,start,z,8)
        floor(end,-9,z,8)
        for(const edge of [-1,1])floor(start,end,z+edge*2.625,2.75)
        for(let i=0;i<13;i++)
          a.box('stair',start+(i+.5)*.5,z,.5,2.5,slab,base+i*.25)
      }
      a.box(kind,-13.5,side*20,9,6,slab,at)
      a.box('crate',-25.8,side*14.8,2.2,1.5,1.15,base)
      a.box('crate',-33.8,side*5,1.5,2.8,1.26,base)
    }
  }
  // Raised stair head with a view onto the accessible roof.
  facade('z',-39,-6,6,2*rise,0,3,0)
  facade('z',-46,-6,6,2*rise)
  a.box('roof',-42.5,0,7,12,slab,3*rise-slab)
  for(const side of [-1,1]){
    facade('x',side*6,-46,-39,2*rise)
    a.box('poi-concrete',-31.5,side*16.75,6,.4,.86,2*rise)
    a.box('poi-concrete',-13.5,side*22.75,8.8,.4,.86,2*rise)
    a.box('poi-concrete',-24.25,side*6,.4,5,.86,2*rise)
    // A low brick curb traces the two return wings without fencing in
    // the roof or blocking the route around either stair opening.
    a.box('poi-brick',-16.5,side*9.16,15,.32,.22,2*rise)
    a.box('poi-brick',-9.16,side*15.935,.32,13.23,.22,2*rise)
    // Freestanding outer landings are flush with the gallery openings.
    a.box('deck',-20.25,side*18.275,4.5,2.55,slab,rise-slab)
    a.box('poi-concrete',-20.25,side*19.4,4.5,.3,.83,rise)
    for(let i=0;i<13;i++)
      a.box('stair',-29+(i+.5)*.5,side*18.35,.5,2.4,(i+1)*.25)

    // Taller barracks and long maintenance sheds on the far side of the
    // crossroads; low walls and gates leave the roads and verge clear.
    a.building(17,side*16,14,13,-side,'barracks',2)
    a.building(38,side*15,16,13,-side,side<0?'works':'depot')
    a.building(16,side*36,17,11,-side,'barracks')
    a.building(-16,side*36,18,11,-side,'works')
    a.box('fence',35,side*31,17,.34,1.5)
    a.box('cargo',34,side*27,7,2.5,2.4)
    a.box('cargo',-35,side*28,2.6,7,2.55)
    a.box('fence',-30,side*33,7,.35,1.5)
    a.box('crate',-39,side*13,2,2,1.4)
    a.box('crate',-21,side*5.8,1.8,1.6,1.1)
    for(const [x,z] of [[-40,6],[-30,3],[-26,6],[-32,13],[-24,11],[-18,13],
      [-14,11],[-12,20],[-16,21],[-16,5],[-33,27],[30,27],[8,7]])a.loot(x,z*side)
    a.spawn(8*side,0)
  }
  // Classic courtyard radio lattice. The legs are solid, but the space
  // between them and the route from the yard to the hall remain open.
  const tower={x:-9.5,z:6.6,span:2.15}
  a.box('poi-concrete',tower.x,tower.z,2.9,2.9,.28)
  for(const u of [-1,1])for(const v of [-1,1])
    a.box(u===-1&&v===-1?'poi-mast-anchor':'poi-mast-leg',tower.x+u*tower.span/2,tower.z+v*tower.span/2,.19,.19,17,.28)
  // Keep equipment away from the exterior stairs and central roof landing.
  for(const [x,z] of [[-30,-7.45],[-30,7.45],[-25,12.65],[-35,-4.6],[-13,20.7]]){
    a.box('poi-concrete',x,z,1.2,1.24,.67,2*rise)
    a.box('poi-metal',x,z,1.32,1.36,.15,2*rise+.67)
  }
  for(const x of [-15,-13])a.box('crate',x,-8.35,1.56,1.55,1.12)
  a.box('crate',-15,-8.35,1.46,1.45,.92,1.12)
  // Silhouette marker above the west service yard.
  for(const dx of [-1,1])for(const dz of [-1,1])
    a.box('poi-concrete',-43+dx*1.5,-21+dz*1.5,.45,.45,9)
  a.box('poi-concrete',-43,-21,5.6,5.6,.4,9)
  a.box('poi-tank',-43,-21,4.8,4.8,3.4,9.4)
  a.vehicle(5,16)
}
