import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,guns,handling,neutral,predict,step,weapon,type Input} from '../src/index.js'
import {fire} from '../src/combat.js'

const dt=1/30
function range(){
  const s=createGame({mode:'training',seed:14,difficulty:'normal',teamSize:1,bots:false},
    [{name:'Pilot',team:0,id:'pilot'}])
  const p=s.players[0]
  const advance=(n:number,input:Partial<Input>)=>{
    for(let i=0;i<n;i++)step(s,{pilot:{...neutral(),...input}},dt)
  }
  return {s,p,advance}
}

test('ADS, shoulder and hip have increasing kick and projectile dispersion for every ranged kit',ctx=>{
  // Repeat the same point in the game's random distribution for each posture.
  ctx.mock.method(Math,'random',()=>.5)
  const {s,p}=range()
  for(const [id,g] of Object.entries(guns)){
    if(!g.mag||g.category==='Utility')continue
    p.slot=g.slot
    const shot=(aim:Input['aim'],speed:number)=>{
      p.slots[p.slot]=weapon(id)
      Object.assign(p,{aim,vx:speed,vz:0,recoil:0,drift:0,chain:0,cooldown:0,pitch:0,yaw:0})
      s.projectiles=[]
      const input={...neutral(),fire:true,aim}
      const predicted=structuredClone(p)
      fire(s,predicted,input,true)
      fire(s,p,input)
      assert.equal(predicted.recoil,p.recoil)
      assert.ok(p.recoil>0)
      const q=s.projectiles[0]
      const deviation=Math.atan2(Math.hypot(q.vx,q.vy),-q.vz)
      assert.ok(Math.abs(deviation-handling(p).spread*Math.SQRT1_2)<1e-8)
      return {kick:p.recoil,deviation}
    }
    const modes=['ads','shoulder','hip'] as const
    const still=modes.map(m=>shot(m,0))
    const moving=modes.map(m=>shot(m,2))
    for(const shots of [still,moving]){
      for(const key of ['kick','deviation'] as const)
        assert.ok(shots[0][key]<shots[1][key]&&shots[1][key]<shots[2][key],id+' '+key)
    }
    for(const i of [0,1,2])assert.ok(moving[i].deviation>still[i].deviation)
  }
})

test('release, reversal, sprint and coasting dispersion follow ground momentum',()=>{
  const {p,advance,s}=range()
  const idle=handling(p).spread
  advance(1,{moveZ:1})
  assert.ok(-p.vz>0&&-p.vz<.9)
  advance(29,{moveZ:1})
  assert.ok(-p.vz>2.9&&-p.vz<=3)
  const run=handling(p).spread
  advance(1,{moveZ:-1})
  assert.ok(p.vz<0&&-p.vz>2)
  advance(20,{moveZ:-1})
  assert.ok(p.vz>2&&p.vz<=2.16)
  const local=structuredClone(p)
  for(let i=0;i<30;i++){
    const input={...neutral(),moveZ:1,sprint:true}
    predict(s,local,input,dt)
    advance(1,input)
    assert.equal(local.vz,p.vz)
    assert.equal(local.z,p.z)
  }
  assert.ok(-p.vz>5.9&&-p.vz<=5.98)
  const before=p.z
  advance(3,{})
  assert.ok(p.z<before&&p.vz<0)
  assert.ok(handling(p).spread>idle&&handling(p).spread<run)
  advance(17,{})
  assert.equal(p.vz,0)
  assert.equal(handling(p).spread,idle)
  assert.ok(before-p.z>.45&&before-p.z<.65)
})

test('time 100 m from rest on the flat diagonal lane through Switchyard',()=>{
  const s=createGame({mode:'tdm',teamSize:5,bots:false,seed:451,difficulty:'normal'},[{id:'pilot',name:'Pilot',team:0}])
  s.phase='playing'
  const angle=Math.PI/30,sn=Math.sin(angle),cs=Math.cos(angle)
  const start={x:-50*sn-2*cs,z:50*cs-2*sn}
  const cases:[Partial<Input>,number,number][]=[
    [{moveZ:1},1,33.5],
    [{moveX:1,sprint:true},1,41.83],
    [{moveZ:-1},1,46.47],
    [{moveZ:1,crouch:true},1,51.43],
    [{moveZ:1,walk:true},1,62.67],
    [{moveZ:1,sprint:true},1,16.9],
    [{moveZ:1,sprint:true},0,16.2]
  ]
  for(const [controls,slot,seconds] of cases){
    const p=Object.assign(structuredClone(s.players[0]),start,{slot})
    const input={...neutral(),...controls}
    input.yaw=angle-Math.atan2(input.moveX,input.moveZ)
    let ticks=0
    while(ticks*dt<65 && (p.x-start.x)*sn-(p.z-start.z)*cs<100){
      predict(s,p,input,dt)
      ticks++
    }
    assert.ok(Math.abs(ticks*dt-seconds)<dt,JSON.stringify({controls,slot,seconds:ticks*dt}))
    assert.ok(Math.abs((p.x-start.x)*cs+(p.z-start.z)*sn)<.01)
  }
})

