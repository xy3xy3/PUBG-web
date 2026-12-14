import {createGame,fits,guns,neutral,step,weapon,type Input} from '@rift/game'

// Repeatable Riftfall simulation only, not measurements of PUBG or physical hardware.
const trials=12
const sustained=process.argv.includes('--sustained')
const shots=sustained?30:20
const tick=1/30
const sampleIds=sustained?['pulse','helix','echo','forge']:['pulse','forge','prism','storm','atlas']
const options=[[],['grip'],['half'],['light'],['tilted'],['compensator'],['brake'],['suppressor']]
const lmgOptions=[[],['stock'],['heavy'],['extended'],['combo'],['stock','combo']]
const toDegree=180/Math.PI
type Sample={x:number;y:number}
function seeded(seed:number) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}

function run(id:string,mods:string[],seed:number) {
  const state=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:321},
    [{id:'report',team:0,name:'Report'}])
  const p=state.players[0]
  p.slots[1]=weapon(id,mods)
  const input:Input={...neutral(),aim:'ads'}
  const points:Sample[]=[]
  let lastId=-1,opening=0
  const priorRandom=Math.random
  // Combat consumes standard RNG; reseed each paired run without affecting any other process.
  Math.random=seeded(seed)
  try {
    for(let i=0;i<400 && points.length<shots;i++){
      // Single-shot models use one held tick then one released tick.
      input.fire=p.slots[1]?.mode==='auto'||i%2===0
      step(state,{report:input},tick)
      const fresh=state.events.filter(e=>e.kind==='shot'&&e.owner===p.id&&e.id>lastId)
      for(const shot of fresh){
        if(shot.aimX===undefined||shot.aimY===undefined)throw new Error('Missing range sample')
        lastId=shot.id
        if(!points.length)opening=p.recoil
        points.push({x:shot.aimX,y:shot.aimY})
      }
    }
    if(points.length!==shots)throw new Error('Expected exactly '+shots+' shots for '+id+', got '+points.length)
    const span=(key:keyof Sample,n:number)=>{
      const v=points.slice(0,n).map(p=>p[key])
      return (Math.max(...v)-Math.min(...v))*toDegree
    }
    if(sustained){
      const height=span('y',shots)
      return [opening*toDegree,span('y',10),span('y',20),height,span('x',shots),100*span('y',10)/height]
    }
    const released=Math.hypot(p.recoil,p.drift)
    input.fire=false
    let frames=0
    while(Math.hypot(p.recoil,p.drift)>.1*released&&frames<180) {
      step(state,{report:input},tick)
      frames++
    }
    return [opening*toDegree,span('y',5),span('x',20),span('y',20),frames*tick*1000]
  } finally {
    Math.random=priorRandom
  }
}

const rows=sampleIds.flatMap(id=>{
  const bare=weapon(id)
  const variants=sustained?[[]]:guns[id].category==='LMG'?lmgOptions:options
  return variants.filter(mods=>mods.every(mod=>fits(bare,mod))).map(mods=>{
    const entries=Array.from({length:trials},(_,i)=>run(id,mods,62029+i*97))
    const average=(col:number,digits=2)=>+(entries.reduce((sum,row)=>sum+row[col],0)/trials).toFixed(digits)
    if(sustained)return {
      model:guns[id].name, firstKickDeg:average(0), first10HeightDeg:average(1),
      group20HeightDeg:average(2), group30HeightDeg:average(3), group30WidthDeg:average(4),
      first10SharePct:average(5,1)
    }
    return {
      model:guns[id].name, loadout:mods.join('+')||'bare',
      firstKickDeg:average(0), first5HeightDeg:average(1),
      group20WidthDeg:average(2), group20HeightDeg:average(3), recoveryTo10PctMs:average(4,0)
    }
  })
})
if(process.argv.includes('--json'))console.log(JSON.stringify(rows,null,2))
else console.table(rows)
