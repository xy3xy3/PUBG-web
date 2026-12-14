import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,neutral,predict,world} from '../src/index.js'

// A continuous walk catches a blocked last tread, a full-width invisible
// floor above a staircase, and gates that have no actual outside approach.
function walker(x:number,z:number){
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:1,teamSize:1,difficulty:'normal'},
    [{id:'guest',name:'Guest',team:0}])
  const p=s.players[0],y=ground('sanhok',x,z)
  s.phase='playing'
  Object.assign(p,{x,y,z,vx:0,vy:0,vz:0,motion:'ground'})
  return (x:number,z:number,level:number)=>{
    const ticks=40+Math.ceil(25*Math.hypot(x-p.x,z-p.z))
    for(let n=0;n<ticks&&Math.hypot(x-p.x,z-p.z)>.12;n++)
      predict(s,p,{...neutral(),walk:true,moveZ:1,yaw:Math.atan2(x-p.x,p.z-z)},1/30)
    assert.ok(Math.hypot(x-p.x,z-p.z)<.15&&Math.abs(p.y-y-level*3.25)<.01&&p.motion==='ground',
      'blocked en route to '+[x,z,level]+' at '+[p.x,p.z,p.y])
  }
}

test('Ember Yard: courtyard entrance, switchback stair and rooftop are connected both ways',()=>{
  const go=walker(-18,0)
  go(-38,0,0);go(-38,-5,0);go(-44.25,-5,0)
  go(-44.25,5,1);go(-41.75,5,1);go(-41.75,-4.8,2)
  go(-40.2,-4.8,2);go(-40.2,0,2);go(-33,0,2)
  go(-40.2,0,2);go(-40.2,-4.8,2);go(-41.75,-4.8,2)
  go(-41.75,5,1);go(-44.25,5,1);go(-44.25,-5,0)
  go(-38,-5,0);go(-38,0,0);go(-18,0,0)
})

test('Ember Yard: walk one outside stair, cross the upper concourse and descend the other',()=>{
  const go=walker(-31,-18.35)
  go(-20.5,-18.35,1);go(-20.5,-13,1);go(-26,-13,1)
  go(-26,13,1);go(-20.5,13,1);go(-20.5,18.35,1);go(-31,18.35,0)
})

test('Ember Yard: climb each wing from outside, loop around its open roof stair and walk back down',()=>{
  for(const side of [-1,1]){
    const go=walker(-31,side*18.35)
    go(-20.5,side*18.35,1);go(-20.5,side*13,1);go(-11,side*13,2)
    go(-11,side*10.5,2);go(-21,side*10.5,2)
    go(-21,side*15.5,2);go(-11,side*15.5,2)
    go(-11,side*13,2);go(-20.5,side*13,1)
    go(-20.5,side*18.35,1);go(-31,side*18.35,0)
  }
})

test('Ember Yard: both flanking bays are open at ground level and allow a drop from upstairs',()=>{
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:1,teamSize:1,difficulty:'normal'},
    [{id:'guest',name:'Guest',team:0}])
  const p=s.players[0],y=ground('sanhok',-24,0)
  s.phase='playing'
  for(const z of [-5.5,5.5])for(const [level,dir] of [[0,-1],[0,1],[1,1]]){
    const yaw=dir*Math.PI/2
    Object.assign(p,{x:-24-dir*1.15,y:y+level*3.25,z,yaw,motion:'ground',stance:'stand',vx:0,vy:0,vz:0,task:null})
    predict(s,p,{...neutral(),yaw,moveZ:1,actions:['vault']},1/30)
    assert.equal(p.motion,'vault')
    for(let i=0;i<55;i++)predict(s,p,{...neutral(),yaw},1/30)
    assert.equal(p.motion,'ground')
    assert.ok((p.x+24)*dir>.45&&Math.abs(p.y-y)<.01)
  }
})

test('Ember Yard: both hooked end rooms open onto the inner court and the outer yard',()=>{
  for(const side of [-1,1]){
    const go=walker(-18,4*side)
    go(-18,13*side,0);go(-16.5,13*side,0);go(-16.5,19.5*side,0);go(-6,19.5*side,0)
  }
})

test('Classic Bootcamp: radio tower marks the yard without closing the central approach',()=>{
  const map=world('sanhok')
  const poles=map.boxes.filter(b=>b.kind==='poi-mast-leg'||b.kind==='poi-mast-anchor')
  assert.equal(poles.length,4)
  assert.equal(poles.filter(b=>b.kind==='poi-mast-anchor').length,1)
  assert.ok(poles.every(b=>b.h>=16&&b.w<.25))
  const go=walker(-3,0)
  go(-38,0,0);go(-3,0,0)
})
