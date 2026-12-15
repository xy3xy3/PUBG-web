import {exteriorAirfield,exteriorAirfieldArea} from './exteriorAirfield.js'
import {exteriorCampAlpha,exteriorCampAlphaArea} from './exteriorCampAlpha.js'
import {exteriorCampBravo,exteriorCampBravoArea} from './exteriorCampBravo.js'
import {exteriorCampCharlie,exteriorCampCharlieArea} from './exteriorCampCharlie.js'
import {exteriorBootcampArea,exteriorBootcampCoreParts,type CampHall} from './exteriorCampHall.js'
import {exteriorCampOutworks,exteriorCampOutworkRoofHeight} from './exteriorCampOutworks.js'
import {exteriorCave,exteriorCaveArea} from './exteriorCave.js'
import {exteriorDocksParts,exteriorDocksArea} from './exteriorDocks.js'
import {exteriorHeight} from './exteriorElevation.js'
import {exteriorGeorgopol,exteriorGeorgopolArea} from './exteriorGeorgopol.js'
import {exteriorGeorgopolNorth,exteriorGeorgopolNorthArea,exteriorGeorgopolNorthRoofHeight} from './exteriorGeorgopolNorth.js'
import {exteriorHospital,exteriorHospitalArea} from './exteriorHospital.js'
import {exteriorKampong,exteriorKampongArea,exteriorKampongRoofHeight} from './exteriorKampong.js'
import {exteriorKhao,exteriorKhaoArea,exteriorKhaoRoofHeight} from './exteriorKhao.js'
import {exteriorLakawi,exteriorLakawiArea,exteriorLakawiRoofHeight} from './exteriorLakawi.js'
import {exteriorMylta,exteriorMyltaArea,exteriorMyltaRoofHeight} from './exteriorMylta.js'
import {exteriorMyltaPower,exteriorMyltaPowerArea,exteriorMyltaPowerRoofHeight} from './exteriorMyltaPower.js'
import {exteriorMongnai,exteriorMongnaiArea,exteriorMongnaiRoofHeight} from './exteriorMongnai.js'
import {exteriorNovorepnoye,exteriorNovorepnoyeArea,exteriorNovorepnoyeRoofHeight} from './exteriorNovorepnoye.js'
import {exteriorPaiNan,exteriorPaiNanArea,exteriorPaiNanLocalArea,exteriorPaiNanRoofHeight} from './exteriorPaiNan.js'
import {paiNanToLocal,paiNanToWorld} from './exteriorPaiNanFrame.js'
import {exteriorPrison,exteriorPrisonArea} from './exteriorPrison.js'
import {exteriorPrimorsk,exteriorPrimorskArea,exteriorPrimorskRoofHeight} from './exteriorPrimorsk.js'
import {exteriorParadiseParts,exteriorParadiseCourt,exteriorParadiseArea,exteriorParadiseRoofHeight} from './exteriorParadise.js'
import {exteriorPochinki,exteriorPochinkiArea,exteriorPochinkiRoofHeight} from './exteriorPochinki.js'
import {exteriorPochinkiSouth,exteriorPochinkiSouthArea,exteriorPochinkiSouthRoofHeight} from './exteriorPochinkiSouth.js'
import {exteriorRozhok,exteriorRozhokArea,exteriorRozhokRoofHeight} from './exteriorRozhok.js'
import {exteriorRozhokTerraceAreas,exteriorRozhokTerraceParts,exteriorRozhokTerraceRoofHeight} from './exteriorRozhokTerraces.js'
import {exteriorRuinsParts,exteriorRuinsArea,exteriorRuinsReliefTop} from './exteriorRuins.js'
import {exteriorSahmee,exteriorSahmeeArea,exteriorSahmeeRoofHeight} from './exteriorSahmee.js'
import {exteriorShelter,exteriorShelterArea,exteriorShelterRoofHeight} from './exteriorShelter.js'
import {exteriorSchoolParts,exteriorSchoolArea} from './exteriorSchool.js'
import {exteriorTambang,exteriorTambangArea,exteriorTambangRoofHeight} from './exteriorTambang.js'
import {exteriorTatMok,exteriorTatMokArea,exteriorTatMokRoofHeight} from './exteriorTatMok.js'
import {exteriorYasnaya,exteriorYasnayaArea,exteriorYasnayaRoofHeight} from './exteriorYasnaya.js'
import type {ExplorerState} from './explorer.js'

