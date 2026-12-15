import type {MonsoonLayout} from './monsoonLayout.js'

// Secondary settlements have independent level pads and map labels. Keeping these
// out of the major-site list preserves circle candidates and vehicle schedules.
export const additionalSites = [
  {name:'Orchard',x:-120,z:88,elevation:10,radius:30},
  {name:'East Wharf',x:212,z:301,elevation:7,radius:29},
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
