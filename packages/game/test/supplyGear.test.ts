import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,createGame,defaultKit,fits,guns,isStarter,items,makeDelta,nearby,neutral,predict,primarySetup,step,validKit,validSetup,weapon,type Input,type Mode} from '../src/index.js'
import {dropAll,loadout,practice,refillTraining,take} from '../src/inventory.js'
import {supplyIds,supplyOrder} from '../src/supplyGear.js'

const dt=1/30
const marks=[60,135,200]
function game(mode:Mode='training',seed=42,bots=false){
  const s=createGame({mode,seed,teamSize:1,bots,difficulty:'normal'},[
    {id:'p',name:'Pilot',team:0},{id:'v',name:'Visitor',team:1}])
  s.phase='playing'
  return s
}

test('supply shuffle gives every ordered trio without replacement and is independent of existing loot',()=>{
  const seen=new Set<string>()
  for(let seed=0;seed<2048;seed++){
    const cards=supplyOrder(seed)
    assert.deepEqual(cards,supplyOrder(seed))
    assert.equal(new Set(cards).size,4)
    seen.add(cards.slice(0,3).join())
  }
  assert.equal(seen.size,24)
  for(const seed of [1,2,3,7,12,42,2026,12013,2147483647]){
    const s=game('br',seed),order=supplyOrder(seed)
    assert.ok(!s.loot.some(l=>guns[l.item]?.supplyOnly||l.item==='starCharge'))
    for(const [i,mark] of marks.entries()){
      s.time=mark-dt/2
      const before=structuredClone(s)
      step(s,{},dt)
      const remote=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
      const cards=s.loot.filter(l=>l.container==='drop'+mark)
      const prize=order[i],g=guns[prize]
      assert.deepEqual(cards.filter(l=>guns[l.item]?.supplyOnly).map(l=>l.item),[prize])
      for(const item of ['scope','helmet3','armor3','med'])assert.equal(cards.filter(l=>l.item===item).length,1)
      assert.deepEqual(cards.filter(l=>items[l.item].kind==='ammo').map(l=>[l.item,l.count]),g.ammo?[[g.ammo,2*g.mag]]:[])
      assert.equal(cards.filter(l=>l.item==='orb').length,i===seed%3?1:0)
      assert.deepEqual(remote.loot.filter(l=>l.container==='drop'+mark).map(l=>l.item),cards.map(l=>l.item))
      s.loot=s.loot.filter(l=>l.container!=='drop'+mark)
    }
  }
})

test('all four are reachable at the range but cannot be selected by any starter or respawn path',()=>{
  for(const mode of ['br','tdm','ffa','training'] as const){
    const s=game(mode,22,true),p=s.players[0]
    assert.ok(s.players.every(actor=>!guns[actor.loadout]?.supplyOnly))
    for(const id of supplyIds){
      const matches=s.loot.filter(l=>l.item===id)
      assert.equal(matches.length,mode==='training'?1:0)
      assert.ok(!isStarter(id))
      for(const suffix of ['','.none','.scope']){
        assert.equal(primarySetup(id+suffix),undefined)
        assert.equal(loadout(p,id+suffix),false)
        for(const slot of ['primary','secondary'])assert.ok(!validKit({...defaultKit(),[slot]:id+suffix}))
      }
      if(mode!=='training'){
        assert.equal(practice(s,p,id),false)
        continue
      }
      const l=matches[0]
      Object.assign(p,{x:l.x,y:l.y,z:l.z})
      assert.ok(nearby(s,p).includes(l))
      assert.equal(take(s,p,l,1,3),false)
      assert.ok(take(s,p,l,1,2))
      assert.equal(p.slots[2]?.id,id)
      assert.ok(practice(s,p,id+'.scope'))
      assert.equal(p.slots[1]?.id,id)
      assert.ok(!Object.hasOwn(p.bag,''))
    }
  }
})

test('the four virtual slot profiles reject duplicate sockets and malformed pre-equipped items',()=>{
  const allowed={aurora:['optic','tip','stock','mag'],onyx:['optic'],ember:['optic','tip','mag'],iris:['optic','tip','mag']}
  for(const id of supplyIds){
    const w=weapon(id)
    const sockets=new Set(Object.keys(items).filter(key=>fits(w,key)).map(k=>items[k].socket))
    assert.deepEqual(sockets,new Set(allowed[id]))
    assert.ok(validSetup(id,['scope']))
    assert.equal(validSetup(id,['dot','scope']),false)
    assert.equal(validSetup(id,['heavy']),false)
    assert.deepEqual(weapon(id,['heavy','dot','holo','dot']).mods,['dot'])
    const s=game(),p=s.players[0],l=s.loot.find(l=>l.item===id)!
    for(const malformed of [{...w,ammo:w.ammo+1},{...w,ammo:-1},{...w,mode:'invalid'},{...w,mods:['dot','holo']}]){
      assert.equal(take(s,p,{...l,weapon:malformed}),false)
    }
  }
  assert.ok(validSetup('iris',['scope','combo']))
  assert.equal(validSetup('iris',['scope8']),false)
  assert.equal(validSetup('onyx',['comboSR']),false)
  assert.equal(validSetup('ember',['compensator']),false)
})

test('predicted and authoritative card counters agree, and only aurora holds the view on release',()=>{
  for(const id of supplyIds){
    const s=game(),p=s.players[0],w=p.slots[1]=weapon(id,['scope'])
    p.slot=1
    p.bag={}
    const advance=(opts:Partial<Input>)=>{
      const input={...neutral(),...opts},client=structuredClone(p)
      predict(s,client,input,dt)
      step(s,{p:input},dt)
      for(const key of ['task','slots','scopeHold','cooldown','aim','bag'] as const)assert.deepEqual(client[key],p[key],id+' '+key)
    }
    advance({fire:true,aim:'ads'})
    assert.equal(w.ammo,guns[id].mag-1)
    assert.equal(!!p.scopeHold,id==='aurora')
    assert.equal(s.events.filter(e=>e.kind==='shot'&&e.item===id).length,1)
    advance({aim:'ads'})
    assert.equal(p.aim,id==='aurora'?'hip':'ads')
    for(let i=0;i<65;i++)advance({})
    if(id==='onyx'){
      refillTraining(p,true)
      advance({actions:['reload']})
      assert.equal(p.task,null)
      assert.equal(w.ammo,9)
      assert.ok(!Object.hasOwn(p.bag,''))
      dropAll(s,p)
      const recovered=s.loot.find(l=>l.item===id&&l.container==='cache-p')!
      assert.ok(take(s,p,recovered))
      assert.equal(p.slots[1]?.ammo,9)
    }else{
      p.bag[guns[id].ammo]=1
      advance({actions:['reload']})
      assert.equal(p.task?.kind,'reload')
      for(let n=0;n<130;n++)advance({})
      assert.equal(w.ammo,guns[id].mag)
      assert.equal(p.bag[guns[id].ammo],undefined)
    }
  }
})