type Hall=CampHall
type Stair=Hall['stairs'][number]
type Footprint={x:number;z:number;w:number;d:number}
const radius=.30,body=1.82,epsilon=1e-6
const inside=(p:Footprint,x:number,z:number,r=0)=>
  Math.abs(p.x-x)<=p.w*.5+r&&Math.abs(p.z-z)<=p.d*.5+r

type Turn=Readonly<{c:number;s:number}>
const lakawiTurns=new WeakMap<Footprint,Turn>()
function lakawiTurn(box:Footprint){
  const yaw=(box as Footprint&{yaw?:number}).yaw
  if(!yaw)return
  let turn=lakawiTurns.get(box)
  if(!turn){turn={c:Math.cos(yaw),s:Math.sin(yaw)};lakawiTurns.set(box,turn)}
  return turn
}
// Lakawi pan walkways can have local-width planks even when their world
// axes are not square to the grid. Others retain the original fast AABB.
function insidePlank(p:Footprint,x:number,z:number,r:number,t?:Turn){
  if(!t)return inside(p,x,z,r)
  const a=x-p.x,b=z-p.z
  return Math.abs(a*t.c-b*t.s)<=p.w*.5+r&&Math.abs(a*t.s+b*t.c)<=p.d*.5+r
}

// Resolve local boxes only near an actual structure. Outside the districts
// ordinary walking and flying do not allocate or examine any building data.
type Site={hall:Hall;bounds:Footprint}
let campSites:readonly Site[]|undefined,paiSites:readonly Site[]|undefined,paradiseSites:readonly Site[]|undefined
const campHalls=new WeakSet<Hall>(),paradiseHalls=new WeakSet<Hall>()
let docksSites:readonly Site[]|undefined
const docksHalls=new WeakSet<Hall>()
let cave:ReturnType<typeof exteriorCave>|undefined
let alpha:ReturnType<typeof exteriorCampAlpha>|undefined
let bravo:ReturnType<typeof exteriorCampBravo>|undefined
let charlie:ReturnType<typeof exteriorCampCharlie>|undefined
let schoolSites:readonly Site[]|undefined,ruinsSites:readonly Site[]|undefined
const schoolHalls=new WeakSet<Hall>(),ruinsHalls=new WeakSet<Hall>()
let harbor:ReturnType<typeof exteriorGeorgopol>|undefined
let northbank:ReturnType<typeof exteriorGeorgopolNorth>|undefined
let airfield:ReturnType<typeof exteriorAirfield>|undefined
let pochinki:ReturnType<typeof exteriorPochinki>|undefined
let pochinkiSouthSites:readonly Site[]|undefined
const pochinkiSouthHalls=new WeakSet<Hall>()
let rozhok:ReturnType<typeof exteriorRozhok>|undefined
let townTerraces:readonly Site[]|undefined
const townTerraceHalls=new WeakSet<Hall>()
let yasnaya:ReturnType<typeof exteriorYasnaya>|undefined
let mylta:ReturnType<typeof exteriorMyltaPower>|undefined
let myltaTown:ReturnType<typeof exteriorMylta>|undefined
let novo:ReturnType<typeof exteriorNovorepnoye>|undefined
let primorsk:ReturnType<typeof exteriorPrimorsk>|undefined
let shelter:ReturnType<typeof exteriorShelter>|undefined
let prison:ReturnType<typeof exteriorPrison>|undefined
let hospital:ReturnType<typeof exteriorHospital>|undefined
let mongnai:ReturnType<typeof exteriorMongnai>|undefined
let sahmee:ReturnType<typeof exteriorSahmee>|undefined
let tambang:ReturnType<typeof exteriorTambang>|undefined
let lakawi:ReturnType<typeof exteriorLakawi>|undefined
let tatMok:ReturnType<typeof exteriorTatMok>|undefined
let kampong:ReturnType<typeof exteriorKampong>|undefined
let khao:ReturnType<typeof exteriorKhao>|undefined
function boundedSite(hall:Hall,group:WeakSet<Hall>):Site{
  // Include projecting stairs and porch collision, not only the art footprint.
  let l=Infinity,r=-Infinity,n=Infinity,s=-Infinity
  for(const b of [...hall.floors,...hall.walls,...hall.stairs]){
    l=Math.min(l,b.x-b.w*.5);r=Math.max(r,b.x+b.w*.5)
    n=Math.min(n,b.z-b.d*.5);s=Math.max(s,b.z+b.d*.5)
  }
  group.add(hall)
  return {hall,bounds:{x:(l+r)*.5,z:(n+s)*.5,w:r-l,d:s-n}}
}
function camp(x:number,z:number){
  if(!inside(exteriorBootcampArea,x,z,.55))return
  return campSites??=[...exteriorBootcampCoreParts(),...exteriorCampOutworks()].map(h=>boundedSite(h,campHalls))
}
function nearby(map:ExplorerState['map'],x:number,z:number){
  if(map==='br'){
    if(inside(exteriorShelterArea,x,z,.55)){
      shelter??=exteriorShelter()
      return inside(shelter.bounds,x,z,.55)?shelter:undefined
    }
    if(inside(exteriorPrisonArea,x,z,.55)){
      prison??=exteriorPrison()
      return inside(prison.bounds,x,z,.55)?prison:undefined
    }
    if(inside(exteriorMyltaArea,x,z,.55)){
      myltaTown??=exteriorMylta()
      return inside(myltaTown.bounds,x,z,.55)?myltaTown:undefined
    }
    if(inside(exteriorHospitalArea,x,z,.55)){
      hospital??=exteriorHospital()
      return inside(hospital.bounds,x,z,.55)?hospital:undefined
    }
    if(inside(exteriorPrimorskArea,x,z,.55)){
      primorsk??=exteriorPrimorsk()
      return inside(primorsk.bounds,x,z,.55)?primorsk:undefined
    }
    if(inside(exteriorNovorepnoyeArea,x,z,.55)){
      novo??=exteriorNovorepnoye()
      return inside(novo.bounds,x,z,.55)?novo:undefined
    }
    if(inside(exteriorMyltaPowerArea,x,z,.55)){
      mylta??=exteriorMyltaPower()
      return inside(mylta.bounds,x,z,.55)?mylta:undefined
    }
    if(inside(exteriorYasnayaArea,x,z,.55)){
      yasnaya??=exteriorYasnaya()
      return inside(yasnaya.bounds,x,z,.55)?yasnaya:undefined
    }
    if(exteriorRozhokTerraceAreas.some(b=>inside(b,x,z,.55))){
      townTerraces??=exteriorRozhokTerraceParts().map(b=>boundedSite(b,townTerraceHalls))
      return hallAt(townTerraces,x,z,townTerraceHalls)
    }
    if(inside(exteriorRozhokArea,x,z,.55)){
      rozhok??=exteriorRozhok()
      return inside(rozhok.bounds,x,z,.55)?rozhok:undefined
    }
    if(inside(exteriorPochinkiArea,x,z,.55)){
      pochinki??=exteriorPochinki()
      return inside(pochinki.bounds,x,z,.55)?pochinki:undefined
    }
    if(inside(exteriorPochinkiSouthArea,x,z,.55)){
      pochinkiSouthSites??=exteriorPochinkiSouth().groups.map(h=>boundedSite(h,pochinkiSouthHalls))
      return hallAt(pochinkiSouthSites,x,z,pochinkiSouthHalls)
    }
    if(inside(exteriorGeorgopolNorthArea,x,z,.55)){
      northbank??=exteriorGeorgopolNorth()
      return inside(northbank.bounds,x,z,.55)?northbank:undefined
    }
    if(inside(exteriorAirfieldArea,x,z,.55)){
      airfield??=exteriorAirfield()
      return inside(airfield.bounds,x,z,.55)?airfield:undefined
    }
    if(inside(exteriorGeorgopolArea,x,z,.55)){
      harbor??=exteriorGeorgopol()
      return inside(harbor.bounds,x,z,.55)?harbor:undefined
    }
    if(!inside(exteriorSchoolArea,x,z,.55))return
    schoolSites??=exteriorSchoolParts().map(h=>boundedSite(h,schoolHalls))
    return hallAt(schoolSites,x,z,schoolHalls)
  }
  if(map!=='sanhok')return
  if(inside(exteriorTambangArea,x,z,.55)){
    tambang??=exteriorTambang()
    return inside(tambang.bounds,x,z,.55)?tambang:undefined
  }
  if(inside(exteriorLakawiArea,x,z,.55)){
    lakawi??=exteriorLakawi()
    return inside(lakawi.bounds,x,z,.55)?lakawi:undefined
  }
  if(inside(exteriorTatMokArea,x,z,.55)){
    tatMok??=exteriorTatMok()
    return inside(tatMok.bounds,x,z,.55)?tatMok:undefined
  }
  if(inside(exteriorSahmeeArea,x,z,.55)){
    sahmee??=exteriorSahmee()
    return inside(sahmee.bounds,x,z,.55)?sahmee:undefined
  }
  if(inside(exteriorKampongArea,x,z,.55)){
    kampong??=exteriorKampong()
    return inside(kampong.bounds,x,z,.55)?kampong:undefined
  }
  if(inside(exteriorMongnaiArea,x,z,.55)){
    mongnai??=exteriorMongnai()
    return inside(mongnai.bounds,x,z,.55)?mongnai:undefined
  }
  if(inside(exteriorKhaoArea,x,z,.55)){
    khao??=exteriorKhao()
    return inside(khao.bounds,x,z,.55)?khao:undefined
  }
  if(inside(exteriorCampCharlieArea,x,z,.55)){
    charlie??=exteriorCampCharlie()
    return inside(charlie.bounds,x,z,.55)?charlie:undefined
  }
  if(inside(exteriorCampBravoArea,x,z,.55)){
    bravo??=exteriorCampBravo()
    return inside(bravo.bounds,x,z,.55)?bravo:undefined
  }
  if(inside(exteriorCampAlphaArea,x,z,.55)){
    alpha??=exteriorCampAlpha()
    return inside(alpha.bounds,x,z,.55)?alpha:undefined
  }
  // Keep the separate pavilion shells and court fixtures out of unrelated
  // movement. An overlap still resolves both roofs, steps and walls together.
  if(inside(exteriorParadiseArea,x,z,.55)){
    paradiseSites??=[...exteriorParadiseParts(),exteriorParadiseCourt()].map(h=>boundedSite(h,paradiseHalls))
    return hallAt(paradiseSites,x,z,paradiseHalls)
  }
  if(inside(exteriorRuinsArea,x,z,.55)){
    ruinsSites??=exteriorRuinsParts().map(h=>boundedSite(h,ruinsHalls))
    return hallAt(ruinsSites,x,z,ruinsHalls)
  }
  if(inside(exteriorDocksArea,x,z,.55)){
    docksSites??=exteriorDocksParts().map(h=>boundedSite(h,docksHalls))
    return hallAt(docksSites,x,z,docksHalls)
  }
  if(inside(exteriorCaveArea,x,z,.55)){
    cave??=exteriorCave()
    return inside(cave.bounds,x,z,.55)?cave:undefined
  }
  return hallAt(camp(x,z),x,z,campHalls)
}
function paiNanAt(x:number,z:number){
  if(!inside(exteriorPaiNanLocalArea,x,z,.55))return
  return hallAt(paiSites??=exteriorPaiNan().map(hall=>({hall,bounds:hall.bounds})),x,z)
}
function hallAt(sites:readonly Site[]|undefined,x:number,z:number,group?:WeakSet<Hall>){
  if(!sites)return
  // Both shells can matter at a tight alley or between adjacent porches.
  let first:Hall|undefined,multiple:Hall[]|undefined
  for(const group of sites)if(inside(group.bounds,x,z,.55)){
    if(first)(multiple??=[first]).push(group.hall)
    else first=group.hall
  }
  if(!multiple)return first
  const merged={entry:multiple[0].entry,walls:multiple.flatMap(g=>g.walls),floors:multiple.flatMap(g=>g.floors),
    stairs:multiple.flatMap(g=>g.stairs)}
  group?.add(merged)
  return merged
}

