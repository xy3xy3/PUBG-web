import test from 'node:test'
import assert from 'node:assert/strict'
import {applyDelta,createGame,makeDelta,neutral,predict,step,terrainHeight,world,weapon,
  type Input,type Player} from '../src/index.js'
import {fire} from '../src/combat.js'
import {advanceLaunch} from '../src/movement.js'

const dt=1/30
function fixture(){
  const s=createGame({mode:'training',teamSize:1,seed:78,bots:false,difficulty:'normal'},[{name:'A',id:'p',team:0}])
  const [p,target]=s.players
  p.slot=0
  Object.assign(target,{x:p.x,z:p.z-1,y:p.y})
  const tick=(input:Partial<Input>={},n=1)=>{for(let i=0;i<n;i++)step(s,{p:{...neutral(),...input}},dt)}
  return {s,p,target,tick}
}

test('one grounded or airborne kick moves a valid rival once; prediction never moves remote actors',()=>{
  for(const delay of [-1,0,9,15]){
    const {s,p,target,tick}=fixture()
    if(delay>0){tick({actions:['jump']});tick({},delay-1)}
    const input:Input={...neutral(),actions:delay===0?['jump','kick']:['kick']}
    const before=structuredClone(s),local=structuredClone(p)
    predict(s,local,input,dt)
    assert.deepEqual(s,before)
    tick(input)
    assert.deepEqual(local.melee,p.melee)
    assert.equal(p.melee?.id,'kick')
    assert.equal(!!p.melee?.airborne,delay>=0)
    assert.equal(target.motion,'air')
    assert.ok(target.launched)
    const echo=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
    assert.deepEqual(echo.players[0].melee,p.melee)
    assert.equal(echo.players[1].launched,target.launched)
    tick({actions:['kick']},3)
    assert.equal(p.melee?.id,'kick')
    tick({},30)
    assert.ok(target.z<before.players[1].z-.65)
    assert.equal(target.launched,undefined)
    assert.equal(target.motion,'ground')
    assert.equal(target.task,null)
    assert.equal(p.jumping,undefined)
    assert.equal(p.melee,undefined)
    const settled=applyDelta(echo,JSON.parse(JSON.stringify(makeDelta(echo,s))))
    assert.equal(settled.players[1].launched,undefined)
    assert.equal(settled.players[0].jumping,undefined)
    for(const kind of ['melee','impact','hit'])assert.equal(s.events.filter(e=>e.kind===kind&&e.item==='kick').length,1)
  }
})

test('the impulse and the original gesture both respect a closed door; no vehicle receives a kick',()=>{
  const door=world('training').boxes.find(b=>b.kind==='door')!
  for(const behind of [false,true]){
    const {p,target,tick}=fixture()
    Object.assign(p,{x:door.x,z:door.z+1.48})
    Object.assign(target,{x:door.x,z:door.z+(behind?-.57:.72)})
    tick({actions:['kick']})
    tick({},30)
    assert.equal(target.motion,'ground')
    if(behind){
      assert.equal(target.hp,100)
      assert.equal(target.z,door.z-.57)
    }else{
      assert.ok(target.hp<100)
      assert.ok(target.z>door.z+door.d/2+.31&&target.z<door.z+.72)
    }
  }
  const {s,p,tick}=fixture()
  const car=s.cars[0],hp=car.hp
  Object.assign(p,{x:car.x,z:car.z+2.65})
  tick({actions:['kick']})
  assert.equal(car.hp,hp)
})

test('protected, friendly, downed, in-transit and submerged targets stay untouched',()=>{
  for(const flags of [
    {team:0},{protection:1},{down:true},{motion:'drive',car:'car0'},{motion:'swim'},
    {motion:'vault'},{motion:'air',chuteReleased:true},{launched:1},{motion:'fall'},{motion:'chute'}
  ] as Partial<Player>[]){
    const {s,p,target}=fixture()
    Object.assign(target,flags)
    const before=structuredClone(target)
    fire(s,p,{...neutral(),actions:['kick']})
    assert.deepEqual(target,before)
    assert.equal(s.events.some(e=>e.kind==='hit'),false)
  }
  const {s,p,target}=fixture()
  target.hp=1
  fire(s,p,{...neutral(),actions:['kick']})
  assert.equal(target.alive,false)
  assert.equal(target.launched,undefined)
})

test('the solid sweep stops a kick on dry footing above the deep-water threshold',()=>{
  const {s,target}=fixture()
  s.config.mode='br'
  Object.assign(target,{x:371.05,z:0,y:terrainHeight(s,371.05,0),motion:'air',launched:.48,vx:4.8,vz:0,vy:2.7})
  assert.ok(terrainHeight(s,target.x,target.z)>-1.25)
  assert.ok(terrainHeight(s,target.x+1,target.z)<-1.25)
  for(let i=0;i<24&&target.launched;i++)advanceLaunch(s,target,dt)
  assert.equal(target.motion,'ground')
  assert.ok(terrainHeight(s,target.x,target.z)>=-1.25)
  assert.equal(target.launched,undefined)
})

test('a voluntary sprint jump permits a kick, not a punch or a mid-air item throw',()=>{
  for(const action of ['kick','readyThrow','punch']){
    const {p,tick}=fixture()
    if(action==='readyThrow'){p.slot=4;p.slots[4]=weapon('pan')}
    tick({sprint:true,moveZ:1,actions:['jump']})
    assert.equal(p.jumping,true)
    tick({sprint:true,moveZ:1,actions:action==='kick'?['kick']:action==='readyThrow'?['readyThrow']:[],fire:action==='punch'})
    assert.equal(p.melee?.id,action==='kick'?'kick':undefined)
    assert.equal(p.task,null)
  }
})
