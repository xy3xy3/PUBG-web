import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,gearMax,magSize,neutral,previewDamage,reloadTime,tuning,fits,weapon,guns,items,step,predict,weight,capacity,type HitZone} from '../src/index.js'
import {command,spawnLoot,take} from '../src/inventory.js'
import {damage,fire,ordnance} from '../src/combat.js'

const range=()=>createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:321},[{id:'test',team:0,name:'Test'}])

test('use the later PC score when a newer patch supersedes a reference row',()=>{
  const scores={pulse:40,helix:40,echo:43,forge:44,flux:32,storm:41,atlas:43}
  for(const [id,score] of Object.entries(scores))assert.equal(guns[id].damage,score,id)
  // Do not import the reference's pre-rebalance DMR or old S12K rows.
  assert.deepEqual(['prism','relay','arc','dragon','frost'].map(id=>guns[id].damage),[42,43,49,53,23])
})

test('reference score examples agree in the bench, live HP and consumed gear',()=>{
  // 31.2 example at 3:00 for Beryl; Helix and Flux use revised base scores.
  const examples:[string,HitZone,number,number][]=[
    ['forge','head',2,62.04],['forge','chest',2,26.4],
    ['helix','head',1,65.8],['helix','chest',3,18],
    ['flux','head',2,40.32],['flux','chest',0,33.6],
    ['storm','head',3,42.435],['atlas','chest',2,27.09],
    ['prism','chest',2,27.3],['pan','chest',2,46.8]
  ]
  for(const [id,zone,level,expected] of examples){
    const s=range(),[a,b]=s.players
    const gear=zone==='head'?'helmet':'armor'
    b[gear]={level,hp:gearMax(level)}
    damage(s,b,guns[id].damage,a.id,id,zone,5)
    assert.ok(Math.abs(previewDamage(id,zone,5,level)-expected)<1e-6,id)
    assert.ok(Math.abs(b.hp-(100-expected))<1e-6,id)
    assert.ok(Math.abs(gearMax(level)-b[gear].hp+expected-previewDamage(id,zone,5,0))<1e-6,id)
  }
  const s=range(),[a,b]=s.players
  b.armor={level:2,hp:100}
  damage(s,b,40,a.id,'frag')
  assert.equal(b.hp,74) // area damage still uses the local curve
})

test('range loot covers the full catalog including all tiers and attachments',()=>{
  const loot=new Set(range().loot.map(l=>l.item))
  for(const k of Object.keys(items))assert.ok(loot.has(k),k)
  for(const [id,g] of Object.entries(guns)){
    const suffix=g.category==='Sniper'?'SR':['SMG','Pistol'].includes(g.category)?'SMG':''
    const base=weapon(id),quick=weapon(id,['quick'+suffix]),both=weapon(id,['combo'+suffix])
    assert.equal(fits(base,'combo'+suffix),!!g.extended,id)
    if(!g.extended)continue
    assert.equal(magSize(quick),g.mag)
    assert.equal(magSize(both),g.extended)
    assert.ok(reloadTime(quick)<reloadTime(base))
    assert.ok(reloadTime(quick)<reloadTime(both)&&reloadTime(both)<reloadTime(base))
    assert.equal(reloadTime(base),reloadTime(weapon(id,['extended'+suffix])))
  }
})

test('practice validates slots and game mode before changing inventory',()=>{
  const s=range(),p=s.players[0],before=structuredClone(p)
  const practice=(id:string)=>command(s,p,{op:'practice',id})
  for(const invalid of ['vectora.thumb','vectora.combo','pulse.comboSR','pulse.quick.combo','zenith.extendedSR','dragon.grip','scatter.compensator','pulse.__proto__','blade','constructor','pulse.med']){
    practice(invalid)
    assert.deepEqual(p,before,invalid)
  }
  for(const mode of ['tdm','br'] as const){
    s.config.mode=mode
    practice('vectora.half.comboSMG')
    assert.deepEqual(p,before)
  }
  s.config.mode='training'
  practice('vectora.half.comboSMG')
  assert.equal(p.slots[1]?.ammo,33)
  const ammo=p.bag.spark
  command(s,p,{op:'detach',slot:1,id:'comboSMG'})
  assert.equal(p.slots[1]?.ammo,19)
  assert.equal(p.bag.spark,ammo+14)
  assert.equal(p.bag.comboSMG,1)
  assert.ok(weight(p)<=capacity(p))
})

