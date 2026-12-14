import assert from 'node:assert/strict'
import test from 'node:test'
import {weapon} from '@rift/game'
import {showScope} from '../src/scopeOverlay.js'

test('the HUD keeps a single lens and only repaints changed artwork',t=>{
  let mounts=0,paints=0,markup='',active=false
  const panel={id:'',dataset:{},hidden:false,set innerHTML(svg:string){markup=svg;paints++}}
  const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
  Object.defineProperty(globalThis,'document',{configurable:true,value:{
    createElement:()=>panel,
    getElementById:(id:string)=>mounts&&panel.id===id?panel:null
  }})
  t.after(()=>{
    if(previous)Object.defineProperty(globalThis,'document',previous)
    else Reflect.deleteProperty(globalThis,'document')
  })
  const reticle={
    hidden:false,classList:{contains:(name:string)=>active&&name==='scope'},
    parentElement:{prepend:(node:typeof panel)=>{assert.equal(node,panel);mounts++}}
  } as unknown as HTMLElement
  const a=weapon('prism',['scope']),b=weapon('prism',['scope8'])
  showScope(reticle,a,4)
  assert.equal(mounts,0)
  active=true
  for(let frame=0;frame<90;frame++)showScope(reticle,a,4)
  assert.deepEqual([mounts,paints,panel.hidden],[1,1,false])
  const initial=markup
  reticle.hidden=true
  showScope(reticle,a,4)
  assert.ok(panel.hidden)
  reticle.hidden=false
  showScope(reticle,a,4)
  assert.deepEqual([mounts,paints,panel.hidden],[1,1,false])
  showScope(reticle,b,4)
  assert.notEqual(markup,initial)
  showScope(reticle,b,5)
  assert.match(markup,/>5×<\/text>/)
  showScope(reticle,null,1)
  assert.deepEqual([mounts,paints,panel.hidden],[1,3,true])
})
