import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture,canSee,createGame,eye,neutral,predict,previewMotion,standingSill,step,trace,windowOpening,
  type Box,type Building,type Config,type Input,type Player} from '../src/index.js'
import {clear,floor,height} from '../src/collision.js'

const dt=1/30
function room(mode:Config['mode']='br',arena?:Config['arena']){
  const s=createGame({mode,arena,bots:false,seed:73,difficulty:'normal',teamSize:1},
    [{id:'host',name:'Host',team:0},{id:'other',name:'Other',team:1}])
  s.phase='playing'
  s.time=0
  return s
}
function approach(p:Player,home:Building,sill:Box,side:number,distance:number){
  const axis=sill.w>sill.d?'z':'x'
  const normal=Math.sign(sill[axis]-home[axis])*side
  const yaw=axis==='x'?-Math.PI/2*normal:normal===1?0:Math.PI
  Object.assign(p,{x:sill.x,y:sill.y,z:sill.z,vx:0,vy:0,vz:0,yaw,lean:0,sprint:false,
    motion:'ground',stance:'stand',task:null,mantle:undefined,slot:0})
  p[axis]+=normal*distance
  return {yaw,offset:()=>normal*(p[axis]-sill[axis])}
}
const homes=architecture('br')
const cottage=homes.find(b=>b.home==='cottage')!
function facade(b:Building,low:boolean,level=0){
  return b.parts.find(v=>v.kind==='sill'&&standingSill(v)===low&&v.y===b.y+b.h*level&&
    v.z===b.z+b.d/2*b.front)!
}

test('only BR has the three residential / industrial profiles and walkable roof pitches',()=>{
  const s=room()
  assert.deepEqual(new Set(homes.map(b=>b.home)),new Set(['cottage','townhouse','warehouse']))
  for(const b of homes){
    const roof=b.parts.find(part=>part.kind==='roof')!
    const slope=b.parts.filter(part=>part.kind==='roofSlope')
    if(b.home==='warehouse'||b.levels>2){assert.equal(slope.length,0);continue}
    assert.equal(slope.length,9)
    const top=slope.at(-1)!
    assert.equal(floor(s,b.x,b.z,90),top.y+top.h)
    assert.ok(clear(s,b.x,top.y+top.h,b.z,1.82))
    const p=s.players[0]
    Object.assign(p,{x:roof.x,y:slope[0].y+slope[0].h,z:roof.z+roof.d/2-.10,vx:0,vy:0,vz:0,motion:'ground'})
    for(let n=0;n<110&&p.z>b.z;n++)predict(s,p,{...neutral(),moveZ:1},dt)
    assert.ok(p.z<=b.z&&Math.abs(p.y-(top.y+top.h))<.001)
  }
  for(const mode of ['training','tdm','foundry'] as const){
    for(const b of architecture(mode)){
      assert.equal(b.home,undefined)
      for(const sill of b.parts.filter(v=>v.kind==='sill'))assert.ok(Math.abs(windowOpening(sill)-1.67)<.001)
    }
  }
})

test('each BR opening permits a full-body crossing; all low sills also support a separate jump',()=>{
  const s=room(),p=s.players[0]
  for(const b of homes){
    for(const sill of b.parts.filter(v=>v.kind==='sill')){
      for(const side of sill.y>b.y?[-1]:[-1,1]){
        const {yaw,offset}=approach(p,b,sill,side,1.15)
        const tick=(i:Partial<Input>={})=>predict(s,p,{...neutral(),yaw,...i},dt)
        assert.ok(clear(s,p.x,p.y,p.z,height(p)),sill.id)
        tick({actions:['jump','vault'],moveZ:1})
        assert.equal(p.motion,'vault',sill.id)
        for(let j=0;j<20&&p.mantle;j++){
          assert.ok(clear(s,p.x,p.y,p.z,height(p)),sill.id)
          tick()
        }
        assert.ok(offset()<-.45,sill.id)
        assert.equal(p.motion,sill.y>b.y?'air':'ground')
        assert.ok(Math.abs(p.y-sill.y)<.001)
        if(!standingSill(sill))continue
        approach(p,b,sill,side,.78)
        tick({actions:['jump','vault']})
        assert.equal(p.motion,'air')
        for(let n=0;n<36;n++)tick({moveZ:n<14?1:0})
        assert.equal(p.motion,'ground')
        assert.ok(Math.abs(p.y-(sill.y+sill.h))<.001,sill.id)
        assert.ok(clear(s,p.x,p.y,p.z,1.82))
      }
    }
  }
})

test('shared binding, split jump and split vault agree in simulation, ACK replay and render preview',()=>{
  for(const {actions,forward,vault} of [
    {actions:['jump','vault'],forward:false,vault:false},
    {actions:['jump'],forward:true,vault:false},
    {actions:['vault'],forward:false,vault:true},
    {actions:['jump','vault'],forward:true,vault:true}
  ] as const){
    const s=room(),p=s.players[0],sill=facade(cottage,true)
    const {yaw,offset}=approach(p,cottage,sill,1,.78)
    const q=structuredClone(p)
    const pose=({x,y,z,vy,motion,lean,stance}:Player)=>({x,y,z,vy,motion,lean,stance})
    for(let n=0;n<40;n++){
      const i:Input={...neutral(),yaw,moveZ:(n===0?forward:!vault&&n<14)?1:0,actions:n===0?[...actions]:[]}
      const preview=n&&previewMotion(s,p,i,dt).actor
      predict(s,q,i,dt)
      step(s,{host:i},dt)
      assert.deepEqual(pose(p),pose(q))
      if(preview)assert.deepEqual(pose(p),pose(preview))
      if(!n)assert.equal(p.motion,vault?'vault':'air')
    }
    assert.equal(p.motion,'ground')
    if(vault)assert.ok(offset()<-.45)
    else assert.ok(Math.abs(p.y-sill.y-sill.h)<.001)
  }
})

