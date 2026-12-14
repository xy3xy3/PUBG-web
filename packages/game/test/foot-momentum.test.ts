import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,neutral,predict,previewMotion,step,type Input} from '../src/index.js'

const dt=1/30
function range(){
  const state=createGame({mode:'training',seed:14,difficulty:'normal',teamSize:1,bots:false},[{name:'Pilot',team:0,id:'pilot'}])
  const player=state.players[0]
  const local=structuredClone(player)
  const tick=(n:number,controls:Partial<Input>={})=>{
    const input={...neutral(),...controls}
    for(let i=0;i<n;i++){
      // Render interpolation must be read-only; prediction and simulation agree.
      const before=structuredClone(local)
      previewMotion(state,local,input,dt/2)
      assert.deepEqual(local,before)
      predict(state,local,input,dt)
      step(state,{pilot:input},dt)
      for(const key of ['x','z','vx','vz','stance'] as const)assert.equal(local[key],player[key],key)
    }
  }
  return {player,tick}
}

test('on foot, bring normal forward travel to a planted stop without lingering crawl',()=>{
  const {player:p,tick}=range()
  tick(1,{moveZ:1})
  assert.ok(-p.vz>.45&&-p.vz<.7)
  tick(39,{moveZ:1})
  const start=p.z
  tick(3)
  assert.ok(-p.vz>1.36&&start-p.z>.18)
  tick(21)
  assert.equal(p.vz,0)
  assert.ok(start-p.z>.31&&start-p.z<.42,start-p.z+'m')
})

test('90-degree turn accepts the new axis in the first tick and keeps momentum on the old axis',()=>{
  const {player:p,tick}=range()
  tick(40,{moveZ:1})
  tick(1,{moveX:1})
  assert.ok(p.vx>.3&&-p.vz>2.46)
  tick(5,{moveX:1})
  assert.ok(p.vx>1.55&&-p.vz>.85)
  tick(24,{moveX:1})
  assert.ok(p.vx>2.39&&Math.abs(p.vz)<.02)
})

test('reverse remains controllable rather than following old velocity beyond a quarter second',()=>{
  const {player:p,tick}=range()
  tick(40,{moveZ:1})
  tick(1,{moveZ:-1})
  assert.ok(-p.vz>2.38)
  tick(7,{moveZ:-1})
  assert.ok(p.vz>0)
})
