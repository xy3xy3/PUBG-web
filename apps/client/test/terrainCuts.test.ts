import test from 'node:test'
import assert from 'node:assert/strict'
import {Float32BufferAttribute,PlaneGeometry} from 'three'
import {type Config,terrainOffset} from '@rift/game'
import {cutMesh,cutsNear,cutVersion} from '../src/scene/terrainCuts.js'

const config:Config={mode:'br',seed:52,teamSize:1,difficulty:'normal',bots:false}
const cut={x:0,z:0,radius:3.2,depth:.72}
function base(x:number) {
  const m=new PlaneGeometry(12,12,6,6).rotateX(-Math.PI/2).translate(x,0,0)
  const p=m.getAttribute('position'), fields=[]
  for(let i=0;i<p.count;i++){
    const y=20+.013*p.getX(i)**2+.09*p.getZ(i)
    p.setY(i,y)
    fields.push(18,y,.7)
  }
  m.setAttribute('fields',new Float32BufferAttribute(fields,3))
  return m
}
test('edited ground matches the shared bowl and preserves its undisturbed terrain',()=>{
  const m=base(0),state={config,terrainCuts:[cut]},before=Array.from(m.getAttribute('position').array)
  const edited=cutMesh(m,0,0,state),pos=edited.getAttribute('position'),n=13
  assert.deepEqual(Array.from(m.getAttribute('position').array),before)
  assert.ok(Math.abs(pos.getY(6*n+6)-19.28)<.000002)
  assert.ok(Math.abs(pos.getY(6*n+8)-(m.getAttribute('position').getY(3*7+4)+terrainOffset(state,2,0)))<.000002)
  assert.ok(Math.abs(pos.getY(6*n+12)-m.getAttribute('position').getY(3*7+6))<.000002)
  assert.equal(edited.getAttribute('excavation').getX(6*n+12),0)
  assert.ok(Math.abs(edited.getAttribute('excavation').getX(6*n+6)-.72)<.000002)
})
test('both independently refined tiles agree at a cut crossing a tile seam',()=>{
  const s={config,terrainCuts:[cut]}
  const a=cutMesh(base(-6),-6,0,s).getAttribute('position')
  const b=cutMesh(base(6),6,0,s).getAttribute('position')
  for(let i=0;i<13;i++){
    assert.equal(a.getX(i*13+12),b.getX(i*13))
    assert.ok(Math.abs(a.getY(i*13+12)-b.getY(i*13))<.000002)
    assert.equal(a.getZ(i*13+12),b.getZ(i*13))
  }
  assert.equal(cutsNear([cut],-6,0,6).length,1)
  assert.equal(cutsNear([cut],6,0,6).length,1)
  assert.equal(cutsNear([cut],18,0,6).length,0)
  assert.notEqual(cutVersion([cut]),cutVersion([{...cut,depth:.48}]))
})
