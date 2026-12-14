import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,step,promptFor,nearby,packRoom,weight,capacity,type Loot,type Input} from '@rift/game'
import {spawnLoot,take} from '../../../packages/game/src/inventory.js'
import {fitsInPack,lootGroups,opensContainer,packGroups,splitAction} from '../src/lootGroups.js'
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

test('own pack groups only display rows, retaining stack counts, IDs and order within each category',()=>{
  const bag=Object.freeze({raft:1,core:30,smoke:2,drink:3,dot:1,med:1,cell:5,gasCan:1,comboSR:2})
  const before=Object.entries(bag)
  const groups=packGroups(bag)
  assert.deepEqual(groups,[
    ['Medicines',[['drink',3],['med',1]]],
    ['Ammo',[['core',30],['cell',5]]],
    ['Throwables',[['smoke',2]]],
    ['Attachments',[['dot',1],['comboSR',2]]],
    ['Other items',[['raft',1],['gasCan',1]]]
  ])
  assert.deepEqual(Object.entries(bag),before)
  assert.deepEqual(packGroups({bandage:0,mistPod:2}),[['Ammo',[['mistPod',2]]]])
  assert.deepEqual(packGroups({}),[])
  setLanguage('zh-CN')
  assert.deepEqual(groups.map(([label])=>t(label)),['药品','弹药','投掷物','配件','其他道具'])
  setLanguage('en')
})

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

test('Alt + right-click retrieves only from cargo; Ctrl takes precedence and odd stacks round down',()=>{
  const take={op:'take',id:'tcar0-7',trunk:'car0'} as const
  assert.deepEqual(splitAction(take,60,false,false,true),{...take,count:30})
  assert.deepEqual(splitAction(take,23,false,false,true),{...take,count:11})
  assert.equal(splitAction(take,23,false,true,true),'choose')
  assert.equal(splitAction(take,1,false,false,true),undefined)
  assert.equal(splitAction({op:'take',id:'ground'},23,false,false,true),undefined)
  assert.equal(splitAction({op:'use',id:'drink',trunk:'car0'},23,false,false,true),undefined)
})

test('a moving driver can store a selected amount and take half without a second ground transaction',()=>{
  const {s,p,tick}=setup(),car=s.cars[0]
  Object.assign(p,{car:car.id,seat:0,motion:'drive',pack:3,bag:{bandage:70}})
  car.speed=11
  const store={op:'use',id:'bandage',trunk:car.id} as const
  assert.equal(splitAction(store,70,false,true),'choose')
  tick({commands:[{...store,op:'drop',count:60}]})
  assert.equal(p.bag.bandage,10)
  assert.equal(car.trunk?.[0].count,60)
  const half=splitAction({op:'take',trunk:car.id,id:car.trunk![0].id},60,false,false,true)
  assert.ok(half&&half!=='choose')
  tick({commands:[half]})
  assert.ok(car.speed>1)
  assert.deepEqual([p.bag.bandage,car.trunk?.[0].count],[40,30])
  assert.equal(s.loot.length,0)
})