test('stance and leaning use the physical opening in both sight directions; solid jambs still block',()=>{
  const s=room(),[p,observer]=s.players
  for(const low of [false,true])for(const crouch of [false,true])for(const lean of [-1,0,1]){
    const sill=facade(cottage,low)
    const {yaw}=approach(p,cottage,sill,-1,.72)
    approach(observer,cottage,sill,1,4)
    for(let n=0;n<6;n++)predict(s,p,{...neutral(),yaw,crouch,lean},dt)
    assert.equal(p.lean,lean)
    assert.equal(canSee(s,observer,p),low||!crouch)
    assert.equal(canSee(s,p,observer),low||!crouch)
    const o=eye(p),t=eye(observer),direct=Math.hypot(o.x-t.x,o.y-t.y,o.z-t.z)
    assert.equal(trace(s,o,t)>direct-.001,low||!crouch)
  }
  const sill=facade(cottage,true)
  const {yaw}=approach(p,cottage,sill,-1,.80)
  p.x+=sill.w/2-.1
  predict(s,p,{...neutral(),yaw,moveZ:1,actions:['vault']},dt)
  assert.equal(p.motion,'ground')
  assert.equal(p.mantle,undefined)

  // The regular sweep samples both miss this far corner. A shallow
  // 30-degree crossing would intersect the jamb for one rendered frame.
  const house=homes.find(b=>b.home==='townhouse'&&b.front===1&&b.w===14)!
  const high=facade(house,false)
  const start=approach(p,house,high,-1,.57)
  p.x-=high.w*.2
  predict(s,p,{...neutral(),yaw:start.yaw+Math.PI/6,moveZ:1,actions:['vault']},dt)
  assert.equal(p.motion,'ground')
  assert.equal(p.mantle,undefined)
})

test('a timed independent jump can balance on a practice sill, retreat or continue through',()=>{
  for(const side of [-1,1])for(const exit of [-1,1]){
    const s=room('training'),p=s.players[0],b=architecture('training')[0]
    const sill=facade(b,false)
    const {yaw,offset}=approach(p,b,sill,side,.78)
    const q=structuredClone(p)
    const pose=({x,y,z,vx,vy,vz,motion,stance}:Player)=>({x,y,z,vx,vy,vz,motion,stance})
    for(let n=0;n<75;n++){
      const i:Input={...neutral(),yaw,moveZ:n<14?1:n<30?0:exit,actions:n?[]:['jump']}
      const preview=n&&previewMotion(s,p,i,dt).actor
      predict(s,q,i,dt)
      step(s,{host:i},dt)
      assert.deepEqual(pose(p),pose(q))
      if(preview)assert.deepEqual(pose(p),pose(preview))
      assert.ok(clear(s,p.x,p.y,p.z,height(p)))
      assert.equal(p.mantle,undefined)
      if(n===29){
        assert.equal(p.motion,'ground')
        assert.equal(p.stance,'crouch')
        assert.ok(Math.abs(p.y-sill.y-sill.h)<.001)
      }
    }
    assert.ok(offset()*exit<-.5)
    assert.equal(p.stance,'stand')
    assert.equal(p.motion,'ground')
  }
})

test('practice and arena sills respect jump timing, lintels, jambs and separate vault input',()=>{
  for(const id of ['training','tdm','foundry'] as const){
    const s=id==='foundry'?room('ffa','foundry'):room(id)
    const p=s.players[0],b=architecture(id)[0]
    // The left pair has a clear run-up on both sides (facade and side wall).
    const pair=b.parts.filter(a=>a.kind==='sill'&&a.y===b.y&&a.x<b.x)
    assert.equal(pair.length,2)
    for(const sill of pair){
      for(const side of [-1,1])for(const what of ['jump','early','jamb','shared','vault'] as const){
        const label=[id,sill.id,side,what].join(' ')
        const {yaw,offset}=approach(p,b,sill,side,what==='early'?2.4:.85)
        if(what==='jamb'){
          if(sill.w>sill.d)p.x+=sill.w/2-.10
          else p.z+=sill.d/2-.10
        }
        const actions:Input['actions']=what==='shared'?['jump','vault']:what==='vault'?['vault']:['jump']
        const vault=what==='shared'||what==='vault'
        for(let n=0;n<40;n++){
          predict(s,p,{...neutral(),yaw,actions:n?[]:actions,moveZ:what==='vault'||n>27?0:1},dt)
          if(!n)assert.equal(p.motion,vault?'vault':'air',label)
          if(!vault)assert.equal(p.mantle,undefined)
          assert.ok(clear(s,p.x,p.y,p.z,height(p)),sill.id)
        }
        assert.ok(what==='early'||what==='jamb'?offset()>.45:offset()<-.45,label)
      }
    }
  }
})
