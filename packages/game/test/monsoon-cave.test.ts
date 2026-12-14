import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,landingHeight,neutral,predict,world} from '../src/index.js'
import {caveLabel,insideCave} from '../src/monsoonCave.js'
import {clear,trace} from '../src/collision.js'
import {monsoonReference,projectMonsoonReference} from '../src/monsoonReference.js'

const {x,z}=caveLabel
const game=()=>createGame({mode:'br',brMap:'sanhok',bots:false,difficulty:'normal',teamSize:1,seed:92},
  [{id:'p',name:'P',team:0},{id:'q',name:'Q',team:1}])
test('Cave has an open ceiling shaft, walkable covered portals and a shallow side pool',()=>{
  const s=game();s.phase='playing';s.time=0
  const g=ground('sanhok',x,z)
  assert.equal(landingHeight(s,x,z),g,'drop through open shaft')
  assert.ok(landingHeight(s,x,z+12)>10,'portal roof stops a canopy landing')
  assert.ok(ground('sanhok',x+7,z-1)<0)
  assert.equal(trace(s,{x,y:g+1.5,z},{x,y:g+1.5,z:z+18}),18)
  for(const sign of [-1,1]){
    const p=s.players[0],start=z+sign*28,finish=z-sign*21
    Object.assign(p,{x,z:start,y:ground('sanhok',x,start),motion:'ground',vx:0,vy:0,vz:0})
    const input={...neutral(),moveZ:1,yaw:sign===1?0:Math.PI}
    for(let i=0;i<620&&sign*(p.z-finish)>.22;i++)predict(s,p,input,1/30)
    assert.ok(sign*(p.z-finish)<=.3, `blocked at ${p.z} toward ${finish}`)
    assert.equal(p.motion,'ground')
  }
  const loot=world('sanhok').loot.filter(p=>insideCave(p.x,p.z))
  assert.ok(loot.length>=10)
  for(const p of loot)assert.ok(clear(s,p.x,ground('sanhok',p.x,p.z),p.z,1.82,.22))
})

test('reference grid is north-up and preserves the major relative anchors in the playable map',()=>{
  const map=world('sanhok'), labels=new Map([...map.places,...(map.landmarks??[])].map(p=>[p.name,p]))
  assert.deepEqual(projectMonsoonReference(0,0),{x:-450,z:-450})
  assert.deepEqual(projectMonsoonReference(4000,4000),{x:450,z:450})
  for(const [north,south] of [['Quarry','Pai Nan'],['Quarry','Cave'],['Cave','Docks'],['Mongnai','Camp Bravo'],['Ha Tinh','Camp Alpha']]){
    assert.ok(monsoonReference[north][1]<monsoonReference[south][1],`reference ${north}/${south}`)
    assert.ok(labels.get(north)!.z<labels.get(south)!.z,`playable ${north}/${south}`)
  }
  assert.ok(labels.get('Bhan')!.z<labels.get('Quarry')!.z,'Bhan is physically north of the quarry')
  assert.ok(labels.get('Bhan')!.x>labels.get('Bootcamp')!.x)
  assert.equal(map.places.length,12)
  for(const name of ['Tat Mok','Lakawi','Tambang','Na Kham','Ban Tai'])
    assert.deepEqual(labels.get(name),{...projectMonsoonReference(...monsoonReference[name]),name})
})
