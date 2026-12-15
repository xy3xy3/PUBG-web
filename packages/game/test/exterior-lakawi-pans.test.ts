import assert from 'node:assert/strict'
import test from 'node:test'
import {exteriorHeight,exteriorNetwork,exteriorQuarryWater,exteriorSurface} from '../src/exteriorElevation.js'
import {exteriorLakawiPanDistance,exteriorLakawiPanFrame,exteriorLakawiPans} from '../src/exteriorLakawiPans.js'
import {exteriorLakawi} from '../src/exteriorLakawi.js'
import {exteriorRoads} from '../src/exteriorRoads.js'
import {createExplorer,placeExplorer,stepExplorer} from '../src/explorer.js'

const map='sanhok',rates=[15,30,60,90,120] as const,eye=1.65
const {ux,uz}=exteriorLakawiPanFrame
const network=exteriorNetwork(map)
const near=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.002,a+' != '+b)

test('Lakawi: the two original salt-pan groups have shallow visual film over solid walkable beds',()=>{
  assert.deepEqual(['north','south'].map(g=>exteriorLakawiPans.filter(p=>p.group===g).length),[7,4])
  for(const p of exteriorLakawiPans){
    assert.ok(p.film-p.bed>=.06&&p.film-p.bed<=.12)
    assert.ok(p.bed>6)
    assert.equal(exteriorHeight(map,p.x,p.z),p.bed)
    assert.equal(exteriorSurface(map,p.x,p.z),p.bed)
    assert.equal(exteriorQuarryWater(map,p.x,p.z),undefined)
    for(const fps of rates)for(const fast of [false,true]){
      const s=createExplorer(map),x=p.x-ux*2,z=p.z-uz*2,target=4,speed=fast?7.5:4.5
      placeExplorer(s,x,z,0)
      s.yaw=Math.atan2(ux,-uz)
      for(let i=0;i<target/speed*fps-1e-8;i++){
        stepExplorer(s,{forward:1,fast},Math.min(1/fps,target/speed-i/fps))
        assert.ok(s.grounded&&!s.flying,p.id+' became water')
        near(s.y-eye,p.bed)
      }
      near(s.x,x+ux*target);near(s.z,z+uz*target)
    }
  }
})

test('Lakawi: pan shaping is confined to the rounded footprints and their short land rims',()=>{
  const {centre:c}=exteriorLakawi()
  let altered=0
  for(let x=c.x-80;x<=c.x+100;x+=.75)for(let z=c.z-72;z<=c.z+106;z+=.75){
    const native=network.height(x,z),height=exteriorHeight(map,x,z)
    const scoped=exteriorLakawiPans.some(p=>exteriorLakawiPanDistance(p,x,z)<p.feather)
    if(!scoped){
      assert.equal(height,native)
    }else if(height!==native){
      assert.ok(height>0&&native>0,'sea water class altered by fill or excavation')
      altered++
    }
    assert.equal(exteriorHeight('br',x,z),exteriorNetwork('br').height(x,z))
  }
  assert.ok(altered>5000)
  for(const road of exteriorRoads(map))for(let i=1;i<road.points.length;i++){
    const a=road.points[i-1],b=road.points[i],dx=b.x-a.x,dz=b.z-a.z
    const metres=Math.hypot(dx,dz),steps=Math.ceil(metres),norm=road.width*.5/metres
    for(let j=0;j<=steps;j++){
      const x=a.x+dx*j/steps,z=a.z+dz*j/steps
      if(Math.abs(x-c.x)>100||Math.abs(z-c.z)>110)continue
      for(const k of [-norm,0,norm]){
        assert.equal(exteriorHeight(map,x-dz*k,z+dx*k),network.height(x-dz*k,z+dx*k))
      }
    }
  }
})

test('Lakawi: the real sea outside the platforms still uses the original water plane and swim speed',()=>{
  const {centre:c}=exteriorLakawi(),x=c.x+82,z=c.z+36
  assert.equal(exteriorHeight(map,x,z),network.height(x,z))
  assert.ok(exteriorHeight(map,x,z)<-4)
  for(const fps of rates)for(const fast of [false,true]){
    const s=createExplorer(map)
    placeExplorer(s,x,z,0)
    assert.ok(!s.grounded&&!s.flying)
    near(s.y,.65)
    s.yaw=Math.PI/2
    for(let i=0;i<fps;i++)stepExplorer(s,{forward:1,fast},1/fps)
    near(s.x-x,fast?4.5:2.8)
    near(s.y,.65)
  }
})
