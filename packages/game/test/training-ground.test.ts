import assert from 'node:assert/strict'
import test from 'node:test'
import {applyDelta,canSee,createGame,ground,makeDelta,MAX_AIR,neutral,predict,roadDistance,stationId,step,submerged,world,
  type Input,type Mode} from '../src/index.js'
import {clear,obstructed} from '../src/collision.js'
import {ride} from '../src/movement.js'

const dt=1/30
const practice=(id:string):Input=>({...neutral(),commands:[{op:'practice',id}]})
function session(mode:Mode='training',peer=false){
  const players=[{id:'p',name:'Pilot',team:0}]
  if(peer)players.push({id:'q',name:'Peer',team:1})
  const s=createGame({mode,teamSize:1,seed:21,bots:false,difficulty:'normal'},players)
  const tick=(input:Partial<Input>={},frames=1)=>{
    for(let k=0;k<frames;k++)step(s,{p:{...neutral(),...input}},dt)
  }
  return {s,p:s.players[0],tick}
}

test('training stations have dry, unobstructed arrivals and do not change the starting kit',()=>{
  const {s,p,tick}=session(),map=world('training')
  assert.ok(map.radius>=120)
  assert.equal(p.hp,100)
  const kit=structuredClone(p.slots),bag={...p.bag}
  const ids=map.places.map(v=>stationId(v.name))
  for(const id of ['range','garage','vaults','long-range','parkour','airstrip','circuit','lagoon','drop-zone'])
    assert.ok(ids.includes(id),id)
  assert.equal(new Set(ids).size,ids.length)
  for(const [n,{x,z,name}] of map.places.entries()){
    tick(practice('station:'+ids[n]))
    assert.ok(Math.hypot(p.x-x,p.z-z)<3,name)
    assert.equal(p.motion,'ground')
    assert.ok(p.y>0 && clear(s,p.x,p.y,p.z,1.82),name)
    assert.equal(p.y,ground('training',p.x,p.z))
  }
  assert.deepEqual(p.slots,kit)
  assert.deepEqual(p.bag,bag)
})

test('travel is authoritative, avoids occupied pads and rejects unknown destinations or busy players',()=>{
  const {s,p,tick}=session(),start={x:p.x,z:p.z}
  const request=practice('station:long-range')
  const copy=structuredClone(p)
  predict(s,copy,request,dt)
  assert.deepEqual({x:copy.x,z:copy.z},start)
  tick(practice('station:65,99'))
  assert.deepEqual({x:p.x,z:p.z},start)
  p.task={kind:'switch',duration:1,time:1}
  tick(request)
  assert.deepEqual({x:p.x,z:p.z},start)
  p.task=null
  const pad=world('training').places.find(v=>v.name==='Long Range')!
  const c=s.cars[0]
  Object.assign(c,{x:pad.x,z:pad.z,y:ground('training',pad.x,pad.z)})
  const before=structuredClone(s)
  tick(request)
  assert.ok(Math.hypot(p.x-pad.x,p.z-pad.z)<3&&clear(s,p.x,p.y,p.z,1.82))
  const online=applyDelta(before,JSON.parse(JSON.stringify(makeDelta(before,s))))
  assert.equal(online.players[0].x,p.x)
  assert.equal(online.players[0].z,p.z)
  assert.ok(ride(s,p,c,0))
  tick(practice('drop-course'))
  assert.equal(p.car,c.id)
  assert.equal(p.motion,'drive')
})

test('training shortcuts never move players in a regular match',()=>{
  for(const mode of ['tdm','ffa','br'] as const){
    const {s,p,tick}=session(mode,true)
    s.phase='playing'
    s.time=0
    const y=ground(mode==='br'?'br':'tdm',0,9)
    Object.assign(p,{motion:'ground',x:0,z:9,y})
    tick(practice('station:long-range'))
    tick(practice('drop-course'))
    assert.equal(p.motion,'ground',mode)
    assert.deepEqual([p.x,p.z],[0,9],mode)
  }
})

test('drop course allows manual and automatic canopy, steering and a safe landing',()=>{
  for(const manual of [false,true]){
    const {s,p,tick}=session()
    tick(practice('drop-course'))
    const x=p.x,z=p.z
    assert.equal(s.players[0].motion,'fall')
    assert.ok(p.y>ground('training',x,z)+60)
    tick(practice('station:range'))
    assert.equal(s.players[0].motion,'fall')
    if(manual){
      tick({actions:['interact']})
      assert.equal(s.players[0].motion,'chute')
    }
    let opened=false
    for(let n=0;n<650;n++){
      tick({moveX:n<(manual?30:12)?1:0})
      if(p.motion==='chute')opened=true
      if(p.motion==='ground')break
    }
    assert.ok(opened)
    assert.equal(p.motion,'ground')
    assert.ok(p.x>x+1)
    assert.equal(p.hp,100)
    assert.equal(s.events.filter(e=>e.kind==='land'&&e.owner===p.id).length,1)
  }
})

test('the parkour course can be completed by walking, vaulting and climbing from the arrival pad',()=>{
  const {s,p,tick}=session()
  tick(practice('station:parkour'))
  for(const z of [10,4,-2,-8]){
    for(let n=0;n<90&&p.z>z+1;n++)tick({moveZ:1})
    tick({moveZ:1,actions:['vault']})
    assert.equal(s.players[0].motion,'vault')
    assert.equal(p.task?.kind,z>0?'vault':'climb')
    tick({},32)
    assert.ok(p.z<z&&p.motion==='ground')
  }
})

