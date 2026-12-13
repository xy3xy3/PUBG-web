import test from 'node:test'
import assert from 'node:assert/strict'
import {fits,guns,items,recover,response,tuning,weapon,type Player} from '../src/index.js'

const standing={stance:'stand',motion:'ground',vx:0,vz:0,chain:3} as const
const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`)

test('both stock variants share one socket and support all six compatible models',()=>{
  for(const key of ['stock','heavy']){
    assert.equal(items[key].socket,'stock')
    const compatible=Object.keys(guns).filter(k=>fits(weapon(k),key))
    assert.deepEqual(compatible.sort(),['pulse','echo','flux','vectora','storm','atlas'].sort())
  }
})

test('distinct stock modifiers compose with other sockets and apply hip spread only in hip view',()=>{
  const base=weapon('pulse',['half','brake'])
  const standard=weapon('pulse',[...base.mods,'stock'])
  const heavy=weapon('pulse',[...base.mods,'heavy'])
  const stats=tuning(base)
  close(tuning(standard).shake,stats.shake*.9)
  close(tuning(standard).sway,stats.sway*.9)
  close(tuning(heavy).ads,stats.ads*.9)
  for(const aim of ['hip','shoulder','ads'] as Player['aim'][]){
    const pose={...standing,aim}
    const plain=response(base,pose),a=response(standard,pose),b=response(heavy,pose)
    close(a.kick,plain.kick*.8)
    close(a.side,plain.side*.8)
    close(a.spread,plain.spread)
    close(b.kick,plain.kick*.95)
    close(b.side,plain.side*.95)
    close(b.spread,plain.spread*(aim==='hip'?1.1:1))
  }
  for(const [w,factor] of [[standard,1.15],[heavy,1.05]] as const){
    const kick={recoil:.15,drift:.02,chain:4,sinceShot:.26}
    const original={...kick}
    recover(kick,w,.03)
    recover(original,base,.03*factor)
    close(kick.recoil,original.recoil)
    close(kick.drift,original.drift)
  }
})
