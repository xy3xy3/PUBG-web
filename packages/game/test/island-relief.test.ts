import assert from 'node:assert/strict'
import test from 'node:test'
import {ground} from '../src/world.js'
import {docksPad,sanhokSites} from '../src/sanhok.js'

for(const map of ['br','sanhok'] as const)test(map+': continuous island relief keeps uplands without cliff walls',()=>{
  let land=0,steep=0,high=0,peak=0
  // A small deterministic survey in local metres. Count central slopes
  // over 45 degrees; the highland minimum prevents a flat-map solution.
  for(let x=-445;x<=445;x+=5)for(let z=-445;z<=445;z+=5){
    const y=ground(map,x,z)
    assert.ok(Number.isFinite(y))
    if(y<=0)continue
    land++
    if(y>25)high++
    peak=Math.max(peak,y)
    const dx=ground(map,x+1,z)-ground(map,x-1,z)
    const dz=ground(map,x,z+1)-ground(map,x,z-1)
    if(dx*dx+dz*dz>4)steep++
  }
  assert.ok(land>13000&&high>land*.013&&peak>35)
  assert.ok(steep<land*.045,steep+' steep samples of '+land)
})

test('monsoon pad edges have no steps into adjacent cuttings, farms or docks',()=>{
  for(const p of [...sanhokSites,docksPad])for(let n=0;n<360;n++){
    const a=n*Math.PI/180
    const at=(r:number)=>ground('sanhok',p.x+r*Math.cos(a),p.z+r*Math.sin(a))
    assert.ok(Math.abs(at(p.radius-.01)-at(p.radius+.01))<.05,p.name+' at '+n)
  }
})
