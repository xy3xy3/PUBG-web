import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,world} from '../src/index.js'
import {clear} from '../src/collision.js'
import {insideMonsoonWild,wildCompounds} from '../src/monsoonWild.js'

const mode='sanhok'
test('Sanhok wild compounds are real landings, not additional map labels or circle districts',()=>{
  const s=createGame({mode:'br',brMap:mode,seed:78,bots:false,teamSize:1,difficulty:'normal'},[])
  const map=world(mode)
  const old=world('br')
  assert.equal(map.places.length,12)
  assert.equal(map.landmarks?.length,9)
  assert.ok(wildCompounds.length>=3)
  assert.equal(new Set(wildCompounds.map(p=>p.id)).size,wildCompounds.length)
  for(const p of wildCompounds){
    const near=(o:{x:number;z:number})=>Math.abs(o.x-p.x)<p.halfX&&Math.abs(o.z-p.z)<p.halfZ
    const rooms=architecture(mode).filter(near)
    assert.ok(rooms.length>=1,p.id+' has no playable rooms')
    const loot=map.loot.filter(near)
    assert.ok(loot.length>=2,p.id+' has no useful landing loot')
    for(const l of loot){
      const y=ground(mode,l.x,l.z)
      assert.ok(y>1&&clear(s,l.x,y,l.z,1.8,.2),p.id+' has obstructed loot')
    }
    assert.ok(![...map.places,...map.landmarks??[]].some(near),p.id+' overlaps a named landing centre')
    assert.ok(ground(mode,p.fromX,p.fromZ)>1,p.id+' route starts underwater')
  }
  assert.ok(!old.places.some(p=>wildCompounds.some(w=>p.name===w.id)))
  assert.ok(!insideMonsoonWild(0,0))
})

test('Sanhok wild approaches connect each compound to dry ground without a jump',()=>{
  const s=createGame({mode:'br',brMap:mode,seed:78,bots:false,teamSize:1,difficulty:'normal'},[])
  const houses=architecture(mode)
  for(const p of wildCompounds){
    const goal=houses.filter(b=>Math.abs(b.x-p.x)<p.halfX&&Math.abs(b.z-p.z)<p.halfZ).map(b=>{
      const door=b.parts.find(q=>q.kind==='door')!
      return {x:door.x,z:door.z+b.front*1.55}
    })
    const x0=Math.round(p.fromX),z0=Math.round(p.fromZ)
    const minX=Math.floor(Math.min(p.x-p.halfX,p.fromX)-7),maxX=Math.ceil(Math.max(p.x+p.halfX,p.fromX)+7)
    const minZ=Math.floor(Math.min(p.z-p.halfZ,p.fromZ)-7),maxZ=Math.ceil(Math.max(p.z+p.halfZ,p.fromZ)+7)
    const positions=[[x0,z0,ground(mode,x0,z0)]],seen=new Set([x0+','+z0])
    for(let n=0;n<positions.length;n++){
      const [x,z,y]=positions[n]
      for(const [du,dv] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const u=x+du,v=z+dv,key=u+','+v
        if(u<minX||u>maxX||v<minZ||v>maxZ||seen.has(key))continue
        const h=ground(mode,u,v),lx=(u+x)/2,lz=(v+z)/2,m=ground(mode,lx,lz)
        if(h<=1||m<=1||Math.max(Math.abs(y-m),Math.abs(h-m))>.32)continue
        if(!clear(s,u,h,v,1.8,.32)||!clear(s,lx,m,lz,1.8,.32))continue
        positions.push([u,v,h]);seen.add(key)
      }
    }
    assert.ok(positions.length>12,p.id+' approach is isolated')
    for(const q of goal)assert.ok(positions.some(([x,z])=>Math.hypot(x-q.x,z-q.z)<.9),
      p.id+' has no dry approach to door '+[q.x,q.z])
  }
})
