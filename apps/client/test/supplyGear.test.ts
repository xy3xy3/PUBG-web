import assert from 'node:assert/strict'
import test from 'node:test'
import {MeshBasicMaterial} from 'three'
import {createGame,guns,modelEnds,step,weapon} from '@rift/game'
import {Controls,preferences} from '../src/controls.js'
import {cyclePose} from '../src/scene/bodyMotion.js'
import {kitCell,kitModel} from '../src/scene/kitModels.js'
import {itemArt} from '../src/itemArt.js'

test('supply cards have distinct inline art, usable separate cells and accurate scene bounds',()=>{
  const ids=Object.keys(guns).filter(id=>guns[id].supplyOnly)
  const art=ids.concat('starCharge').map(itemArt)
  assert.equal(ids.length,4)
  assert.equal(new Set(art).size,5)
  assert.ok(art.every(svg=>svg.includes('data:image/svg+xml,')&&!decodeURIComponent(svg).includes('undefined')))
  const material=new MeshBasicMaterial()
  for(const id of ids){
    assert.equal(!!kitCell(id,[]),!!guns[id].ammo)
    for(const separate of [false,true]){
      const geometry=kitModel(id,[],separate).mesh(material).geometry
      geometry.computeBoundingBox()
      const box=geometry.boundingBox!
      assert.ok(Math.abs(-box.min.z-modelEnds[id]/100)<.005,id)
      assert.ok(box.max.z>.23&&box.min.y<-.12)
      geometry.dispose()
    }
  }
  material.dispose()
})

test('a sealed card stays focused between taps without a release-cycle pose',()=>{
  const c=new Controls(preferences())
  const s=createGame({mode:'training',bots:false,difficulty:'normal',teamSize:1,seed:8},[{id:'p',name:'A',team:0}])
  const p=s.players[0]
  p.slots[1]=weapon('onyx',['scope'])
  p.slot=1
  c.player=()=>p
  const tick=()=>step(s,{p:c.sample()},1/30)
  c.route('Mouse2',true,0)
  c.route('Mouse2',false,40)
  c.route('Mouse0',true)
  tick()
  c.route('Mouse0',false)
  for(let i=0;i<10;i++){
    tick()
    assert.equal(p.aim,'ads')
    assert.equal(cyclePose(p),0)
  }
  assert.equal(p.slots[1].ammo,9)
  assert.ok(!p.scopeHold)
})
