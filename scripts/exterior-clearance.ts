/**
 * Check for walkers wedged between a sloping bank and a raised floor.
 * Run all building groups or select a few: node --import tsx scripts/exterior-clearance.ts Docks PaiNan
 * This samples approaches, not room connectivity, roof landings or match avatars.
 */
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../packages/game/src/explorer.js'
import {exteriorBootcampCoreParts,type CampHall} from '../packages/game/src/exteriorCampHall.js'
import {exteriorCampOutworks} from '../packages/game/src/exteriorCampOutworks.js'
import {exteriorPaiNan} from '../packages/game/src/exteriorPaiNan.js'
import {paiNanFrame,paiNanToWorld} from '../packages/game/src/exteriorPaiNanFrame.js'
import {exteriorParadiseParts,exteriorParadiseCourt} from '../packages/game/src/exteriorParadise.js'
import {exteriorRuinsParts} from '../packages/game/src/exteriorRuins.js'
import {exteriorDocksParts} from '../packages/game/src/exteriorDocks.js'
import {exteriorCave} from '../packages/game/src/exteriorCave.js'
import {exteriorSchoolParts} from '../packages/game/src/exteriorSchool.js'
import {exteriorGeorgopol} from '../packages/game/src/exteriorGeorgopol.js'
import {exteriorAirfield} from '../packages/game/src/exteriorAirfield.js'
import {exteriorGeorgopolNorth} from '../packages/game/src/exteriorGeorgopolNorth.js'
import {exteriorPochinki} from '../packages/game/src/exteriorPochinki.js'
import {exteriorPochinkiSouth} from '../packages/game/src/exteriorPochinkiSouth.js'
import {exteriorCampAlpha} from '../packages/game/src/exteriorCampAlpha.js'
import {exteriorCampBravo} from '../packages/game/src/exteriorCampBravo.js'
import {exteriorCampCharlie} from '../packages/game/src/exteriorCampCharlie.js'
import {exteriorRozhok} from '../packages/game/src/exteriorRozhok.js'
import {exteriorYasnaya} from '../packages/game/src/exteriorYasnaya.js'
import {exteriorMyltaPower} from '../packages/game/src/exteriorMyltaPower.js'
import {exteriorKhao} from '../packages/game/src/exteriorKhao.js'
import {exteriorNovorepnoye} from '../packages/game/src/exteriorNovorepnoye.js'
import {exteriorMongnai} from '../packages/game/src/exteriorMongnai.js'
import {exteriorPrimorsk} from '../packages/game/src/exteriorPrimorsk.js'
import {exteriorKampong} from '../packages/game/src/exteriorKampong.js'
import {exteriorHospital} from '../packages/game/src/exteriorHospital.js'
import {exteriorSahmee} from '../packages/game/src/exteriorSahmee.js'
import {exteriorMylta} from '../packages/game/src/exteriorMylta.js'
import {exteriorTatMok} from '../packages/game/src/exteriorTatMok.js'

