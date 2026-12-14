import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,clearanceStance,createGame,makeDelta,neutral,predict,previewMotion,stanceBlend,STANCE_SECONDS,step,
  type Player} from '../src/index.js'
import {ride} from '../src/movement.js'

const poses=['stand','crouch','prone'] as const
type Pose=Player['stance']
const request=(pose:Pose)=>({...neutral(),crouch:pose==='crouch',prone:pose==='prone'})
const dt=1/30
function fixture(){
  const s=createGame({mode:'training',teamSize:1,seed:33,bots:false,difficulty:'normal'},[{id:'p',name:'P',team:0}])
  const tick=(to:Pose)=>step(s,{p:request(to)},dt)
  return {s,p:s.players[0],tick}
}

test('all six stance changes use elapsed seconds, not frame counts or repeated input edges',()=>{
  const {s,p}=fixture()
  for(const from of poses)for(const to of poses){
    if(from===to)continue
    const input=request(to)
    const reference:number[]=[]
    for(const hz of [30,60,120]){
      const actor={...p,stance:from}
      const seconds=STANCE_SECONDS[from][to]
      let last=0
      for(let n=1;n<=2*hz;n++){
        predict(s,actor,input,1/hz)
        assert.equal(actor.stance,to) // authoritative clearance and stance are immediate
        const mix=stanceBlend(actor)
        assert.ok(Math.abs(mix.stand+mix.crouch+mix.prone-1)<1e-6)
        assert.ok(mix[to]>=last-1e-6&&mix[to]<=1&&mix[from]>=0)
        if(n===1){
          assert.ok(actor.stanceTransition&&mix[to]<1)
          assert.equal(actor.stanceTransition.duration,seconds)
        }
        if(n%(hz/30)===0){
          const idx=n/(hz/30)-1
          if(hz===30)reference.push(mix[to])
          else assert.ok(Math.abs(mix[to]-reference[idx])<1e-6,from+' to '+to+' @ '+hz)
        }
        if(!actor.stanceTransition){
          assert.equal(mix[to],1)
          assert.ok(Math.abs(n/hz-seconds)<1/hz+1e-6)
          break
        }
        last=mix[to]
      }
      assert.equal(actor.stanceTransition,undefined)
    }
  }
})

test('reversing and chaining poses starts from the visible blend; previews and deltas agree with authority',()=>{
  const {s,p,tick}=fixture()
  const local=structuredClone(p)
  let remote=structuredClone(s)
  for(const [to,count] of [['crouch',2],['stand',1],['prone',4],['crouch',2],['stand',60]] as const){
    for(let n=0;n<count;n++){
      const before=structuredClone(p)
      const preview=previewMotion(s,p,request(to),dt)
      assert.deepEqual(p,before)
      predict(s,local,request(to),dt)
      tick(to)
      remote=applyDelta(remote,JSON.parse(JSON.stringify(makeDelta(remote,s))))
      for(const peer of [preview.actor,local,remote.players[0]]){
        assert.equal(peer.stance,p.stance)
        assert.deepEqual(peer.stanceTransition,p.stanceTransition)
      }
      if(!n){
        const mix=stanceBlend(before)
        assert.ok(p.stanceTransition)
        assert.ok(Math.abs(p.stanceTransition.crouch-mix.crouch)<1e-6)
        assert.ok(Math.abs(p.stanceTransition.prone-mix.prone)<1e-6)
      }
    }
  }
  assert.equal(p.stanceTransition,undefined)
  assert.equal(remote.players[0].stanceTransition,undefined)
})

test('blocked rises under the two practice tunnels never begin a visual stand-up',()=>{
  for(const [stance,z] of [['prone',-7],['crouch',5]] as const){
    const {p,tick}=fixture()
    Object.assign(p,{x:-52,z,stance})
    for(let n=0;n<10;n++)tick('stand')
    assert.equal(p.stance,stance)
    assert.equal(p.stanceTransition,undefined)
    assert.equal(stanceBlend(p)[stance],1)
  }
})

test('a moving player folds before the low lintel even when switching stance at the very last step',()=>{
  for(const [to,z,ceiling] of [['crouch',5,1.47],['prone',-7,.88]] as const)for(const vz of [-3,-6]){
    const {s,p}=fixture()
    Object.assign(p,{x:-52,z:z+1.58,vz})
    const input={...request(to),moveZ:1}
    step(s,{p:input},dt)
    assert.ok(stanceBlend(p)[to]<.5) // not enough time to settle in open space
    assert.equal(clearanceStance(s,p)[to],1)
    assert.deepEqual(clearanceStance(s,{...p,z:z+4}),stanceBlend(p))
    for(let n=0;n<130&&p.z>=z-1.57;n++){
      const mix=clearanceStance(s,p)
      assert.ok(mix.stand*1.82+mix.crouch*1.26+mix.prone*.65<=ceiling)
      step(s,{p:input},dt)
    }
    assert.ok(p.z<z-1.57)
  }
})

test('a guard that folds to prone does not briefly raise the head under the taller tunnel',()=>{
  const {s,p,tick}=fixture()
  Object.assign(p,{x:-52,z:5})
  for(let n=0;n<22;n++){
    tick('prone')
    assert.ok(clearanceStance(s,p).prone>.98,'folded pose must not rebound under the lintel')
  }
  // A delayed render can still interpolate old frames after the server has
  // removed the transition from its latest authoritative player.
  p.stanceVisual={crouch:0,prone:.6}
  assert.equal(p.stanceTransition,undefined)
  assert.equal(clearanceStance(s,p).prone,1)
})

test('a board, water entry, training transfer or respawn cannot retain a ground transition',()=>{
  for(const action of ['board','swim','transfer','respawn']){
    const {s,p,tick}=fixture()
    tick('prone')
    assert.ok(p.stanceTransition)
    if(action==='board'){
      assert.ok(ride(s,p,s.cars[0],0))
      assert.equal(p.motion,'drive')
    }else if(action==='swim'){
      Object.assign(p,{x:0,z:59,y:-1.22})
      tick('prone')
      assert.equal(p.motion,'swim')
    }else if(action==='transfer'){
      step(s,{p:{...neutral(),commands:[{op:'practice',id:'station:parkour'}]}},dt)
      assert.ok(p.x<-50)
    }else{
      Object.assign(p,{alive:false,respawn:.01})
      tick('stand')
      assert.ok(p.alive)
    }
    assert.equal(p.stance,'stand',action)
    assert.equal(p.stanceTransition,undefined,action)
  }
})
