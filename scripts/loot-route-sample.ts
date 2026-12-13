// Run: node --import tsx scripts/loot-route-sample.ts [seed ...]
// Game-clock routing sample, not a server or frame-time benchmark.
// One idle human, 23 independent bots. Count first acquisitions even if the
// owner is eliminated later; heldAtEnd only counts surviving owners.
import {createGame,guns,step,type Player,type Point} from '@rift/game'

type RecordOfDrop={jump?:Point;land?:number;glide?:number;first?:number}
const hasKit=(p:Player)=>p.slots.slice(1,4).some(w=>w&&guns[w.id].mag&&guns[w.id].category!=='Utility')
function median(values:number[]){
  if(!values.length)return null
  values.sort((a,b)=>a-b)
  return Math.round(50*(values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)]))/100
}
function summarize(records:RecordOfDrop[]){
  const first=records.flatMap(r=>r.first===undefined?[]:[r.first])
  const delay=records.flatMap(r=>r.first===undefined||r.land===undefined?[]:[r.first-r.land])
  const glide=records.flatMap(r=>r.glide===undefined?[]:[r.glide])
  return {bots:records.length,landed:records.filter(r=>r.land!==undefined).length,
    collected:first.length,medianFirstSeconds:median(first),medianAfterLandingSeconds:median(delay),medianGlideDistance:median(glide)}
}

function sample(seed:number){
  let random=seed
  const saved=Math.random
  try{
    Math.random=()=>((random=Math.imul(1664525,random)+1013904223)>>>0)/4294967296
    const s=createGame({mode:'br',seed,difficulty:'normal',bots:true,teamSize:1},[{id:'human',name:'Pilot',team:0}])
    const bots=s.players.filter(p=>p.bot)
    const records:RecordOfDrop[]=bots.map(()=>({}))
    for(let tick=0;tick<3000&&s.time<85-1e-6&&s.phase!=='over';tick++){
      step(s,{},1/30)
      bots.forEach((p,i)=>{
        const r=records[i]
        if(!r.jump&&p.motion==='fall')r.jump={x:p.x,z:p.z}
        if(r.land===undefined&&p.motion==='ground'){
          r.land=s.time
          if(r.jump)r.glide=Math.hypot(p.x-r.jump.x,p.z-r.jump.z)
        }
        if(r.first===undefined&&hasKit(p))r.first=s.time
      })
    }
    const survivors=bots.filter(p=>p.alive)
    return {seed,records,elapsed:Math.round(s.time*100)/100,alive:survivors.length,heldAtEnd:survivors.filter(hasKit).length}
  }finally{Math.random=saved}
}
const ids=process.argv.slice(2).map(Number)
if(ids.some(id=>!Number.isSafeInteger(id)))throw new Error('Use integer seeds')
const runs=(ids.length?ids:[771,42,2026,12013,719]).map(sample)
for(const {records,...stats} of runs)console.log(JSON.stringify({...stats,...summarize(records)}))
console.log(JSON.stringify({seeds:runs.length,alive:runs.reduce((n,r)=>n+r.alive,0),...summarize(runs.flatMap(r=>r.records))}))
