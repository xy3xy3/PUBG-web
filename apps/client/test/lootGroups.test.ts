import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,step,promptFor,nearby,packRoom,weight,capacity,type Loot,type Input} from '@rift/game'
import {spawnLoot,take} from '../../../packages/game/src/inventory.js'
import {fitsInPack,lootGroups,opensContainer,splitAction} from '../src/lootGroups.js'
import {promptLabel,setLanguage,t} from '../src/i18n.js'

function setup(){
  const s=createGame({mode:'training',teamSize:1,seed:12,bots:false,difficulty:'normal'},[{id:'me',name:'Pilot',team:0}])
  const p=s.players[0]
  s.loot=[]
  p.bag={}
  p.pack=0
  const tick=(partial:Partial<Input>)=>step(s,{me:{...neutral(),...partial}},1/30)
  return {s,p,tick}
}

test('vicinity groups each container once without merging stack identities or inventing owners',()=>{
  const row=(id:string,container?:string):Loot=>({id,item:'drink',count:3,x:0,y:0,z:0,container})
  const local=[row('a','cache-one'),row('b'),row('c','cache-one'),row('d','drop1'),row('e','cache-other'),row('f')]
  const result=lootGroups(local,[{id:'one',name:'Lee & Kai'}])
  assert.deepEqual(result.map(g=>[g.label,g.owner,g.rows.map(l=>l.id)]),[
    ['Cache','Lee & Kai',['a','c']],['Ground',undefined,['b','f']],
    ['Airdrop',undefined,['d']],['Cache',undefined,['e']]
  ])
  assert.equal(result[0].rows[1],local[2])
  assert.deepEqual(lootGroups([],[]),[])
})

test('the first interact opens a source without auto-looting, then explicit transfers preserve its remaining stack',()=>{
  const {s,p,tick}=setup()
  const cache=spawnLoot(s,p,'bandage',9,'cache-rival')
  assert.equal(promptFor(s,p),'Open cache')
  assert.equal(opensContainer(s,p),true)
  tick({actions:['interact']})
  tick({autoPickup:true})
  assert.deepEqual(p.bag,{})
  assert.equal(cache.count,9)
  tick({commands:[{op:'take',id:cache.id,count:4}]})
  assert.equal(cache.count,5)
  assert.equal(cache.container,'cache-rival')
  assert.deepEqual(p.bag,{bandage:4})
  cache.x+=10
  tick({commands:[{op:'take',id:cache.id}]})
  assert.equal(cache.count,5)
  assert.equal(opensContainer(s,p),false)
  const drop=spawnLoot(s,p,'drink',2,'drop1')
  assert.equal(promptFor(s,p),'Open airdrop')
  tick({actions:['interact'],autoPickup:true})
  assert.equal(drop.count,2)
  p.task={kind:'heal',time:1,duration:1}
  assert.equal(opensContainer(s,p),false)
})

test('container interaction preserves the existing teammate rescue priority; bots can still collect',()=>{
  const {s,p}=setup()
  const item=spawnLoot(s,p,'bandage',2,'cache-rival')
  const bot=s.players[1]
  Object.assign(bot,{x:p.x+.5,y:p.y,z:p.z,down:true,team:p.team,bag:{}})
  assert.equal(opensContainer(s,p),false)
  assert.equal(promptFor(s,p),'Revive '+bot.name)
  bot.down=false
  assert.equal(take(s,bot,item,item.count,0,true),true)
  assert.equal(bot.bag.bandage,2)
  assert.equal(s.loot.length,0)
})

test('partial pack limit agrees with the server, never falls through to a different cache',()=>{
  const {s,p,tick}=setup()
  p.bag.bandage=45
  const loot=spawnLoot(s,p,'drink',20,'cache-other')
  assert.equal(packRoom(p,'drink'),1)
  assert.equal(fitsInPack(p,loot),1)
  tick({commands:[{op:'take',id:loot.id,count:5}]})
  assert.equal(loot.count,19)
  assert.equal(fitsInPack(p,loot),0)
  assert.ok(weight(p)<=capacity(p))
  const loose=spawnLoot(s,p,'med',1)
  loot.x+=1
  const other=spawnLoot(s,{...p,x:p.x+1.5},'bandage',1,'cache-another')
  assert.equal(nearby(s,p)[0],loose)
  assert.equal(opensContainer(s,p),false)
  tick({actions:['interact']})
  tick({})
  tick({})
  assert.equal(other.count,1)
  assert.equal(p.bag.bandage,45)
  p.bag={}
  tick({actions:['interact']})
  tick({})
  tick({})
  assert.equal(p.bag.med,1)
})

test('half transfer preserves the exact ID; custom and single-entry semantics stay distinct',()=>{
  const pick={op:'take',id:'loot-1'} as const
  const fromPack={op:'use',id:'drink'} as const
  assert.deepEqual(splitAction(pick,9,true,false),{op:'take',id:'loot-1',count:4})
  assert.deepEqual(splitAction(fromPack,8,true,false),{op:'drop',id:'drink',count:4})
  assert.equal(splitAction(pick,8,true,true),'choose')
  assert.equal(splitAction(pick,8,false,false),undefined)
  assert.equal(splitAction(pick,1,true,false),undefined)
  setLanguage('zh-CN')
  assert.equal(promptLabel('Open cache'),'查看战利品箱')
  assert.equal(promptLabel('Open airdrop'),'查看空投箱')
  assert.equal(t('Fits {0}',4),'可拿 4')
  setLanguage('en')
})
