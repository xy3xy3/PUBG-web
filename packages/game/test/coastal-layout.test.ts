import assert from 'node:assert/strict'
import test from 'node:test'
import {erangelBridges,ground,world} from '../src/index.js'

const map=world('br')
const sites=new Map([...map.places,...(map.landmarks??[])].map(p=>[p.name,p]))
function locate(name:string){
  const p=sites.get(name)
  assert.ok(p,'missing site: '+name)
  return p
}

test('coastal chart retains a dry west-to-east airport corridor south of both crossings',()=>{
  const bridges=erangelBridges.filter(b=>b.z>0).sort((a,b)=>a.x-b.x)
  assert.equal(bridges.length,2)
  const [west,east]=bridges
  const airport=locate('Airfield'),slip=locate('Slipway'),camp=locate('South Barracks'),wharf=locate('East Wharf')
  assert.ok(airport.x<slip.x&&slip.x<camp.x&&camp.x<wharf.x)
  assert.ok(airport.x<west.x&&west.x<camp.x&&camp.x<east.x)
  for(const p of [airport,slip,camp,wharf]){
    assert.ok(p.z>Math.max(west.z,east.z)&&ground('br',p.x,p.z)>0,p.name)
  }
  // Check the continuous interior, not just four dry spawn pads in the sea.
  for(let x=airport.x;x<=wharf.x;x++){
    const z=airport.z+(wharf.z-airport.z)*(x-airport.x)/(wharf.x-airport.x)
    assert.ok(ground('br',x,z)>0,'flooded south island at '+x)
  }
})

test('coastal chart retains land on both banks and a navigable gap under each road',()=>{
  for(const {x,z,length} of erangelBridges){
    for(const side of [-1,1])assert.ok(ground('br',x,z+side*length/2)>0,'missing bridge bank at '+x+','+z)
    // The open water must extend beyond both sides of the concrete span.
    for(let dx=-10;dx<=10;dx+=.5)
      assert.ok(ground('br',x+dx,z)<-.75,'shoal at '+(x+dx)+','+z)
  }
})
