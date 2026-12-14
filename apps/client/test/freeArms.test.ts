import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame} from '@rift/game'
import {ViewModel,type Models} from '../src/scene/pilot.js'
import {strideLength} from '../src/scene/bodyMotion.js'

function fixture(hz:number,aspect=16/9){
  const p=createGame({mode:'training',bots:false,teamSize:1,difficulty:'normal',seed:1},[{id:'p',name:'One',team:0}]).players[0]
  Object.assign(p,{slot:0,yaw:0})
  const parts:Record<string,T.Mesh[]>={}
  const view=new ViewModel({
    get(key:string){
      const mesh=new T.Mesh()
      ;(parts[key]??=[]).push(mesh)
      return mesh
    },tailor(){},tool:()=>new T.Mesh(),cell:()=>null
  } as unknown as Models)
  const frame=(i:number)=>{
    view.render({clearDepth(){},render(){}},p,aspect,0,1/hz,i/hz)
    return parts.glove.map((g,k)=>({
      visible:g.visible,world:g.position.clone(),ndc:g.position.clone().project(view.camera),
      span:g.position.distanceTo(parts.arm[k].position)
    }))
  }
  return {p,frame}
}

test('hands follow a loop on a full stride, ease in and coast to rest on the same gait clock',()=>{
  for(const hz of [30,60,120]){
    const {p,frame}=fixture(hz)
    assert.ok(frame(0).every(g=>!g.visible))
    p.vz=-6.1
    const start=frame(1)
    assert.ok(start.every(g=>g.ndc.y<-.96))
    assert.deepEqual(frame(1),start)
    const cycle=Math.round(hz*strideLength(-p.vz,0,0)/-p.vz)
    const samples=Array.from({length:hz+cycle},(_,i)=>frame(i+2)).slice(-cycle)
    for(const k of [0,1]){
      let twiceArea=0
      for(const [i,pair] of samples.entries()){
        const a=pair[k],b=samples[(i+1)%cycle][k]
        assert.ok(a.visible&&a.span<.57)
        twiceArea+=a.world.y*b.world.z-b.world.y*a.world.z
      }
      assert.ok(Math.abs(twiceArea)>.003,'not a line retraced on the return swing')
    }
    p.vz=0
    const coast=frame(hz+cycle+2)
    assert.ok(coast.every(g=>g.visible))
    let stopped=coast
    for(let i=0;i<hz;i++)stopped=frame(hz+cycle+3+i)
    assert.ok(stopped.every(g=>!g.visible))
  }
})

test('successive hand clips share a guard, keep the sleeve connected and never alter the authoritative clock',()=>{
  for(const hz of [30,60,120])for(const aspect of [390/844,16/9]){
    const {p,frame}=fixture(hz,aspect)
    const duration=.42,ticks=Math.ceil(hz*duration)
    frame(0)
    let i=0
    for(const side of ['right','left','right'] as const){
      for(let k=0;k<ticks;k++){
        p.melee={id:'punch',side,duration,time:duration-k/hz}
        const before={...p.melee}
        const pair=frame(++i)
        assert.deepEqual(frame(i),pair)
        assert.deepEqual(p.melee,before)
        if(i>hz*.13)assert.ok(pair.every(g=>g.visible&&g.ndc.y> -1&&g.span<.58))
        if(k===Math.round(.39*duration*hz)){
          const lead=side==='left'?0:1
          assert.ok(pair[lead].world.z<pair[1-lead].world.z-.24)
        }
      }
      delete p.melee
      assert.ok(frame(++i).every(g=>g.visible&&g.ndc.y> -1))
    }
    for(let j=0;j<hz/2;j++)frame(++i)
    assert.ok(frame(++i).every(g=>!g.visible))
  }
})

test('a takeoff punch eases both gloves below the frame instead of dropping them before landing',()=>{
  for(const hz of [30,60,90])for(const aspect of [390/844,16/9]){
    const {frame,p}=fixture(hz,aspect)
    Object.assign(p,{motion:'air',jumping:true,vz:-5})
    const ticks=Math.ceil(.42*hz)
    for(let i=0;i<ticks;i++){
      p.melee={id:'punch',airborne:true,side:'left',duration:.42,time:.42-i/hz}
      frame(i)
    }
    delete p.melee
    const released=frame(ticks)
    assert.ok(released.every(g=>g.visible&&g.ndc.y> -1))
    let lower=released
    for(let i=1;i<=Math.round(.18*hz);i++)lower=frame(ticks+i)
    assert.ok(lower.every((g,i)=>g.ndc.y<released[i].ndc.y-.25))
    delete p.jumping
    assert.ok(frame(ticks+Math.round(.18*hz)+1).every(g=>!g.visible))
  }
})

test('a new view or a cancelled pose cannot inherit the old guard',()=>{
  const {frame,p}=fixture(60)
  let tick=0
  for(const reset of ['observer','wall','gap']){
    p.melee={id:'punch',duration:.42,time:.24,side:'left'}
    for(let i=0;i<10;i++)frame(++tick)
    delete p.melee
    if(reset==='observer')p.id='new'
    if(reset==='gap')tick+=60
    if(reset==='wall')p.wallPose=1
    assert.ok(frame(++tick).every(g=>!g.visible))
    delete p.wallPose
  }
})
