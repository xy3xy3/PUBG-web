import test,{type TestContext} from 'node:test'
import assert from 'node:assert/strict'
import {adoptExteriorGrid,exteriorReady} from '@rift/game/exterior-elevation'
import {prepareExterior} from '../src/exteriorPrepare.js'

class WorkerStub {
  static latest:WorkerStub
  onmessage!:(event:{data:unknown})=>void
  onmessageerror!:()=>void
  map=''
  terminated=0
  constructor(){WorkerStub.latest=this}
  postMessage(map:string){this.map=map}
  terminate(){this.terminated++}
}

function restoreWorkerAfter(t:TestContext){
  const original=Object.getOwnPropertyDescriptor(globalThis,'Worker')
  t.after(()=>{
    if(original)Object.defineProperty(globalThis,'Worker',original)
    else Reflect.deleteProperty(globalThis,'Worker')
  })
}

test('preview cancellation tears down its worker and ignores a queued reply',async t=>{
  restoreWorkerAfter(t)
  Object.defineProperty(globalThis,'Worker',{value:WorkerStub,configurable:true})
  const controller=new AbortController()
  const ready=prepareExterior('sanhok',controller.signal)
  const worker=WorkerStub.latest
  assert.equal(worker.map,'sanhok')
  controller.abort()
  await ready
  worker.onmessage({data:{map:'sanhok',buffer:new Float32Array(501**2).buffer}})
  assert.equal(worker.terminated,1)
  assert.equal(exteriorReady('sanhok'),false)
  await prepareExterior('sanhok',controller.signal)
  assert.equal(WorkerStub.latest,worker)
})

test('faults leave the normal lazy sampler available; a warm grid is immutable to late arrivals',async t=>{
  restoreWorkerAfter(t)
  const {signal}=new AbortController()
  Object.defineProperty(globalThis,'Worker',{value:undefined,configurable:true})
  await prepareExterior('br',signal)
  assert.equal(exteriorReady('br'),false)
  Object.defineProperty(globalThis,'Worker',{value:WorkerStub,configurable:true})
  const fault=prepareExterior('br',signal)
  WorkerStub.latest.onmessageerror()
  await fault
  assert.equal(WorkerStub.latest.terminated,1)
  const wrong=prepareExterior('br',signal)
  WorkerStub.latest.onmessage({data:{map:'sanhok',buffer:new Float32Array(1001**2).buffer}})
  await wrong
  assert.equal(exteriorReady('br'),false)
  assert.equal(adoptExteriorGrid('br',new Float32Array(50).buffer),false)
  const grid=new Float32Array(1001**2)
  grid[500]=NaN
  assert.equal(adoptExteriorGrid('br',grid.buffer),false)
  grid[500]=7
  const ready=prepareExterior('br',signal)
  const worker=WorkerStub.latest
  worker.onmessage({data:{map:'br',buffer:grid.buffer}})
  await ready
  assert.ok(exteriorReady('br'))
  assert.equal(adoptExteriorGrid('br',grid.buffer),false)
  await prepareExterior('br',signal)
  assert.equal(WorkerStub.latest,worker)
})
