import type {MonsoonLayout} from './monsoonLayout.js'

// Secondary settlements have independent level pads and map labels. Keeping these
// out of the major-site list preserves circle candidates and vehicle schedules.
export const additionalSites = [
  {name:'Orchard',x:-120,z:88,elevation:10,radius:30},
  {name:'East Wharf',x:212,z:301,elevation:8,radius:29},
  {name:'Airfield',x:-94,z:292,elevation:7,radius:35},
  {name:'Mill Quarter',x:-100,z:-50,elevation:12,radius:28},
  {name:'Academy',x:85,z:-61,elevation:11,radius:28},
  {name:'Freight Bay',x:-324,z:-169,elevation:12,radius:29},
  {name:'East End',x:158,z:-84,elevation:12,radius:28},
  {name:'Highpoint',x:83,z:-226,elevation:16,radius:27},
  {name:'Pine Hill',x:-115,z:-164,elevation:17,radius:26},
  {name:'Stonecut',x:-223,z:98,elevation:9,radius:27},
  {name:'Dynamo Works',x:212,z:65,elevation:13,radius:29},
  {name:'South Barracks',x:83,z:331,elevation:7,radius:27}
] as const

type District = Pick<MonsoonLayout,'box'|'building'|'loot'>
type Style = NonNullable<Parameters<District['building']>[5]>