test('quick crouch and stand preserve forward momentum through a brief W release on both peers',()=>{
  const {p,advance,s}=range(),local=structuredClone(p)
  const tick=(opts:Partial<Input>)=>{
    predict(s,local,{...neutral(),...opts},dt)
    advance(1,opts)
    for(const k of ['stanceShift','stance','vx','vz','x','z'] as const)assert.equal(local[k],p[k],k)
  }
  for(let i=0;i<30;i++)tick({moveZ:1})
  const running=-p.vz
  tick({crouch:true,moveZ:1,actions:['crouchPress']})
  assert.equal(p.stance,'crouch')
  for(let i=0;i<3;i++)tick({crouch:true,moveZ:1})
  const crouching=-p.vz
  assert.ok(crouching>2.5&&crouching<running)
  const z=p.z
  tick({actions:['crouchPress']})
  assert.equal(p.stance,'stand')
  tick({})
  tick({})
  const coasting=-p.vz
  assert.ok(coasting>1.75&&coasting<crouching)
  assert.ok(z-p.z>.19&&z-p.z<.3)
  tick({moveZ:1})
  assert.ok(-p.vz>coasting&&-p.vz<=running)
  tick({moveX:1})
  assert.ok(p.vx>0&&p.vz<0)
  for(let i=0;i<24;i++)tick({})
  assert.equal(p.vx,0)
  assert.equal(p.vz,0)
  assert.equal(p.stanceShift,undefined)
})

test('repeated crouch taps cannot create a launch from rest or exceed normal running speed',()=>{
  const {p,advance}=range()
  advance(2,{actions:['crouchPress']})
  assert.equal(p.vz,0)
  advance(1,{moveZ:1,crouch:true,actions:['crouchPress']})
  const first=-p.vz
  assert.ok(first>0&&first<.5)
  advance(1,{actions:['crouchPress']})
  assert.ok(-p.vz<=first)
  assert.equal(p.stance,'stand')
  for(let i=0;i<90;i++){
    advance(1,{moveZ:1,crouch:i%2===0,actions:['crouchPress']})
    assert.ok(-p.vz<=3)
  }
})

test('crouch momentum respects blocked paths and never locks jumping',()=>{
  const {p,advance}=range()
  Object.assign(p,{x:12.45,z:18,vx:3})
  advance(1,{yaw:Math.PI/2,moveZ:1,crouch:true,actions:['crouchPress']})
  advance(1,{yaw:Math.PI/2,actions:['crouchPress']})
  assert.equal(p.vx,0)
  assert.ok(p.x<12.55)
  advance(1,{actions:['jump']})
  assert.equal(p.motion,'air')
})

test('automatic fire builds kick and recovers after release',()=>{
  const {p,advance}=range()
  advance(1,{fire:true})
  const first=p.recoil
  advance(8,{fire:true})
  assert.ok(p.recoil>first)
  advance(45,{})
  assert.equal(p.recoil,0)
})

test('each new burst opens with two stronger vertical steps and resets after a pause',()=>{
  for(const aim of ['ads','shoulder','hip'] as const){
    const {p,advance}=range()
    p.aim=aim
    const first=handling(p)
    advance(1,{aim,fire:true})
    const second=handling(p)
    assert.equal(p.recoil,first.kick)
    advance(3,{aim,fire:true})
    const sustained=handling(p)
    assert.equal(p.chain,2)
    assert.ok(first.kick>second.kick&&second.kick>sustained.kick)
    advance(6,{aim,fire:true})
    assert.equal(handling(p).kick,sustained.kick)
    advance(11,{aim})
    assert.equal(p.chain,0)
    assert.deepEqual(handling(p),first)
    p.slots[p.slot]=weapon(p.slots[p.slot]!.id,['light'])
    assert.ok(handling(p).kick<first.kick)
    advance(1,{aim,fire:true})
    assert.equal(handling(p).kick,second.kick)
  }
})
