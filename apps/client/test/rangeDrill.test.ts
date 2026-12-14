import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,step,NETWORK_HZ,type Effect,type State,type Vec} from '@rift/game'
import {RangeDrill,accuracy,drillBest,saveDrillBest} from '../src/rangeDrill.js'
import {DrillBeacon} from '../src/scene/drillBeacon.js'

function training(){
  return createGame({mode:'training',seed:42,bots:true,difficulty:'normal',teamSize:1},
    [{id:'local',team:0,name:'Player'}])
}
function shot(s:State,time:number,pos:Vec,override:Partial<Effect>={}){
  s.time=time
  s.events.push({id:(s.events.at(-1)?.id??0)+1,kind:'shot',time,owner:'local',x:pos.x,y:pos.y,z:22,
    end:{x:pos.x,y:pos.y,z:-10},...override})
}

test('station travel and one game trace start a timed drill, even when render frames repeat',()=>{
  const s=training()
  s.players[0].x=23
  const run=new RangeDrill('moving',s,'local')
  for(let tick=1;tick<=32*NETWORK_HZ;tick++){
    const input=neutral()
    if(tick===1)input.commands.push({op:'practice',id:'station:range'})
    if(tick===2*NETWORK_HZ)input.fire=true
    step(s,{local:input},1/NETWORK_HZ)
    const expected=tick===32*NETWORK_HZ?'complete':'active'
    assert.equal(run.update(s),expected)
    assert.equal(run.update(s),expected)
    if(tick===2*NETWORK_HZ){
      assert.equal(s.players[0].x,0)
      assert.equal(s.events.filter(e=>e.kind==='shot'&&e.owner==='local').length,1)
      assert.equal(run.score.attempts,1)
    }
  }
  assert.equal(run.score.attempts,1)
  assert.equal(run.target(s.time),undefined)
})

test('only unobstructed finite traces through the visible moving disc count; exact start included, end excluded',()=>{
  const s=training()
  const run=new RangeDrill('moving',s,'local')
  const center=run.target(2)!
  assert.equal(run.target(1.999),undefined)
  const later=run.target(2.5)!
  assert.notEqual(center.x,later.x)
  shot(s,1.9,center)
  shot(s,2,center,{owner:'bot'})
  shot(s,2,center,{kind:'hit'})
  shot(s,2,center,{end:{...center,z:center.z+1}})
  shot(s,2.1,{...center,x:5})
  shot(s,2.5,later)
  assert.equal(run.update(s),'active')
  assert.equal(run.target(2.5)?.flash,true)
  assert.deepEqual(run.score,{hits:1,attempts:3,firstMs:500})
  assert.equal(accuracy(run.score),33)
  shot(s,32,run.target(31.99)!)
  assert.equal(run.update(s),'complete')
  assert.equal(run.score.attempts,3)
  const fresh=new RangeDrill('moving',s,'local')
  fresh.update(s)
  assert.deepEqual(fresh.score,{hits:0,attempts:0})
  assert.equal(accuracy(fresh.score),0)
})

test('a pop-up disappears on hit, cannot score twice and moves for the next slot',()=>{
  const s=training(),run=new RangeDrill('popup',s,'local',()=>.5)
  const disc=run.target(2)!
  const beacon=new DrillBeacon()
  beacon.show(disc)
  assert.deepEqual(beacon.position.toArray(),[disc.x,disc.y,disc.z])
  assert.equal(beacon.scale.x,disc.radius)
  assert.equal(run.target(3.2),undefined)
  shot(s,2,disc)
  shot(s,2.1,disc)
  shot(s,3.4,disc)
  run.update(s)
  assert.equal(run.target(2.1),undefined)
  assert.deepEqual(run.score,{hits:1,attempts:3,firstMs:0})
  const next=run.target(3.5)!
  assert.notEqual(next.x,disc.x)
  shot(s,3.5,next)
  run.update(s)
  assert.deepEqual(run.score,{hits:2,attempts:4,firstMs:0})
})

test('leaving, dying or a non-training session cancels scoring without modifying the world',()=>{
  for(const change of [(s:State)=>{s.config.mode='br'},(s:State)=>{s.players[0].x+=8},(s:State)=>{s.players[0].alive=false}]){
    const s=training(),run=new RangeDrill('moving',s,'local')
    shot(s,2,run.target(2)!)
    change(s)
    const before=JSON.stringify(s)
    assert.equal(run.update(s),'cancelled')
    assert.equal(run.score.attempts,0)
    assert.equal(JSON.stringify(s),before)
  }
})

test('local records are separate, validated and ordered by hits, then accuracy, then first hit',()=>{
  const values=new Map<string,string>()
  const db={getItem:(key:string)=>values.get(key)??null,setItem:(key:string,v:string)=>{values.set(key,v)}}
  assert.equal(saveDrillBest('moving',{hits:0,attempts:0},db),undefined)
  const a={hits:4,attempts:6,firstMs:700}
  assert.equal(saveDrillBest('moving',a,db),a)
  assert.equal(drillBest('popup',db),undefined)
  assert.deepEqual(saveDrillBest('moving',{...a,hits:3,attempts:3},db),a)
  assert.deepEqual(saveDrillBest('moving',{...a,attempts:8,firstMs:5},db),a)
  const b={...a,attempts:5,firstMs:900}
  assert.equal(saveDrillBest('moving',b,db),b)
  assert.equal(saveDrillBest('moving',{...b,firstMs:100},db)?.firstMs,100)
  assert.equal(drillBest('moving',{getItem:()=>'{"hits":9,"attempts":2,"firstMs":10}'}),undefined)
  assert.equal(drillBest('moving',{getItem:()=>'{'}),undefined)
  assert.equal(saveDrillBest('popup',a,{...db,setItem:()=>{throw Error('denied')}}),undefined)
})