// Resolve the continuous walking plane between the first and last treads.
// The upper flight starts at its own level and cannot block the storey below.
function ramp(b:Stair,x:number,z:number,turn?:Turn){
  const dx=x-b.x,dz=z-b.z
  const along=b.up==='x'||b.up==='-x'?(turn?dx*turn.c-dz*turn.s:dx)/b.w:(turn?dx*turn.s+dz*turn.c:dz)/b.d
  const t=b.up[0]==='-'?.5-along:.5+along
  return b.low+Math.max(0,Math.min(1,t))*(b.high-b.low)
}

// A pitched cap changes only the outside support. Keep the flat underside
// of the ceiling for anyone in the room below it.
function boxTop(hall:Hall,b:Hall['floors'][number],x:number,z:number,pai=false){
  const flat=b.y+b.h*.5
  if(b.kind!=='roof')return flat
  if(pai)return exteriorPaiNanRoofHeight(b,x,z)??flat
  if(campHalls.has(hall))return exteriorCampOutworkRoofHeight(b,x,z)??flat
  if(paradiseHalls.has(hall))return exteriorParadiseRoofHeight(b,x,z)
  if(ruinsHalls.has(hall))return exteriorRuinsReliefTop(b,x,z)??flat
  if(hall===northbank)return exteriorGeorgopolNorthRoofHeight(b,x,z)??flat
  if(hall===pochinki)return exteriorPochinkiRoofHeight(b,x,z)??flat
  if(pochinkiSouthHalls.has(hall))return exteriorPochinkiSouthRoofHeight(b,x,z)??flat
  if(hall===rozhok)return exteriorRozhokRoofHeight(b,x,z)??flat
  if(townTerraceHalls.has(hall))return exteriorRozhokTerraceRoofHeight(b,x,z)??flat
  if(hall===yasnaya)return exteriorYasnayaRoofHeight(b,x,z)??flat
  if(hall===shelter)return exteriorShelterRoofHeight(b,x,z)??flat
  if(hall===mylta)return exteriorMyltaPowerRoofHeight(b,x,z)??flat
  if(hall===myltaTown)return exteriorMyltaRoofHeight(b,x,z)??flat
  if(hall===novo)return exteriorNovorepnoyeRoofHeight(b,x,z)??flat
  if(hall===primorsk)return exteriorPrimorskRoofHeight(b,x,z)??flat
  if(hall===mongnai)return exteriorMongnaiRoofHeight(b,x,z)??flat
  if(hall===sahmee)return exteriorSahmeeRoofHeight(b,x,z)??flat
  if(hall===tambang)return exteriorTambangRoofHeight(b,x,z)??flat
  if(hall===lakawi)return exteriorLakawiRoofHeight(b,x,z)??flat
  if(hall===tatMok)return exteriorTatMokRoofHeight(b,x,z)??flat
  if(hall===kampong)return exteriorKampongRoofHeight(b,x,z)??flat
  if(hall===khao)return exteriorKhaoRoofHeight(b,x,z)??flat
  return flat
}

