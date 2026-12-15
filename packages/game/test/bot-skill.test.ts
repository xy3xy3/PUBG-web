import test from 'node:test'
import assert from 'node:assert/strict'
import {botSkill,botSkillBase} from '../src/botSkill.js'
import {BR_CAPACITY,canSee,createGame,ground,NETWORK_HZ,step,weapon} from '../src/index.js'

const difficulties=['easy','normal','hard'] as const
const ids=Array.from({length:BR_CAPACITY},(_,n)=>'bot'+n)

test('each roster samples a spread of skills around its difficulty, reproducibly',()=>{
  for(const difficulty of difficulties)for(const seed of [1,5,17,42,9001]){
    const roster=ids.map(id=>botSkill(difficulty,seed,id))
    const base=botSkillBase[difficulty]
    assert.equal(new Set(roster.map(s=>s.reaction)).size,ids.length)
    assert.deepEqual(roster,ids.map(id=>botSkill(difficulty,seed,id)))
    assert.notDeepEqual(roster,ids.map(id=>botSkill(difficulty,seed+1,id)))
    assert.ok(Math.min(...roster.map(s=>s.reaction))<base.reaction*.9)
    assert.ok(Math.max(...roster.map(s=>s.reaction))>base.reaction*1.1)
    assert.ok(Math.abs(roster.reduce((n,s)=>n+s.reaction,0)/ids.length/base.reaction-1)<.035)
  }
})

test('harder bands remain stronger on all five profile axes',()=>{
  for(let n=1;n<difficulties.length;n++){
    const low=ids.map(id=>botSkill(difficulties[n-1],1,id))
    const high=ids.map(id=>botSkill(difficulties[n],2,id))
    for(const k of ['vision','turn'] as const)assert.ok(Math.max(...low.map(s=>s[k]))<Math.min(...high.map(s=>s[k])),k)
    for(const k of ['reaction','error','lapse'] as const)assert.ok(Math.min(...low.map(s=>s[k]))>Math.max(...high.map(s=>s[k])),k)
  }
})

test('same-band NPCs shoot at different times in the real match loop and deaths do not reroll them',t=>{
  t.mock.method(Math,'random',()=>.5)
  const dt=1/NETWORK_HZ
  const seed=5
  const id=ids.slice().sort((a,b)=>botSkill('normal',seed,a).reaction-botSkill('normal',seed,b).reaction)
  const x=-54,z=48
  function firstShot(bot:string,deaths:number){
    const s=createGame({mode:'br',bots:false,difficulty:'normal',teamSize:1,seed},[
      {id:bot,team:0,name:'Bot'},{id:'other',team:1,name:'Other'}])
    s.phase='playing'
    s.time=0
    s.loot=[]
    const [p,v]=s.players
    Object.assign(p,{bot:true,motion:'ground',x,z,y:ground('br',x,z),yaw:0,slot:1,bag:{},deaths})
    p.slots[1]=weapon('pulse')
    p.slots[2]=null
    Object.assign(v,{motion:'ground',x,z:z-7,y:ground('br',x,z-7),hp:1000})
    assert.ok(canSee(s,p,v))
    for(let i=0;i<50;i++){
      step(s,{},dt)
      const shot=s.events.find(e=>e.kind==='shot'&&e.owner===p.id)
      if(shot)return shot.time
    }
    assert.fail('bot never fired')
  }
  const fast=firstShot(id[0],0)
  const slow=firstShot(id.at(-1)!,0)
  assert.ok(slow-fast>.07,`${fast}, ${slow}`)
  assert.equal(firstShot(id[0],2),fast)
  assert.equal(firstShot(id.at(-1)!,3),slow)
})