type District={map:ExplorerState['map'];shells:()=>readonly CampHall[];frame?:{toWorld:(x:number,z:number)=>{x:number;z:number};yaw:number}}
const districts:Record<string,District>={
  Bootcamp:{map:'sanhok',shells:()=>[...exteriorBootcampCoreParts(),...exteriorCampOutworks()]},
  PaiNan:{map:'sanhok',shells:exteriorPaiNan,frame:{toWorld:paiNanToWorld,yaw:paiNanFrame.yaw}},
  Paradise:{map:'sanhok',shells:()=>[...exteriorParadiseParts(),exteriorParadiseCourt()]},
  Ruins:{map:'sanhok',shells:exteriorRuinsParts},
  Docks:{map:'sanhok',shells:exteriorDocksParts},
  Cave:{map:'sanhok',shells:()=>[exteriorCave()]},
  School:{map:'br',shells:exteriorSchoolParts},
  Georgopol:{map:'br',shells:()=>[exteriorGeorgopol()]},
  Airfield:{map:'br',shells:()=>[exteriorAirfield()]},
  GeorgopolNorth:{map:'br',shells:()=>exteriorGeorgopolNorth().houses},
  // The outer sweep also reaches the low courtyard walls between houses.
  Pochinki:{map:'br',shells:()=>[exteriorPochinki(),...exteriorPochinki().houses]},
  PochinkiSouth:{map:'br',shells:()=>[...exteriorPochinkiSouth().groups,...exteriorPochinkiSouth().houses]},
  CampAlpha:{map:'sanhok',shells:()=>[exteriorCampAlpha(),...exteriorCampAlpha().buildings]},
  CampBravo:{map:'sanhok',shells:()=>[exteriorCampBravo(),...exteriorCampBravo().buildings]},
  CampCharlie:{map:'sanhok',shells:()=>[exteriorCampCharlie(),...exteriorCampCharlie().buildings]},
  Rozhok:{map:'br',shells:()=>[exteriorRozhok(),...exteriorRozhok().buildings]},
  Yasnaya:{map:'br',shells:()=>[exteriorYasnaya(),...exteriorYasnaya().buildings]},
  MyltaPower:{map:'br',shells:()=>[exteriorMyltaPower(),...exteriorMyltaPower().buildings]},
  Khao:{map:'sanhok',shells:()=>[exteriorKhao(),...exteriorKhao().buildings]},
  Novorepnoye:{map:'br',shells:()=>[exteriorNovorepnoye(),...exteriorNovorepnoye().buildings]},
  Mongnai:{map:'sanhok',shells:()=>[exteriorMongnai(),...exteriorMongnai().buildings]},
  Primorsk:{map:'br',shells:()=>[exteriorPrimorsk(),...exteriorPrimorsk().buildings]},
  Kampong:{map:'sanhok',shells:()=>[exteriorKampong(),...exteriorKampong().buildings]},
  Hospital:{map:'br',shells:()=>[exteriorHospital(),...exteriorHospital().buildings,exteriorHospital().connector]},
  Sahmee:{map:'sanhok',shells:()=>[exteriorSahmee(),...exteriorSahmee().buildings]},
  Mylta:{map:'br',shells:()=>[exteriorMylta(),...exteriorMylta().buildings]},
  TatMok:{map:'sanhok',shells:()=>[exteriorTatMok(),...exteriorTatMok().buildings]},
}
const dt=1/15
function canLeave(s:ExplorerState,yaw:number){
  const attempt={...s,yaw}
  for(let i=0;i<5;i++){
    stepExplorer(attempt,{forward:1,fast:true},dt)
    if(Math.hypot(attempt.x-s.x,attempt.z-s.z)>.01)return true
  }
  return false
}

function check({map,shells,frame}:District){
  let approaches=0,contacts=0,traps=0
  const examples:object[]=[]
  function approach(x:number,z:number,yaw:number,distance:number){
    const s=createExplorer(map)
    const start=frame?.toWorld(x,z)??{x,z},worldYaw=yaw-(frame?.yaw??0)
    placeExplorer(s,start.x,start.z,0);s.yaw=worldYaw
    approaches++
    // At 15 Hz even the swimming sprint advances 30 cm per clear tick.
    for(let i=0;i<Math.ceil(distance/.30)+20;i++){
      const beforeX=s.x,beforeZ=s.z
      stepExplorer(s,{forward:1,fast:true},dt)
      if(Math.hypot(s.x-beforeX,s.z-beforeZ)>.001)continue
      contacts++
      // A wall stopping forward movement is expected. Count a trap only
      // if *none* of eight independent exits works from the same contact.
      for(let k=0;k<8;k++)if(canLeave(s,worldYaw+Math.PI+k*Math.PI/4))return
      traps++
      if(examples.length<3)examples.push({start:[start.x,start.z],yaw:worldYaw,at:[s.x,s.y,s.z]})
      return
    }
  }
  for(const hall of shells()){
    const boxes=[...hall.walls,...hall.floors,...hall.stairs]
    const west=Math.min(...boxes.map(b=>b.x-b.w/2))-2,east=Math.max(...boxes.map(b=>b.x+b.w/2))+2
    const north=Math.min(...boxes.map(b=>b.z-b.d/2))-2,south=Math.max(...boxes.map(b=>b.z+b.d/2))+2
    for(let x=west;x<east;x+=.5){
      approach(x,north,Math.PI,south-north);approach(x,south,0,south-north)
    }
    for(let z=north;z<south;z+=.5){
      approach(west,z,Math.PI/2,east-west);approach(east,z,-Math.PI/2,east-west)
    }
  }
  return {approaches,contacts,traps,examples}
}

const names=process.argv.length>2?process.argv.slice(2):Object.keys(districts)
for(const name of names){
  if(!Object.hasOwn(districts,name))throw new Error('Choose: '+Object.keys(districts).join(', '))
  const result=check(districts[name])
  console.log(JSON.stringify({name,...result}))
  if(!result.contacts||result.traps)process.exitCode=1
}
