import assert from 'node:assert/strict'
import test from 'node:test'
import {exteriorHeight,exteriorSurface} from '../src/exteriorElevation.js'
import {exteriorBridges,exteriorDeckHeight,exteriorRoads} from '../src/exteriorRoads.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

const map='sanhok',bridge=exteriorBridges(map).find(b=>b.id==='sanhok-walk-0')!
const {x,z,dx,dz,y,length,width}=bridge
const point=(s:number,t=0)=>[x+s*dx-t*dz,z+s*dz+t*dx] as const
const near=(a:number,b:number,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b)

test('Pai Nan has a raised timber crossing without moving either existing highway span',()=>{
  const existing=exteriorBridges(map)
  assert.deepEqual(existing.slice(0,6).map(b=>[b.id,b.length,b.y]),[137,157,152,171,183,180]
    .map((length,i)=>['sanhok-span-'+i,length,6]))
  assert.equal(existing.length,7)
  assert.ok(width<5&&length<160&&bridge.lift!>0)
  // The span and the original riverbed are separate. A navigable band
  // remains open along the wettest 90 m, including adjacent paths.
  for(let s=-45;s<=45;s+=1)for(const t of [-5,0,5]){
    assert.ok(exteriorHeight(map,...point(s,t))<-1.1)
    if(Math.abs(t)>width/2)assert.equal(exteriorDeckHeight(map,...point(s,t)),undefined)
  }
  near(exteriorSurface(map,...point(0)),y+bridge.lift!)
  near(exteriorSurface(map,...point(length/4)),y+bridge.lift!/2)
  for(const sign of [-1,1]){
    const road=exteriorRoads(map).find(r=>r.id===bridge.id+(sign<0?'-in':'-out'))!
    const [ax,az]=point(sign*length/2)
    const neighbour=sign<0?road.points.at(-1)!:road.points[0]
    near(neighbour.x,ax);near(neighbour.z,az)
    for(const t of [-width/2,0,width/2]){
      near(exteriorDeckHeight(map,...point(sign*length/2,t))!,y)
      near(exteriorSurface(map,...point(sign*(length/2+.01),t)),y,.012)
    }
  }
})

test('Pai Nan span can be walked from both ramps without stepping off its curved deck',()=>{
  for(const direction of [-1,1])for(const side of [-1.65,0,1.65])for(const hz of [30,90]){
    const walker=createExplorer(map),run=length/2+5
    placeExplorer(walker,...point(-direction*run,side),0)
    walker.yaw=Math.atan2(direction*dx,-direction*dz)
    const limit=Math.ceil(run*2*hz/7.5)
    let peak=0
    for(let i=0;i<limit;i++){
      const old=walker.y
      stepExplorer(walker,{forward:1,fast:true},1/hz)
      assert.equal(walker.grounded,true)
      assert.ok(Math.abs(walker.y-old)<.09)
      peak=Math.max(peak,walker.y-1.65)
    }
    near(peak,7.15,.003)
    const [tx,tz]=point(direction*run,side)
    assert.ok(Math.hypot(walker.x-tx,walker.z-tz)<.26)
  }
})