// All dimensions are local metres. Keep the central cross free for the access
// roads, with doors facing the street. A house contributes three indoor anchors;
// each plan completes one 12-anchor supply cycle with its own outdoor pickups.
export function buildNewDistricts(layout:District) {
  for(const {name,x,z} of additionalSites) {
    const house=(u:number,v:number,w:number,d:number,style:Style,levels=1)=>
      layout.building(x+u,z+v,w,d,-Math.sign(v),style,levels)
    const box=(kind:string,u:number,v:number,w:number,d:number,h:number,base=0)=>
      layout.box(kind,x+u,z+v,w,d,h,base)
    const supplies=(...points:[number,number][])=>{
      for(const [u,v] of points)layout.loot(x+u,z+v)
    }
    switch(name){
      case 'Orchard':
        house(-13,-12,12,10,'lodge',2)
        house(13,-11,14,10,'depot')
        house(-11,12,10,9,'store')
        // Twin trellises leave a walkable fruit-packing aisle.
        for(const u of [8,16]){
          for(const v of [8,13,18])box('poi-post',u,v,.23,.23,2.5)
          box('poi-timber',u,13,.38,11,.28,2.5)
        }
        for(const v of [9,12,15,18])box('poi-rail',12,v,8.2,.15,.17,2.8)
        box('crate',14,17,1.65,1.45,1.15)
        supplies([12,9],[11,16],[-18,9])
        break
      case 'East Wharf':
        house(-13,12,15,10,'works')
        house(12,13,12,10,'station',2)
        house(12,-12,11,9,'store')
        // A quayside portal, visible across the east crossing and open below.
        for(const u of [-18,-8]){
          for(const v of [-16,-10])box('poi-concrete',u,v,.85,.85,8.5)
          box('poi-metal',u,-13,1.2,7.4,.8,8.5)
        }
        box('poi-gold',-13,-13,16,1.6,1,9.3)
        box('poi-metal',-16,-13,2.5,2.2,1.6,10.3)
        box('cargo',-13,-17,6,2.5,2.55)
        supplies([-13,-12],[-6,-18],[19,7])
        break
      case 'Airfield':
        // Keep the diagonal southern bypass unobstructed behind the hangars.
        for(const side of [-1,1]){
          house(side*15,-15,18,14,'depot')
          box('poi-metal',side*26,-15,.36,.36,6.2)
          box('poi-gold',side*26,-15,1.1,1.1,.45,6.2)
        }
        house(-16,21,12,10,'station',3)
        box('poi-metal',-16,21,.22,.22,4.2,10.82)
        box('poi-cloth',-14.7,21,2.6,.22,.6,14.4)
        supplies([-23,-6],[23,-6],[-24,16])
        break
      case 'Mill Quarter':
        house(-13,-12,15,10,'works')
        house(12,-11,12,10,'store',2)
        house(12,13,11,9,'lodge')
        for(const v of [9,16]){
          box('poi-timber',-13,v,11,2.4,1.15)
          box('poi-wood',-13,v,9,1.7,.72,1.15)
        }
        box('poi-brick',-19,13,1.6,1.6,10)
        box('poi-metal',-19,13,1.85,1.85,.54,10)
        supplies([-10,12],[-16,13],[-7,18])
        break
      case 'Academy':
        house(-12,-12,13,11,'station',3)
        house(12,-12,13,11,'station',2)
        house(-13,12,15,10,'depot')
        // Two backboards at opposite ends of a small enclosed court.
        for(const u of [7,19]){
          box('poi-metal',u,12,.19,.19,3.15)
          box('poi-plaster',u,12,.2,2.1,1.18,2.68)
        }
        box('fence',13,18,14,.28,1.4)
        supplies([10,10],[16,14],[-6,19])
        break
      case 'Freight Bay':
        house(-13,-12,15,10,'works')
        house(-12,12,14,10,'depot')
        house(12,12,12,10,'station',2)
        for(const u of [8,13,18]){
          box('cargo',u,-13,2.5,6,2.55)
          if(u!==13)box('cargo',u,-13,2.5,6,2.55,2.55)
        }
        box('crate',13,-18,1.65,1.45,1.25)
        supplies([10.5,-13],[15.5,-14],[13,-8])
        break
      case 'East End':
        // A denser residential quarter with front shops and a taller corner.
        house(-12,-11,12,10,'lodge',2)
        house(12,-12,13,11,'station',3)
        house(13,12,14,10,'barracks',2)
        house(-11,12,10,9,'store')
        for(const u of [-11,12])box('fence',u,19,10,.28,1.25)
        break
      case 'Highpoint':
        house(-12,-11,12,10,'station',2)
        house(12,-11,13,10,'depot')
        house(-11,12,10,9,'lodge')
        for(const u of [0,2.15])for(const v of [0,2.15])
          box(u||v?'poi-mast-leg':'poi-mast-anchor',11+u,11+v,.22,.22,18)
        box('poi-metal',12.075,12.075,3.3,3.3,.22,18)
        box('poi-metal',12.075,12.075,.2,.2,3.5,18.22)
        box('poi-metal',12.075,12.075,3.2,.2,.2,20)
        supplies([8,8],[12,16],[17,10])
        break
      case 'Pine Hill':
        house(-11,12,10,9,'lodge')
        house(11,12,11,9,'store')
        house(12,-11,12,10,'lodge',2)
        // A raised canopy with a clear footpath through the bell shelter.
        for(const u of [-15,-9])for(const v of [-15,-9])box('poi-post',u,v,.35,.35,4)
        box('poi-tile',-12,-12,7.6,7.6,.46,4)
        box('poi-tile',-12,-12,5.4,5.4,.56,4.46)
        box('poi-tile',-12,-12,3.2,3.2,.65,5.02)
        box('poi-gold',-12,-12,1.3,1.3,1.15,2.85)
        supplies([-12,-12],[-17,-9],[-7,-16])
        break
      case 'Stonecut':
        house(-12,-11,14,10,'works')
        house(12,-11,11,9,'store')
        for(const side of [-1,1]){
          box('poi-rock',side*13,16,10,4,1.7)
          box('poi-limestone',side*14,16,7,3.8,1.4,1.7)
          box('poi-limestone',side*16,9,4,5,1.2)
          box('poi-rock',side*9,9,3,3,.76)
          supplies([side*12,9],[side*16,12.5],[side*6,15])
        }
        break
      case 'Dynamo Works':
        for(const side of [-1,1])house(side*13,12,15,11,'works')
        house(-12,-12,12,10,'station',2)
        for(const u of [9,16])box('poi-tank',u,-10,4.5,4.5,6)
        for(const u of [11,16]){
          box('poi-brick',u,-17,1.7,1.7,13)
          box('poi-salt',u,-17,1.8,1.8,1.15,13)
          box('poi-brick',u,-17,1.7,1.7,1.5,14.15)
        }
        supplies([12.5,-10],[8,-16],[18,-14])
        break
      case 'South Barracks':
        for(const side of [-1,1]){
          house(side*12,-11,13,10,'barracks',2)
          house(side*12,11,13,10,'barracks')
          box('fence',side*11,18,12,.28,1.3)
          box('poi-metal',side*6,16,.2,.2,6)
          box('poi-cloth',side*7.15,16,2.3,.14,1,5)
        }
        break
    }
  }
}
