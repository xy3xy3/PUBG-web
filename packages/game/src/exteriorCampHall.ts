import {exteriorAnchors} from './exteriorAnchors.js'

// The reference marker is a district, not an entrance. Keep the intersection
// clear and set the hall on a plinth on its NW side. All geometry below is
// authored for this site. The aerial and clips in the reference notes show a
// red upper facade, a recessed court, stepped rooflines and a straight stair.
// The floor plan, storey heights and stair routes are our own, not surveyed.
type Kind='column'|'wall'|'partition'|'rail'|'floor'|'roof'|'foundation'|'lintel'|'sill'
export type CampHallBox=Readonly<{
  x:number;y:number;z:number;w:number;h:number;d:number;kind:Kind
}>
export type CampHallStair=Readonly<{
  x:number;z:number;w:number;d:number;low:number;high:number;up:'x'|'-x'|'z'|'-z'
}>
export type CampHall=Readonly<{
  walls:readonly CampHallBox[]
  floors:readonly CampHallBox[]
  stairs:readonly CampHallStair[]
  entry:Readonly<{x:number;z:number}>
}>

// All coordinates returned are world metres. Boxes use centres and full
// extents; a stair's low/high are tread elevations at the two opposite ends.
function buildHall():CampHall{
  const site=exteriorAnchors('sanhok').find(a=>a.name==='Bootcamp')!
  const x0=site.east-30,z0=site.south-40,base=13.25,rise=3.6,slab=.26
  const walls:CampHallBox[]=[],floors:CampHallBox[]=[],stairs:CampHallStair[]=[]
  function floor(x1:number,x2:number,z1:number,z2:number,level:number,kind:Kind){
    const h=level===0?3:slab
    floors.push({kind,x:x0+(x1+x2)/2,z:z0+(z1+z2)/2,y:base+level*rise-h/2,w:x2-x1,d:z2-z1,h})
  }
  // These branches are not a mirrored pair: a long two-storey west wing,
  // a short eastern porch wing, and a narrow north spine with a lower annex.
  floor(-20,20,-16,4,0,'foundation')
  floor(-20,-9,4,22,0,'foundation')
  floor(-17.5,-10.5,22,25,0,'foundation')
  floor(10.4,20,4,10.6,0,'foundation')
  floor(-8.5,5.75,-22,-16,0,'foundation')
  floor(5.75,17.75,-21,-16,0,'foundation')
  floor(-3,3,4,6,0,'foundation')
  floor(-21.8,-20,11,15,0,'foundation')
  floor(10.4,20,4,10.6,1,'roof')
  floor(5.75,17.75,-21,-16,1,'roof')
  stairs.push(
    {x:x0,z:z0+8.75,w:4.4,d:5.5,low:10.86,high:base,up:'-z'},
    {x:x0-22.95,z:z0+13,w:2.3,d:3.5,low:12.45,high:base,up:'x'},
  )

  // An opening is [centre, width, sill]. A zero sill is a walk-through
  // portal. The mesh and the walker's collision use these same split panels.
  function line(axis:'x'|'z',at:number,lo:number,hi:number,level:number,
    cuts:readonly [number,number,number][]=[],kind:Kind='wall',height=rise-slab){
    function panel(a:number,b:number,up:number,h:number,material:Kind){
      if(a>=b||h<=0)return
      const alongX=axis==='x',mid=(a+b)/2,thickness=kind==='partition' ? .2 : .3
      walls.push({kind:material,x:x0+(alongX?mid:at),z:z0+(alongX?at:mid),
        y:base+rise*level+up+h/2,w:alongX?b-a:thickness,d:alongX?thickness:b-a,h})
    }
    let cursor=lo
    for(const [centre,width,sill] of cuts){
      const a=centre-width/2,b=centre+width/2
      panel(cursor,a,0,height,kind)
      panel(a,b,0,sill,'sill')
      panel(a,b,2.52,height-2.52,'lintel')
      cursor=b
    }
    panel(cursor,hi,0,height,kind)
  }
  function rail(axis:'x'|'z',at:number,lo:number,hi:number,level:number,height=.92){
    line(axis,at,lo,hi,level,[],'rail',height)
  }

  for(const level of [0,1]){
    const next=level+1,kind=level?'roof':'floor'
    // Split each slab around the *arriving* flight. The turning landing
    // lies north of both wells, clear of the partition doorways.
    const cx=level?4.5:0
    floor(-20,cx-1.6,-16,4,next,kind)
    floor(cx+1.6,20,-16,4,next,kind)
    floor(cx-1.6,cx+1.6,-16,-7,next,kind)
    floor(cx-1.6,cx+1.6,0,4,next,kind)
    if(!level)floor(-20,-9,4,22,next,kind)
    floor(-17.5,-10.5,22,25,next,kind)
    floor(-8.5,5.75,-22,-16,next,kind)
    stairs.push({x:x0+cx,z:z0-3.5,w:3.2,d:7,low:base+level*rise,high:base+next*rise,up:level?'z':'-z'})
    for(const side of [-1,1])rail('z',cx+side*1.75,-7,0,next)
    rail('x',level?-7.15:.15,cx-1.6,cx+1.6,next)

    line('x',-15.85,-20,-8.5,level,[[-15,3,1],[-10.65,2.4,1]])
    line('x',-15.85,-8.5,5.75,level,[[-5.8,2.4,1],[0,3.8,0],[3.8,2.4,1]],'partition')
    line('x',-15.85,5.75,17.75,level,[[8.1,2.4,1],[13.5,3.2,0]],level?'wall':'partition')
    line('x',-15.85,17.75,20,level)
    line('x',3.85,-9,10.4,level,[[-5.7,2.8,1],[0,4,level?1:0],[5.1,2.4,1],[8.55,2.4,1]])
    line('x',3.85,-19.7,-9,level,[[-14.5,3,0]],'partition')
    line('x',3.85,10.4,19.7,level,[[13.5,3,0]],level?'wall':'partition')
    for(const side of [-1,1]){
      line('z',side*19.85,-15.7,4,level,[[-11,3,1],[-4,2.6,1],[1.5,2.4,1]])
      const backEdge=side>0&&!level?-15.75:-15.7
      const frontEdge=side>0?3.7:3.75
      line('z',side*9.6,backEdge,frontEdge,level,[[-10,2.8,0],[1.6,2.6,0]],'partition')
      line('x',-5.5,side<0?-19.7:9.7,side<0?-9.7:19.7,level,[[side*14.5,2.6,0]],'partition')
    }
    // Long wing, with a second ground entrance on the west.
    line('z',-19.85,4,21.7,level,[[7,2.8,1],[13,2.8,level?1:0],[18,2.4,1]])
    line('z',-9.15,4,21.7,level,[[7,2.6,1],[12,2.6,1],[18,2.6,1]])
    line('x',21.85,-20,-9,level,[[-14.5,3,0]])
    line('z',-17.35,22,24.7,level)
    line('z',-10.65,22,24.7,level)
    line('x',24.85,-17.5,-10.5,level,[[-14,3.2,1]])
    line('x',9.5,-19.7,-9.3,level,[[-14.5,2.6,0]],'partition')

    // The north spine joins the main gallery on both storeys. An east
    // opening leads into the small annex downstairs and to its deck above.
    line('x',-21.85,-8.5,5.75,level,[[-5.3,2.4,1],[1.5,3.8,1]])
    line('z',-8.35,-21.7,-15.95,level,[[-18.8,2.5,1]])
    line('z',5.6,-21.7,-16,level,[[-18.7,2.6,0]])
  }
  // Independent west-wing return from the gallery, using a narrow straight
  // flight beside the wall. Leave a clear strip for the gallery door.
  floor(-20,-19.25,4,22,2,'roof')
  floor(-16.75,-9,4,22,2,'roof')
  floor(-19.25,-16.75,4,11.5,2,'roof')
  floor(-19.25,-16.75,18.5,22,2,'roof')
  stairs.push({x:x0-18,z:z0+15,w:2.5,d:7,low:base+rise,high:base+2*rise,up:'z'})
  rail('z',-19.4,11.5,18.5,2)
  rail('z',-16.6,11.5,18.5,2)
  rail('x',11.35,-19.25,-16.75,2)

  // Short wing and low annex, each topped by a small outdoor gallery.
  for(const x of [10.55,19.85])line('z',x,4,10.3,0,[[7.3,2.5,1]])
  line('x',10.45,10.4,20,0,[[13.1,2.8,1],[17.3,2.6,1]])
  line('z',16.8,5.2,9.6,0,[[7.4,2,0]],'partition')
  line('x',-20.85,5.75,17.75,0,[[8.6,2.8,1],[14.3,3,1]])
  line('z',17.6,-20.7,-15.95,0,[[-18.3,2.5,1]])
  rail('x',10.45,10.4,20,1)
  rail('z',10.55,4.1,10.3,1,1.35)
  rail('z',19.85,4.1,10.3,1)
  rail('x',-20.85,5.75,17.75,1)
  rail('z',17.6,-20.7,-16,1,1.15)

  rail('x',21.85,-20,-17.5,2,1.25)
  rail('x',21.85,-10.5,-9,2,1.25)
  rail('x',24.85,-17.5,-10.5,2,1.25)
  rail('z',-17.35,22,24.7,2)
  rail('z',-10.65,22,24.7,2)
  rail('x',-15.85,-20,-8.5,2)
  rail('x',-21.85,-8.5,5.75,2,1.56)
  rail('z',-8.35,-21.7,-16,2)
  rail('z',5.6,-21.7,-16,2)
  rail('x',-15.85,5.75,13,2,1.56)
  rail('z',-19.85,-11,7,2)
  rail('z',-9.15,12,21.7,2)
  rail('z',19.85,-10,3,2,1.27)
  rail('x',3.85,-9,-2,2,1.75)
  // Tall end posts punctuate the low curb without closing off the deck.
  for(const [x,z] of [[-19.5,-11.5],[-7.7,-21.2],[13.5,-15.5],[19.5,-10.5],
    [19.5,3.5],[-1.5,3.5],[-19.5,7.5],[-9.5,11.5]]){
    walls.push({kind:'column',x:x0+x,y:base+2*rise+1.15,z:z0+z,w:1,h:2.3,d:1})
  }
  return {walls,floors,stairs,entry:{x:x0,z:z0+14}}
}

let hall:CampHall|undefined
export function exteriorCampHall():CampHall{
  return hall??=buildHall()
}