function room(hall:Hall,x:number,z:number,feet:number,step:number,pai=false){
  let top=-Infinity,rim=-Infinity,ceiling=Infinity
  const turned=hall===lakawi
  for(const boxes of [hall.floors,hall.walls])for(const b of boxes){
    const t=turned?lakawiTurn(b):undefined
    if(!insidePlank(b,x,z,radius,t))continue
    const hi=boxTop(hall,b,x,z,pai),lo=b.y-b.h*.5
    if(hi<=feet+step+epsilon){
      if(boxes===hall.walls||insidePlank(b,x,z,0,t))top=Math.max(top,hi)
      else rim=Math.max(rim,hi)
    }else ceiling=Math.min(ceiling,lo)
  }
  for(const b of hall.stairs){
    const t=turned?lakawiTurn(b):undefined
    if(!insidePlank(b,x,z,radius,t))continue
    const hi=ramp(b,x,z,t)
    if(hi<=feet+step+epsilon){
      if(insidePlank(b,x,z,0,t))top=Math.max(top,hi)
      else rim=Math.max(rim,hi)
    }else ceiling=Math.min(ceiling,b.low)
  }
  // Keep a toe on a ledge until the footprint clears it. At stair joints
  // follow the central ramp instead of the lip of the adjacent landing.
  if(rim>top+step)top=rim
  // Standing on a raised floor must leave headroom too, not just enough
  // space for the eye at the previous elevation.
  if(ceiling<Math.max(feet,top)+body-epsilon)return
  // Terrain can rise under a bridge, entrance canopy or stilt floor.
  // Read the destination's grade, on the right island, before a step
  // wedges the walker overhead.
  if(ceiling<Infinity){
    if(pai){
      const p=paiNanToWorld(x,z)
      if(ceiling<exteriorHeight('sanhok',p.x,p.z)+body-epsilon)return
    }else{
      const map=schoolHalls.has(hall)||townTerraceHalls.has(hall)||hall===harbor||hall===airfield||hall===northbank||hall===pochinki||pochinkiSouthHalls.has(hall)||hall===rozhok||hall===yasnaya||hall===mylta||hall===myltaTown||hall===novo||hall===primorsk||hall===hospital||hall===shelter?'br':
        hall===alpha||hall===bravo||hall===charlie||hall===cave||docksHalls.has(hall)||hall===khao||hall===mongnai||hall===kampong||hall===sahmee||hall===tatMok||hall===lakawi||hall===tambang||campHalls.has(hall)||paradiseHalls.has(hall)||ruinsHalls.has(hall)?'sanhok':undefined
      if(map&&ceiling<exteriorHeight(map,x,z)+body-epsilon)return
    }
  }
  return {top,ceiling}
}

