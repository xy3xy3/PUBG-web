import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,exteriorQuarryArrival,placeExplorer,stepExplorer} from '../src/explorer.js'
import {exteriorHeight,exteriorQuarryAccess,exteriorQuarryWater} from '../src/exteriorElevation.js'

const eye=1.65,floatEye=.65
const near=(a:number,b:number,label:string,tol=.002)=>assert.ok(Math.abs(a-b)<tol,label+': '+a+' vs '+b)
function ground(x:number,z:number){return exteriorHeight('sanhok',x,z)}

test('an explored quarry pond at positive elevations supports floating, movement and landing',()=>{
  for(const [x,z,level] of [[615,353,4.8],[663,512,5.45]]){
    const water=exteriorQuarryWater('sanhok',x,z)
    assert.equal(water,level)
    assert.ok(ground(x,z)>0&&water-ground(x,z)>1.1)
    const s=createExplorer('sanhok')
    placeExplorer(s,x,z,0)
    assert.ok(!s.flying&&!s.grounded)
    near(s.y,water+floatEye,'pond eye line')
    s.yaw=Math.PI/2
    for(let t=0;t<30;t++)stepExplorer(s,{forward:1,jump:t===0},1/60)
    near(s.x,x+1.4,'swimming speed rather than walking')
    near(s.z,z,'no lateral drift')
    near(s.y,water+floatEye,'no jumping out of water')
    placeExplorer(s,x,z,9)
    near(s.y,water+9,'flight height measured from pond surface')
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let t=0;t<120;t++)stepExplorer(s,{},1/60)
    assert.ok(!s.grounded&&!s.flying)
    near(s.y,water+floatEye,'fall rests at the pond, not sea level')
  }
})

test('the ocean retains its own water plane and locomotion in both external maps',()=>{
  for(const map of ['br','sanhok'] as const){
    const s=createExplorer(map),p=10-s.radius
    assert.equal(exteriorQuarryWater(map,p,p),undefined)
    placeExplorer(s,p,p,0)
    assert.ok(!s.grounded&&!s.flying)
    near(s.y,floatEye,'ocean surface unchanged')
    s.yaw=Math.PI/2
    for(let n=0;n<60;n++)stepExplorer(s,{forward:1},1/60)
    near(s.x,p+2.8,'ocean swimming speed unchanged')
    near(s.y,floatEye,'ocean eye line unchanged')
  }
})

test('the quarry map arrival is dry and on foot above the northern work area',()=>{
  const {x,z,yaw}=exteriorQuarryArrival(),s=createExplorer('sanhok')
  placeExplorer(s,x,z,0)
  assert.equal(exteriorQuarryWater('sanhok',x,z),undefined)
  assert.ok(s.grounded&&!s.flying&&Number.isFinite(yaw))
  near(s.y,ground(x,z)+eye,'arrival feet on dry access ramp')
})

test('walk from the old road through both quarry cuts, swim in the two ponds, and return to the road',()=>{
  const dry=exteriorQuarryArrival(),[north,south]=exteriorQuarryAccess
  for(const hz of [18,30,60,90])for(const fast of [false,true]){
    const s=createExplorer('sanhok'),landSpeed=fast?7.5:4.5,seen=new Map<number,number>()
    placeExplorer(s,dry.x,dry.z,0)
    const to=(p:{x:number;z:number})=>{
      const initial=Math.hypot(p.x-s.x,p.z-s.z)
      let remaining=initial
      for(let j=0;j<hz*(4+initial/2.8)&&remaining>.002;j++){
        const dx=p.x-s.x,dz=p.z-s.z,step=Math.min(1/hz,remaining/landSpeed),before=s.y
        s.yaw=Math.atan2(dx,-dz)
        stepExplorer(s,{forward:1,fast},step)
        remaining=Math.hypot(p.x-s.x,p.z-s.z)
        assert.ok(!s.flying&&s.y-eye>=ground(s.x,s.z)-.003,'not on dry land or a pond')
        assert.ok(Math.abs(s.y-before)<.65,'abrupt elevation change at '+s.x+','+s.z)
        const water=exteriorQuarryWater('sanhok',s.x,s.z)
        if(water!==undefined&&!s.grounded&&Math.abs(s.y-water-floatEye)<.002)
          seen.set(water,(seen.get(water)??0)+step)
      }
      assert.ok(remaining<=.002,'blocked near '+p.x+','+p.z)
    }
    const course=[
      ...north,{x:615,z:353},{x:622,z:353},{x:628,z:350},{x:626,z:344},{x:604,z:346},
      ...north.slice().reverse(),...south,{x:647,z:500},{x:663,z:512},{x:691,z:503},{x:663,z:512},
      {x:647,z:500},...south.slice().reverse(),dry,
    ]
    for(const p of course)to(p)
    assert.ok((seen.get(4.8)??0)>1&&(seen.get(5.45)??0)>3,'walked around a pond instead of swimming')
    assert.ok(s.grounded&&!s.flying)
    near(s.y,ground(dry.x,dry.z)+eye,'back at the dry chart arrival')
  }
})
