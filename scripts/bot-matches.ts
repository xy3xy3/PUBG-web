// Offline only: node --import tsx scripts/bot-matches.ts [matches] [seed] [easy|normal|hard|all] [--timing]
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {BLUE_ZONE_CLOSE_TIME,createGame,NETWORK_HZ,step,type Config} from '../packages/game/src/index.js'
import {botSkill} from '../packages/game/src/botSkill.js'

type Difficulty=Config['difficulty']
const difficulties=['easy','normal','hard'] as const
const bands=['lower','middle','upper'] as const
type Band=typeof bands[number]
type Bot={id:string;band:Band;won:boolean;landed?:number;pickup?:number;eliminatedBy?:string}

export function parseArgs(args:string[]){
  const timing=args.at(-1)==='--timing'
  const values=timing?args.slice(0,-1):args
  const [count='1',start='42',difficulty='normal']=values
  const matches=Number(count),seed=Number(start)
  if(values.length>3||!/^\d+$/.test(count)||matches<1||matches>30||
    !/^\d+$/.test(start)||seed+matches-1>0xffffffff||
    !['all',...difficulties].includes(difficulty)){
    throw Error('Usage: bot-matches.ts [matches 1–30] [first uint32 seed] [easy|normal|hard|all] [--timing]')
  }
  return {matches,seed,timing,levels:difficulty==='all'?difficulties:[difficulty as Difficulty]}
}

const round=(n:number)=>Number(n.toFixed(3))
function median(values:number[]){
  if(!values.length)return null
  values.sort((a,b)=>a-b)
  const i=Math.floor(values.length/2)
  return round((values[i]+values[values.length-1-i])/2)
}

export function summarize(bots:Bot[]){
  const pickups=bots.flatMap(b=>b.pickup===undefined?[]:[b.pickup])
  const delays=bots.flatMap(b=>b.pickup===undefined||b.landed===undefined?[]:[b.pickup-b.landed])
  return {
    seats:bots.length,wins:bots.filter(b=>b.won).length,
    landed:bots.filter(b=>b.landed!==undefined).length,collected:pickups.length,
    medianFirstPickupSeconds:median(pickups),afterLandingSamples:delays.length,medianPickupDelaySeconds:median(delays),
    eliminated:bots.filter(b=>b.eliminatedBy!==undefined).length,
    zoneEliminations:bots.filter(b=>b.eliminatedBy==='zone').length
  }
}

// A synchronous, isolated simulation. Preserve the authoritative seat order and
// classify the already assigned skill profiles *without* changing the actors.
export function play(seed:number,difficulty:Difficulty,timing=false){
  const saved=Math.random
  let rng=seed
  try{
    Math.random=()=>((rng=Math.imul(1664525,rng)+1013904223)>>>0)/4294967296
    const s=createGame({mode:'br',teamSize:1,bots:true,seed,difficulty},[])
    const ranked=s.players.map(p=>({id:p.id,reaction:botSkill(difficulty,seed,p.id).reaction}))
      .sort((a,b)=>b.reaction-a.reaction)
    const bots=new Map<string,Bot>(ranked.map(({id},i)=>[id,{
      id,band:bands[Math.floor(3*i/ranked.length)],won:false
    }]))
    const limit=Math.ceil((BLUE_ZONE_CLOSE_TIME+30-s.time)*NETWORK_HZ)
    const digest=createHash('sha256')
    const times:number[]=[]
    let last=0,ticks=0
    while(s.phase!=='over'&&ticks<limit){
      const start=timing?performance.now():0
      step(s,{},1/NETWORK_HZ)
      if(timing)times.push(performance.now()-start)
      ticks++
      for(const p of s.players)if(p.motion==='ground')bots.get(p.id)!.landed??=s.time
      // The effect buffer rolls over. Reject a gap rather than silently
      // under-reporting a burst of pickups or zone eliminations.
      const fresh=(s.events.at(-1)?.id??last)-last
      if(fresh>s.events.length)throw Error('Event buffer overflow at tick '+ticks)
      for(let i=s.events.length-fresh;i<s.events.length;i++){
        const e=s.events[i]
        if(e.id!==++last)throw Error('Missing event at tick '+ticks)
        if(e.kind==='pickup')bots.get(e.owner)!.pickup??=e.time
        if(e.kind==='kill'&&e.target)bots.get(e.target)!.eliminatedBy=e.item??'unknown'
      }
      // Omit matchId, a fresh UUID. Include intermediate states, not only the winner.
      if(ticks%(30*NETWORK_HZ)===0)digest.update(JSON.stringify([s.players,s.loot,s.zone,s.events]))
    }
    const winner=s.players.find(p=>p.team===s.winner)
    if(winner)bots.get(winner.id)!.won=true
    const records=[...bots.values()]
    const totals=summarize(records)
    if(totals.eliminated!==s.players.filter(p=>!p.alive).length)throw Error('Elimination count drift')
    digest.update(JSON.stringify([s.phase,s.winner,s.players,s.loot,s.zone,s.events,records]))
    times.sort((a,b)=>a-b)
    const ms=(quantile:number)=>round(times[Math.ceil(times.length*quantile)-1])
    const result={difficulty,seed,ticks,gameSeconds:round(s.time),end:s.endReason??'timeout',
      winner:winner?.id??null,winnerBand:winner?bots.get(winner.id)!.band:null,
      ...totals,hash:digest.digest('hex').slice(0,16),
      ...(timing?{stepMs:{p50:ms(.5),p95:ms(.95),p99:ms(.99),overBudget:times.filter(t=>t>1000/NETWORK_HZ).length}}:{})}
    return {records,result}
  }finally{Math.random=saved}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {seed,matches,levels,timing}=parseArgs(process.argv.slice(2))
  for(const difficulty of levels){
    const complete:Bot[]=[]
    let timeouts=0,draws=0
    for(let n=0;n<matches;n++){
      const {result,records}=play(seed+n,difficulty,timing)
      console.log(JSON.stringify(result))
      if(result.end==='timeout'){timeouts++;continue}
      if(!result.winner)draws++
      complete.push(...records)
    }
    console.log(JSON.stringify({difficulty,matches,completed:matches-timeouts,timeouts,draws,
      ...summarize(complete),bySkill:bands.map(band=>({band,...summarize(complete.filter(b=>b.band===band))}))}))
    if(timeouts)process.exitCode=1
  }
}
