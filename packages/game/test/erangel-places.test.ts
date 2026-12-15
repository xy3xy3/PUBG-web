import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture,createGame,ground,roadDistance,world,type Point} from '../src/index.js'
import {clear,solids} from '../src/collision.js'
import {additionalSites} from '../src/erangelPlaces.js'

const map=world('br')
const state=createGame({mode:'br',teamSize:1,bots:false,difficulty:'normal',seed:42},
  [{id:'p',name:'Visitor',team:0}])

test('secondary districts have distinct labels but do not replace major circle sites or tropical locations',()=>{
  assert.equal(new Set(additionalSites.map(s=>s.name)).size,12)
  assert.deepEqual(map.landmarks,additionalSites.map(({x,z,name})=>({x,z,name})))
  const other=world('sanhok')
  for(const site of additionalSites){
    assert.ok(![...map.places,...other.places,...(other.landmarks??[])].some(p=>p.name===site.name))
  }
})

test('each landing district has a level street, accessible yards and one complete supply cycle',()=>{
  for(const {name,x,z,elevation,radius} of additionalSites){
    const inside=(p:Point)=>Math.hypot(p.x-x,p.z-z)<radius
    assert.equal(ground('br',x,z),elevation,name)
    assert.ok(roadDistance('br',x,z)<.1,name)
    const anchors=map.loot.filter(inside)
    assert.equal(anchors.length,12,name)
    assert.equal(new Set(anchors.map(p=>p.x+','+p.z)).size,12,name)
    for(const pos of anchors){
      assert.equal(ground('br',pos.x,pos.z),elevation,name)
      assert.ok(clear(state,pos.x,elevation,pos.z,1.82),name)
    }
    const houses=architecture('br').filter(inside)
    assert.ok(houses.length>=2,name)
    for(const b of houses){
      assert.ok(anchors.some(p=>p.x===b.x&&p.z===b.z),name)
      for(const u of [-.5,.5])for(const v of [-.5,.5]){
        const px=b.x+b.w*u,pz=b.z+b.d*v
        assert.equal(ground('br',px,pz),elevation,name)
        assert.ok(roadDistance('br',px,pz)>3.5,name)
      }
    }
    // Entry axes remain clear through the whole compound, not just at the label.
    for(let u=-radius+1;u<radius;u+=1){
      for(const side of [-2,0,2]){
        assert.ok(clear(state,x+u,elevation,z+side,2.5,.9),name)
        assert.ok(clear(state,x+side,elevation,z+u,2.5,.9),name)
      }
    }
  }
})

test('wharf portal and relay tower have solid legs and usable gaps between them',()=>{
  for(const [name,px,pz,gapX,gapZ] of [
    ['East Wharf',-18,-16,-13,-13],['Highpoint',11,11,12.075,12.075]
  ] as const){
    const {x,z,elevation:y}=additionalSites.find(s=>s.name===name)!
    assert.ok(solids(state,x+px,z+pz,.1).some(b=>b.kind.startsWith('poi-')&&b.h>8),name)
    assert.equal(clear(state,x+px,y,z+pz,1.82),false,name)
    assert.ok(clear(state,x+gapX,y,z+gapZ,2.2),name)
  }
})