test('the low tunnels leave room for crouching then crawling, but not standing',()=>{
  const {s,p,tick}=session()
  tick(practice('station:parkour'))
  for(let n=0;n<120&&p.x<-52.5;n++)tick({moveX:1})
  for(const [z,prone] of [[5,false],[-7,true]] as const){
    for(let n=0;n<400&&p.z>z;n++)tick({moveZ:1,crouch:!prone,prone})
    assert.ok(Math.abs(p.z-z)<.1)
    tick() // Releasing the key cannot stand the player up inside the tunnel.
    assert.equal(p.stance,prone?'prone':'crouch')
  }
  tick({moveZ:1,prone:true},60)
  tick()
  assert.equal(s.players[0].stance,'stand')
})

test('the full driving circuit has continuous road and vehicle clearance through all four bends',()=>{
  const {s}=session()
  const car=s.cars[0]
  for(let quadrant=0;quadrant<4;quadrant++){
    const angle=quadrant*Math.PI/2,sn=Math.sin(angle),cs=Math.cos(angle)
    const checkpoint=(u:number,v:number,turn=0)=>{
      const x=u*cs-v*sn,z=u*sn+v*cs,y=ground('training',x,z)
      assert.ok(y>0&&roadDistance('training',x,z)<.1)
      assert.ok(!obstructed(s,{...car,x,y,z,yaw:angle+turn}))
    }
    for(let z=74;z>=-74;z-=2)checkpoint(-96,z)
    for(let i=1;i<=18;i++){
      const turn=i*Math.PI/36
      checkpoint(-74-22*Math.cos(turn),-74-22*Math.sin(turn),turn)
    }
  }
})

test('training: the long lanes alternate fixed and moving targets and retain clear sight after respawn',()=>{
  for(const peer of [false,true]){
    const {s,p,tick}=session('training',peer)
    tick(practice('station:long-range'))
    const long=s.players.filter(v=>v.bot&&v.x>40)
    assert.deepEqual(long.map(v=>p.z-v.z),[25,50,75,100])
    const initial=long.map(v=>v.x)
    const travel=long.map(()=>0)
    for(let n=0;n<100;n++){
      if(n===30)Object.assign(long[1],{alive:false,respawn:.01})
      tick()
      for(const [k,target] of long.entries()){
        assert.ok(target.alive&&clear(s,target.x,target.y,target.z,1.82))
        assert.ok(canSee(s,p,target))
        travel[k]=Math.max(travel[k],Math.abs(target.x-initial[k]))
      }
    }
    assert.deepEqual(travel.map(v=>v>1),[false,true,false,true])
    assert.ok(travel.every(v=>v<=5))
  }
})

test('walking south from spawn reaches the lagoon; players can dive, recover and board the practice boat',()=>{
  const {s,p,tick}=session()
  const boat=s.cars.find(c=>c.kind==='boat')!
  assert.ok(boat&&!obstructed(s,boat))
  for(let k=0;k<300&&p.z<boat.z;k++)tick({moveZ:1,sprint:true,yaw:Math.PI})
  assert.equal(p.motion,'swim')
  tick({dive:true},30)
  assert.ok(submerged(p)&&p.air!<MAX_AIR)
  tick({actions:['jump']},45)
  assert.ok(!submerged(p)&&p.air===MAX_AIR)
  for(let n=0;n<100&&p.x<boat.x-2.4;n++)tick({moveZ:1,yaw:Math.PI/2})
  tick({actions:['interact']})
  assert.equal(p.car,boat.id)
  const x=boat.x
  tick({moveZ:1},25)
  assert.ok(boat.x>x+1)
})

test('coastal range extends the playable island, retaining all nine original station numbers',()=>{
  const map=world('training')
  assert.equal(map.radius,240)
  assert.deepEqual(map.places.slice(0,9).map(p=>p.name),
    ['Range','Vaults','Garage','Airstrip','Circuit','Parkour','Long Range','Lagoon','Drop Zone'])
  for(const name of ['Coastal Range','Audio House','Duel Hall'])assert.ok(map.places.some(p=>p.name===name))
  for(let z=-137;z<=-85;z++)assert.equal(ground('training',145,z),3.5)
  for(const sign of [-1,1]){
    assert.ok(ground('training',sign*220,0)>0&&ground('training',sign*240,0)<0)
    assert.ok(ground('training',0,sign*160)>0&&ground('training',0,sign*180)<0)
  }
})

test('new lanes run 150 / 200 / 300 m and stay visible and clear after a target resets',()=>{
  for(const peer of [false,true]){
    const {s,p,tick}=session('training',peer)
    tick(practice('station:coastal-range'))
    assert.deepEqual([p.x,p.z],[-165,150])
    const targets=s.players.filter(v=>v.bot&&v.x<-140)
    assert.deepEqual(targets.map(v=>p.z-v.z),[150,200,300])
    const initial=targets.map(v=>v.x)
    for(let frame=0;frame<110;frame++){
      if(frame===25)Object.assign(targets[2],{alive:false,respawn:.01})
      tick()
      for(const [i,target] of targets.entries()){
        assert.ok(target.alive&&clear(s,target.x,target.y,target.z,1.82))
        assert.ok(canSee(s,p,target))
        assert.ok(Math.abs(initial[i]-target.x)<=5)
      }
    }
  }
})