test('prediction and simulation agree on lateral motion, recoil and magazine for an entire burst',()=>{
  const s=range(),p=s.players[0]
  p.slots[1]=weapon('forge',['half','compensator','combo'])
  const clone=structuredClone(p)
  const input={...neutral(),aim:'ads' as const,fire:true}
  for(let i=0;i<40;i++){
    predict(s,clone,input,1/30)
    step(s,{test:input},1/30)
    assert.deepEqual([clone.recoil,clone.drift,clone.chain,clone.slots[1]?.ammo],[p.recoil,p.drift,p.chain,p.slots[1]?.ammo])
  }
  assert.ok(p.recoil>0&&p.drift!==0)
  const variants=['half','grip','light','tilted','thumb'].map(m=>JSON.stringify(tuning(weapon('pulse',[m]))))
  assert.equal(new Set(variants).size,5)
})

test('all shotgun kits consume one shell per nine game pellets',()=>{
  for(const id of ['frost','twin','scatter']){
    const s=range(),p=s.players[0]
    p.slots[1]=weapon(id)
    fire(s,p,{...neutral(),fire:true})
    assert.equal(s.projectiles.length,9)
    assert.equal(p.slots[1].ammo,guns[id].mag-1)
    assert.equal(s.events.filter(e=>e.kind==='shot').length,1)
  }
})

test('swept contacts match the preview across five regions, four armor states and two travel distances',()=>{
  const points:[HitZone,number,number][]=[['head',0,1.64],['chest',0,1.3],['abdomen',0,.85],['arm',.32,1.17],['leg',.12,.42]]
  for(const [zone,x,y] of points)for(const level of [0,1,2,3])for(const prior of [0,140]){
    const s=range(),[p,v]=s.players
    v.helmet={level,hp:gearMax(level)}
    v.armor={level,hp:gearMax(level)}
    s.projectiles.push({owner:p.id,kind:'pulse',x:v.x+x,y:v.y+y,z:v.z+5,vx:0,vy:0,vz:-100,time:1,travel:prior})
    for(let i=0;i<3;i++)ordnance(s,.02)
    const hit=s.events.find(e=>e.kind==='hit')
    assert.equal(hit?.zone,zone)
    assert.ok(hit?.travel&&hit.travel>prior+4&&hit.travel<prior+5)
    const expected=previewDamage('pulse',zone,hit.travel,level)
    assert.ok(Math.abs(v.hp-(100-expected))<1e-5)
    if(level)assert.ok(v.hp<100)
    if(zone!=='head')assert.equal(v.helmet.hp,gearMax(level))
    if(zone!=='chest'&&zone!=='abdomen')assert.equal(v.armor.hp,gearMax(level))
  }
  assert.ok(previewDamage('pulse','chest',10,0)>previewDamage('pulse','chest',150,0))
})

test('tier swaps preserve current durability, even after dropping the item',()=>{
  const s=range(),p=s.players[0]
  p.helmet={level:1,hp:22}
  take(s,p,spawnLoot(s,p,'helmet3'))
  assert.deepEqual(p.helmet,{level:3,hp:gearMax(3)})
  const old=s.loot.find(l=>l.item==='helmet1'&&l.hp===22)
  assert.ok(old)
  take(s,p,old)
  assert.deepEqual(p.helmet,{level:1,hp:22})
})
