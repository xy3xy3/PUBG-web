import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,eye,isBrMap,ground,terrainHeight,world,type Box,type MapId} from '../src/index.js'
import {beam,canSee,clear,floor,hitCar,solids,trace} from '../src/collision.js'

function room(map:MapId){
  return createGame({mode:isBrMap(map)?'br':map==='foundry'?'tdm':map,
    brMap:isBrMap(map)?map:undefined,arena:map==='foundry'?'foundry':undefined,
    bots:false,difficulty:'normal',seed:42,teamSize:1},[
      {id:'observer',name:'A',team:0},{id:'subject',name:'B',team:1}])
}

test('broad phase returns the same first-cell order, including negative seams and long crossings',()=>{
  const s=room('br'),map=world('br')
  const order=(n:number)=>Math.floor(n/10)
  for(const [x,z,r,d] of [[0,0,65,54],[0,0,0,0],[-20,10,10,10],[-190,-188,35,20],
    [129,168,38,6],[130,170,.32,.32],[175,-201,21,33]]){
    const first=(b:Box)=>Math.max(order(x-r),order(b.x-b.w/2))*1024+
      Math.max(order(z-d),order(b.z-b.d/2))
    const expected=map.boxes.filter(b=>Math.abs(b.x-x)<=r+b.w/2&&Math.abs(b.z-z)<=d+b.d/2)
      .sort((a,b)=>first(a)-first(b))
    const actual=solids(s,x,z,r,d)
    assert.deepEqual(actual.map(b=>b.id),expected.map(b=>b.id))
    assert.equal(new Set(actual).size,actual.length)
    actual.reverse()
    assert.deepEqual(solids(s,x,z,r,d).map(b=>b.id),expected.map(b=>b.id))
  }
})

test('column clearance and support agree with explicit solids; open doors remain room-specific',()=>{
  for(const map of ['br','sanhok','training','tdm','foundry'] as const){
    const s=room(map),other=room(map)
    s.cars=[];other.cars=[]
    for(const b of world(map).boxes.filter(b=>['door','sill','deck','roofSlope','bridge','gantry'].includes(b.kind))){
      const {x,z,y}=b,r=.32
      if(b.kind==='door'){
        s.doors[b.id]=true
        assert.ok(!solids(s,x,z,r).includes(b))
        assert.ok(solids(other,x,z,r).includes(b))
        assert.equal(clear(other,x,y,z,1.82,r),false)
      }
      const candidates=solids(s,x,z,r)
      for(const pos of [y,y+b.h-.0012,y+b.h]){
        const top=candidates.reduce((best,part)=>part.y+part.h<=pos+.001?
          Math.max(best,part.y+part.h):best,terrainHeight(s,x,z))
        assert.equal(floor(s,x,z,pos,r),top)
        assert.equal(clear(s,x,pos,z,1.82,r),!candidates.some(part=>pos+1.82>part.y&&pos<part.y+part.h-.001))
      }
    }
  }
})

test('vehicle sight broad phase agrees with all live hulls when vehicles move, tilt and roll',()=>{
  const s=room('br'),[a,b]=s.players
  const y=ground('br',0,0)
  Object.assign(a,{x:0,y,z:4,stance:'stand',motion:'ground'})
  Object.assign(b,{x:0,y,z:-4,stance:'stand',motion:'ground'})
  const vehicle=s.cars[0],start=eye(a),end=eye(b)
  assert.equal(trace(s,start,end),8)
  let visible=0,blocked=0
  for(let n=0;n<100;n++){
    Object.assign(vehicle,{x:Math.sin(n*.22)*5,y,z:Math.sin(n*.91)*6,
      yaw:n*.51,pitch:Math.sin(n)*.85,roll:Math.cos(n)*.5,flip:n*.22})
    const ray=beam(start,end)
    const expected=!s.cars.some(c=>hitCar(ray,c)<8)
    assert.equal(canSee(s,a,b),expected)
    if(expected)visible++
    else blocked++
  }
  assert.ok(visible&&blocked)
})