// A survey flight can finish inside a slab or a partition. Move to the
// lowest clear support above the overlap, never through the building to
// the ground. A camera already clear of solids continues falling normally.
export function settleBuilding(s:ExplorerState,eye:number,step:number){
  if(s.map==='sanhok'&&inside(exteriorPaiNanArea,s.x,s.z,.8)){
    const p=paiNanToLocal(s.x,s.z),local=paiNanAt(p.x,p.z)
    if(local)return settleAt(s,local,p.x,p.z,eye,step,true)
  }
  const hall=nearby(s.map,s.x,s.z)
  if(!hall)return
  settleAt(s,hall,s.x,s.z,eye,step,false)
}
function settleAt(s:ExplorerState,hall:Hall,x:number,z:number,eye:number,step:number,pai:boolean){
  const feet=s.y-eye
  const space=room(hall,x,z,feet,step,pai)
  if(space){
    s.y=Math.max(s.y,space.top+eye)
    return
  }
  const heights:number[]=[]
  const turned=hall===lakawi
  for(const b of [...hall.floors,...hall.walls])
    if(insidePlank(b,x,z,radius,turned?lakawiTurn(b):undefined))heights.push(boxTop(hall,b,x,z,pai))
  for(const b of hall.stairs){
    const t=turned?lakawiTurn(b):undefined
    if(insidePlank(b,x,z,radius,t))heights.push(ramp(b,x,z,t))
  }
  for(const y of heights.sort((a,b)=>a-b)){
    if(y<feet)continue
    const support=room(hall,x,z,y,step,pai)
    if(support){s.y=Math.max(y,support.top)+eye;return}
  }
}

