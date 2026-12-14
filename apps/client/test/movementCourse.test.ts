import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,neutral,step,type Input} from '@rift/game'
import {clear} from '../../../packages/game/src/collision.js'
import {footMaterial} from '../src/fieldAudio.js'
import {stepLayer} from '../src/spatialSteps.js'
import {gates,listeningPads,listeningPad,practiceFootstep,MovementCourse} from '../src/movementCourse.js'

function session(){
  const s=createGame({mode:'training',seed:2,bots:false,difficulty:'normal',teamSize:1},[{id:'me',name:'Player',team:0}])
  const p=s.players[0],course=new MovementCourse()
  const tick=(input:Partial<Input>={})=>{
    step(s,{me:{...neutral(),...input}},1/30)
    return course.read(s,p)
  }
  const travel=(id:string)=>tick({commands:[{op:'practice',id:'station:'+id}]})
  const walk=(x:number,z:number)=>{
    for(let i=0;i<900;i++){
      if(Math.hypot(x-p.x,z-p.z)<.14)return
      tick({yaw:Math.atan2(x-p.x,p.z-z),moveZ:1})
    }
    assert.fail('Blocked at '+JSON.stringify([p.x,p.z,x,z]))
  }
  return {s,p,tick,travel,walk}
}
test('the on-foot route crosses seven existing barriers between the two yards and reaches a timed finish',()=>{
  const {p,tick,travel,walk}=session()
  assert.equal(travel('vaults')?.stage,'ready')
  walk(23,18)
  const vault=(yaw:number)=>{
    tick({yaw,moveZ:1,actions:['vault']})
    assert.equal(p.motion,'vault')
    for(let j=0;j<30;j++)tick({yaw})
  }
  for(const x of [21,17,13]){
    walk(x+1,18)
    vault(-Math.PI/2)
  }
  walk(10,18)
  walk(10,24)
  walk(-44,24)
  walk(-60,16)
  for(const z of [10,4,-2,-8]){
    walk(-60,z+1)
    vault(0)
  }
  walk(-60,-12.5)
  const result=tick()
  assert.equal(result?.stage,'finish')
  assert.equal(result?.gate,gates.length)
  assert.ok(result!.elapsed>20)
  assert.equal(tick()?.elapsed,result?.elapsed)
  assert.equal(travel('vaults')?.stage,'ready')
})
test('fast travel cannot skip course gates and other modes cannot start a run',()=>{
  const {s,p,travel,tick,walk}=session()
  travel('vaults')
  walk(23,18)
  assert.equal(tick()?.stage,'run')
  assert.equal(travel('parkour'),undefined)
  travel('vaults')
  s.config.mode='tdm'
  assert.equal(new MovementCourse().read(s,p),undefined)
  assert.equal(listeningPad(s,p),undefined)
})
test('walkable listening pads produce the advertised room and stair paths through real map collisions',()=>{
  const {s,p}=session()
  const b=architecture('training').find(v=>v.levels===3)!
  const door=b.parts.find(v=>v.kind==='door')!
  assert.equal(listeningPad(s,p),undefined)
  for(const open of [false,true]){
    s.doors[door.id]=open
    for(const pad of listeningPads()){
      Object.assign(p,{x:pad.x,y:pad.y,z:pad.z})
      assert.equal(listeningPad(s,p),pad)
      assert.ok(clear(s,p.x,p.y,p.z,1.82))
      for(let i=0;i<6;i++){
        const source=practiceFootstep(p,pad,i)
        assert.equal(footMaterial(s,source),'wood')
        assert.equal(stepLayer(s,p,source),pad.kind)
      }
      p.x+=1
      assert.equal(listeningPad(s,p),undefined)
    }
  }
})
