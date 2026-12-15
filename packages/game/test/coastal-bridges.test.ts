import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,erangelBridges,ground,neutral,roadDistance,roadHeight,step,world} from '../src/index.js'
import {ride,settleVehicles} from '../src/movement.js'
import {obstructed} from '../src/collision.js'

function match(){
  const s=createGame({mode:'br',brMap:'br',teamSize:2,bots:false,difficulty:'normal',seed:37},[
    {id:'lead',team:0,name:'Lead'},{id:'bot',team:0,name:'Partner'},{id:'other',team:1,name:'Other'}
  ])
  s.phase='playing'
  s.loot=[]
  s.time=0
  return s
}

test('coastal relief: both island roads and all three river crossings are open in both directions',()=>{
  assert.equal(erangelBridges.filter(b=>b.z>0).length,2)
  assert.equal(erangelBridges.filter(b=>b.z<0).length,3)
  for(const {x,y,z,width,length} of erangelBridges){
    assert.ok(ground('br',x,z)<-2)
    assert.ok(world('br').boxes.some(b=>b.kind==='bridge'&&b.x===x&&b.z===z&&b.w===width&&b.d===length&&b.y+b.h===y))
    for(const dir of [-1,1]){
      const s=match(),car=s.cars[0],p=s.players[0]
      const lane=x+1.35*dir,yaw=dir>0?Math.PI:0
      const edge=length/2
      for(let dz=-edge-8;dz<=edge+8;dz+=.25){
        const h=roadHeight('br',lane,z+dz)
        assert.ok(h>4&&roadDistance('br',lane,z+dz)<2)
        assert.ok(Math.abs(h-roadHeight('br',lane,z+dz+.25))<.11,'stepped approach '+lane+','+(z+dz))
        assert.ok(!obstructed(s,{...car,x:lane,y:h,z:z+dz,yaw}))
      }
      Object.assign(car,{x:lane,z:z-dir*(edge+4),yaw,y,speed:15})
      ride(s,p,car,0)
      for(let i=0;i<200&&dir*(car.z-z)<edge+3;i++){
        settleVehicles(s,{lead:{...neutral(),moveZ:1}},1/30)
        assert.ok(car.y>y-.25&&!car.flip)
      }
      assert.ok(dir*(car.z-z)>=edge+3&&car.hp===420,'drive across '+x+','+z)
    }
  }
})

test('on both banks, squad bots follow the river and strait decks without entering the water',t=>{
  let seed=22
  t.mock.method(Math,'random',()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  for(const {x,y,z,length,width} of erangelBridges)for(const dir of [-1,1]){
    const s=match(),[lead,bot,rival]=s.players
    const scenario=x+','+z+' dir '+dir
    Object.assign(rival,{x:296,y:6,z:0,motion:'ground'})
    for(const [player,offset] of [[lead,dir],[bot,-dir]] as const){
      const bank=z+offset*(length/2+14)
      Object.assign(player,{x:x+2,z:bank,y:roadHeight('br',x+2,bank),motion:'ground'})
    }
    bot.bot=true
    let crossed=false
    for(let i=0;i<30*24&&Math.hypot(bot.x-lead.x,bot.z-lead.z)>9;i++){
      step(s,{},1/30)
      assert.notEqual(bot.motion,'swim',scenario)
      if(Math.abs(bot.z-z)<1){
        assert.ok(Math.abs(bot.x-x)<width/2&&Math.abs(bot.y-y)<.02,scenario)
        crossed=true
      }
    }
    assert.ok(crossed&&Math.hypot(bot.x-lead.x,bot.z-lead.z)<=9,scenario)
  }
})
