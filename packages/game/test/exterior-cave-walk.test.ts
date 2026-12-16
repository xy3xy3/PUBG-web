import test from 'node:test'
import assert from 'node:assert/strict'
import {createExplorer,placeExplorer,stepExplorer,type ExplorerState} from '../src/explorer.js'
import {exteriorHeight} from '../src/exteriorElevation.js'
import {exteriorCave,exteriorCaveArrival,exteriorCavePool,exteriorCaveWater} from '../src/exteriorCave.js'

const cave=exteriorCave(),{centre}=cave,eye=1.65,float=exteriorCavePool.level+.65
const point=(x:number,z:number)=>({x:centre.x+x,z:centre.z+z})
const near=(a:number,b:number,label:string)=>assert.ok(Math.abs(a-b)<.002,label+': '+a+' vs '+b)
function placed(x:number,z:number,height=0){
  const s=createExplorer('sanhok'),p=point(x,z)
  placeExplorer(s,p.x,p.z,height)
  return s
}

// Turning is allowed between the surveyed waypoints. Do not teleport or
// jump between regions when following a roofed or flooded passage.
function go(s:ExplorerState,x:number,z:number,fps:number,fast:boolean,watch:()=>void){
  const goal=point(x,z)
  for(let i=0;i<40*fps;i++){
    const dx=goal.x-s.x,dz=goal.z-s.z,len=Math.hypot(dx,dz)
    if(len<.002)return
    s.yaw=Math.atan2(dx,-dz)
    stepExplorer(s,{forward:1,fast},Math.min(1/fps,len/(fast?7.5:4.5)))
    watch()
  }
  near(Math.hypot(goal.x-s.x,goal.z-s.z),0,'reached '+[x,z]+' from '+[s.x-centre.x,s.z-centre.z])
}

test('Cave: dry entry, covered passage, boardwalk and open exit connect without flight or jumping',()=>{
  const start=exteriorCaveArrival()
  const route=cave.waypoints.slice(1).map(p=>[p.x-centre.x,p.z-centre.z] as const)
  const board=cave.floors.find(b=>b.kind==='floor')
  assert.ok(board,'walkable board over the pool')
  for(const fps of [15,30,60,90])for(const fast of [false,true]){
    const s=placed(start.x-centre.x,start.z-centre.z)
    let crossed=false
    const watch=()=>{
      assert.ok(s.grounded&&!s.flying,'lost ground at '+[s.x-centre.x,s.z-centre.z,s.y])
      if(Math.abs(s.x-board.x)<.8&&Math.abs(s.z-board.z)<.8){
        crossed=true
        near(s.y-eye,board.y+board.h/2,'standing on the board, not walking through water')
      }
    }
    watch()
    for(const [x,z] of route)go(s,x,z,fps,fast,watch)
    for(const [x,z] of route.slice(0,-1).reverse())go(s,x,z,fps,fast,watch)
    go(s,start.x-centre.x,start.z-centre.z,fps,fast,watch)
    assert.ok(crossed,'used the elevated centre of the boardwalk')
    near(s.y-eye,exteriorHeight('sanhok',s.x,s.z),'returned to the dry route start')
  }
})

test('Cave: swim beneath the boardwalk and exit the basin on either underwater stair',()=>{
  const north=point(-1,6.7),south=point(-1,13.55)
  for(const p of [north,south]){
    near(exteriorCaveWater(p.x,p.z)??0,exteriorCavePool.level,'inside the local flooded basin')
    assert.ok(exteriorHeight('sanhok',p.x,p.z)<exteriorCavePool.level-1)
  }
  for(const fps of [15,30,60,90])for(const fast of [false,true]){
    const s=placed(-1,2.15)
    assert.ok(s.grounded)
    const open=()=>assert.ok(!s.flying)
    const watch=()=>{
      assert.ok(!s.flying&&!s.grounded,'the plank bridge must not pull the swimmer onto its deck')
      near(s.y,float,'rain-fed pool height')
    }
    go(s,-1,6.7,fps,fast,open)
    watch()
    go(s,-1,13.55,fps,fast,watch)
    go(s,-1,12.4,fps,fast,watch);go(s,3,12.4,fps,fast,watch)
    go(s,3,18.4,fps,fast,open)
    assert.ok(s.grounded)
    go(s,3,12.4,fps,fast,open);go(s,-1,12.4,fps,fast,watch)
    watch()
    go(s,-1,6.7,fps,fast,watch)
    go(s,-1,2.5,fps,fast,open)
    assert.ok(s.grounded)
    near(s.y-eye,exteriorHeight('sanhok',s.x,s.z),'back on the dry rock')
  }
})

test('Cave: leave flight above an actual roof and fall all the way to the pool through its open skylight',()=>{
  for(const [x,z,wet] of [[9,-10,false],[-12.5,18,false],[0,6.7,true]] as const){
    const s=placed(x,z,45)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    assert.ok(!s.flying)
    if(wet){
      assert.ok(!s.grounded)
      near(s.y,float,'through the opening to the water')
    }else{
      const roofs=cave.floors.filter(b=>b.kind==='roof'&&Math.abs(b.x-s.x)<b.w*.5&&Math.abs(b.z-s.z)<b.d*.5)
      assert.ok(roofs.length>0&&s.grounded)
      near(s.y-eye,Math.max(...roofs.map(b=>b.y+b.h/2)),'on the solid cap')
    }
  }
})

test('Cave: offset skylight shelves support landings but leave the shaft and bridge open',()=>{
  for(const [x,z,top] of [
    [-4.77,13.04,14.07],[-3.93,13.04,null],
    [7.45,5.85,14.04],[5.95,5.85,null],[0,7,null],[0,10,10.38],
  ] as const){
    const s=placed(x,z,45)
    stepExplorer(s,{toggleFlight:true},1/30)
    for(let i=0;i<90;i++)stepExplorer(s,{},1/20)
    assert.ok(!s.flying)
    assert.equal(s.grounded,top!==null,'grounded at '+[x,z])
    near(s.y,top===null?float:top+eye,'landing at '+[x,z])
  }
})