/** The district has one orthogonal frame: check collisions and slide
 * along its walls there, then return only world coordinates to Explorer. */
function walkPaiNan(s:ExplorerState,x:number,z:number,eye:number,step:number){
  const p=paiNanToLocal(x,z),hall=paiNanAt(p.x,p.z)
  if(!hall)return
  const feet=s.y-eye
  const contact=(space:ReturnType<typeof room>,worldX:number,worldZ:number)=>({
    x:worldX,z:worldZ,floor:(space?.top??-Infinity)+eye,ceiling:(space?.ceiling??Infinity)-body+eye,
  })
  const goal=room(hall,p.x,p.z,feet,step,true)
  if(goal)return contact(goal,x,z)
  const start=paiNanToLocal(s.x,s.z)
  const attempt=(u:number,v:number)=>{
    const nearby=paiNanAt(u,v)
    return nearby?room(nearby,u,v,feet,step,true):{top:-Infinity,ceiling:Infinity}
  }
  const alongU=attempt(p.x,start.z)
  if(alongU){
    const q=paiNanToWorld(p.x,start.z)
    return contact(alongU,q.x,q.z)
  }
  const alongV=attempt(start.x,p.z)
  if(alongV){
    const q=paiNanToWorld(start.x,p.z)
    return contact(alongV,q.x,q.z)
  }
  return contact(attempt(start.x,start.z),s.x,s.z)
}

// Retest axes separately so a diagonal input slides along the wall.
export function walkBuilding(s:ExplorerState,x:number,z:number,eye:number,step:number){
  if(s.map==='sanhok'&&inside(exteriorPaiNanArea,x,z,.8)){
    const local=walkPaiNan(s,x,z,eye,step)
    if(local)return local
  }
  const hall=nearby(s.map,x,z)
  if(!hall)return
  const feet=s.y-eye
  let space=room(hall,x,z,feet,step)
  if(!space){
    const alongX=room(hall,x,s.z,feet,step)
    if(alongX){z=s.z;space=alongX}
    else{
      x=s.x
      space=room(hall,x,z,feet,step)
      if(!space){z=s.z;space=room(hall,x,z,feet,step)}
    }
  }
  return {x,z,floor:(space?.top??-Infinity)+eye,ceiling:(space?.ceiling??Infinity)-body+eye}
}
