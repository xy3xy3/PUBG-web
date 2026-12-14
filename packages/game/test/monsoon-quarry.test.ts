import test from 'node:test'
import assert from 'node:assert/strict'
import {architecture,createGame,ground,neutral,predict,step,world} from '../src/index.js'
import {inQuarry,quarryLabel,quarryTrackDistance} from '../src/monsoonQuarry.js'
import {clear} from '../src/collision.js'
import {ride} from '../src/movement.js'

const {x,z}=quarryLabel
const elevation=(u:number,v:number)=>ground('sanhok',x+u,z+v)
function match(){
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:71,difficulty:'normal',teamSize:1},
    [{id:'a',name:'A',team:0},{id:'b',name:'B',team:1}])
  s.phase='playing'
  s.time=0
  return s
}

test('Quarry: opposing shallow pools, dry crossing and three distinct rock benches',()=>{
  const s=match(),map=world('sanhok')
  for(const side of [-1,1]){
    for(let offset=-3;offset<=3;offset++){
      const bed=elevation(11*side+offset,9*side)
      assert.ok(bed<0&&bed>-1.22)
    }
    for(let i=-20;i<=20;i++){
      assert.ok(elevation(i,side*1.5)>1)
      assert.ok(elevation(side*1.5,i)>1)
    }
  }
  const heights=[0,31,43,50].map(u=>elevation(u,0))
  for(let i=1;i<heights.length;i++)assert.ok(heights[i]>heights[i-1]+2)
  const supplies=map.loot.filter(p=>inQuarry(p.x,p.z))
  assert.ok(supplies.length>=20)
  for(const p of supplies){
    const y=ground('sanhok',p.x,p.z)
    assert.ok(y>1&&clear(s,p.x,y,p.z,1.82,.32),JSON.stringify(p))
  }
  assert.ok(!map.boxes.some(b=>b.kind==='pine'&&inQuarry(b.x,b.z)))
  const y=elevation(19,0)
  assert.ok(clear(s,x+19,y,z,3,1.5),'open beneath hoist')
  assert.ok(!clear(s,x+19,y,z,10,1.5),'solid overhead grab')
})

test('Quarry: both haul grades lead to the floor and can be driven in either direction',()=>{
  for(const offset of [-4,0,4]){
    let last:number|undefined
    for(let n=-62;n<=37;n+=.25){
      const dx=n+offset*Math.SQRT1_2,dz=-n+offset*Math.SQRT1_2,y=elevation(dx,dz)
      assert.ok(y>1)
      if(last!==undefined)assert.ok(Math.abs(y-last)<.38*.25*Math.SQRT2)
      if(!offset)assert.ok(quarryTrackDistance(x+dx,z+dz)<.01)
      last=y
    }
  }
  for(const sign of [1,-1]){
    const s=match(),car=s.cars[0],pilot=s.players[0]
    const start=sign===1?-43:34,end=sign===1?34:-43
    const yaw=sign===1?Math.PI/4:-3*Math.PI/4
    Object.assign(car,{x:x+start,z:z-start,y:elevation(start,-start),yaw})
    ride(s,pilot,car,0)
    const input={...neutral(),yaw,sprint:true,moveZ:1}
    for(let i=0;i<540&&sign*(car.x-x-end)<0;i++)step(s,{a:input},1/30)
    assert.ok(sign*(car.x-x-end)>=0&&!car.flooded&&!car.flip,`stopped at ${car.x},${car.z}`)
  }
})

test('Quarry: a clear western loading lane and a continuous stair to the paired roofs',()=>{
  const s=match(),p=s.players[0],west=x-63
  const sheds=architecture('sanhok').filter(b=>b.x===west&&b.home==='warehouse')
  assert.equal(sheds.length,2)
  const yard=ground('sanhok',west,z)
  for(let i=-8;i<=8;i+=.5)assert.ok(clear(s,west+i,yard,z,2,.5))
  Object.assign(p,{x:west+7,y:yard,z:z-16,motion:'ground',vx:0,vy:0,vz:0})
  for(let i=0;i<300&&p.x>west-5.9;i++)
    predict(s,p,{...neutral(),yaw:-Math.PI/2,moveZ:1,walk:true},1/30)
  const roof=sheds[0].parts.find(b=>b.kind==='roof')!
  assert.ok(p.x<west-5.8&&Math.abs(p.y-roof.y-roof.h)<.01)
  let jumped=false
  for(let i=0;i<180&&p.z<z+6;i++){
    const launch=!jumped&&p.z>=z-1.9
    predict(s,p,{...neutral(),yaw:Math.PI,moveZ:1,sprint:true,actions:launch?['jump']:[]},1/30)
    if(launch)jumped=p.motion==='air'
  }
  assert.ok(jumped&&p.z>=z+6&&p.motion==='ground'&&Math.abs(p.y-roof.y-roof.h)<.01,
    'failed to reach second roof at '+[p.x,p.y,p.z])
})
