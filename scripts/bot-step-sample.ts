// Copy this script to both revisions and run each in a quiet process:
// node --import tsx scripts/bot-step-sample.ts [rounds]
// Measures authoritative step() only, not networking, rendering or profiling.
import {createHash} from 'node:crypto'
import {BR_CAPACITY,createGame,NETWORK_HZ,step} from '../packages/game/src/index.js'

const rounds=Number(process.argv[2]??1)
if(!Number.isSafeInteger(rounds)||rounds<1||rounds>30)throw Error('Use 1–30 rounds')
const seed=42
const phases=[30,60,90]
function play(bots:number,warmup=false) {
  const saved=Math.random
  let r=seed
  try{
    Math.random=()=>((r=Math.imul(1664525,r)+1013904223)>>>0)/4294967296
    const humans=Array.from({length:BR_CAPACITY-bots},(_,team)=>({id:'h'+team,name:'Pilot'+team,team}))
    const s=createGame({mode:'br',seed,difficulty:'normal',bots:true,teamSize:1},humans)
    const dt=1/NETWORK_HZ
    while(s.phase==='countdown')step(s,{},dt)
    const result=[]
    for(const until of phases){
      const samples:number[]=[]
      while(s.phase!=='over'&&s.time<until-1e-6){
        const start=performance.now()
        step(s,{},dt)
        samples.push(performance.now()-start)
      }
      if(!samples.length)break
      if(warmup){
        if(until>=60)break
        continue
      }
      const end=Number(s.time.toFixed(3)),alive=s.players.filter(p=>p.alive).length
      const aliveBots=s.players.filter(p=>p.alive&&p.bot).length
      const hash=createHash('sha256').update(JSON.stringify({phase:s.phase,players:s.players,zone:s.zone,cars:s.cars,loot:s.loot,doors:s.doors,areas:s.areas,scores:s.scores})).digest('hex').slice(0,16)
      result.push({end,alive,aliveBots,hash,samples})
    }
    return result
  }finally{Math.random=saved}
}

const half=BR_CAPACITY/2,solo=BR_CAPACITY-1
play(solo,true)
const orders=[[0,half,solo],[solo,0,half],[half,solo,0]]
const groups=new Map<number,ReturnType<typeof play>[]>()
for(let i=0;i<rounds;i++)for(const bots of orders[i%orders.length]){
  if(!groups.has(bots))groups.set(bots,[])
  groups.get(bots)!.push(play(bots))
}
for(const [bots,runs] of groups){
  for(const [part,{end,alive,aliveBots,hash}] of runs[0].entries()){
    if(runs.some(run=>run.length!==runs[0].length||run[part].hash!==hash))throw Error('Replay diverged')
    const times=runs.flatMap(run=>run[part].samples).sort((a,b)=>a-b)
    const ms=(pct:number)=>Number(times[Math.ceil(times.length*pct)-1].toFixed(3))
    console.log(JSON.stringify({seed,bots,from:phases[part]-30,end,rounds,ticks:times.length,alive,aliveBots,hash,p50ms:ms(.5),p95ms:ms(.95)}))
  }
}
