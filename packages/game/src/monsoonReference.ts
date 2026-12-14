import type {Point} from './types.js'

// PC reference 4 km grid, NW origin, north up (+z is south).
// These are approximate reference centers, not an imported terrain or asset.
export const monsoonReference:Readonly<Record<string,readonly [number,number]>>={
  Bootcamp:[1947,1901],'Paradise Resort':[2510,1382],'Pai Nan':[1880,2723],Quarry:[2710,2538],
  Ruins:[1220,2586],'Camp Alpha':[810,1664],'Ha Tinh':[1297,1146],Khao:[2346,743],
  Mongnai:[3203,776],'Camp Bravo':[3444,1561],Kampong:[3451,2815],'Camp Charlie':[2346,3447],
  Docks:[3273,3493],Cave:[2676,3087],Sahmee:[1481,3572],
  // Smaller points are references only until their geometry is implemented.
  'Tat Mok':[2255,974],Lakawi:[3524,2227],Tambang:[778,2897],'Na Kham':[1089,3292],'Ban Tai':[2430,3721]
}
export function projectMonsoonReference(x:number,z:number):Point{
  return {x:(x-2000)*(900/4000),z:(z-2000)*(900/4000)}
}
export const monsoonSiteNames:Readonly<Record<string,string>>={
  'Bell Court':'Ruins',Ironwood:'Ha Tinh','Salt Pier':'Camp Alpha','Star Falls':'Khao',
  'Arrow Point':'Mongnai','Tide Gate':'Camp Bravo','Pearl Docks':'Kampong','Reed Bay':'Camp Charlie',
  'Rain Mill':'Sahmee','Shell Market':'Bhan'
}
