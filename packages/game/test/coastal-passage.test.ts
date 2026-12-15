import test from 'node:test'
import assert from 'node:assert/strict'
import {createGame,inletBridge,neutral} from '../src/index.js'
import {advanceBoat} from '../src/motorboat.js'

type Waypoint=readonly [x:number,z:number]

// A clear bridge centre is not enough. The shoulders of the access road
// used to cut off *both* exits of the inlet about 20 m from the deck.
const inlet:Waypoint[]=[[107,110],[124,125],[129,145],[inletBridge.x,inletBridge.z],[129,196]]
const routes:{name:string;from:'inlet'|'lake';path:Waypoint[]}[]=[
  {name:'inlet to western sea',from:'inlet',path:[[123,213],[103,220],[60,217],[0,206],[-55,209],
    [-104,217],[-158,235],[-200,265],[-300,318]]},
  {name:'inlet to eastern sea',from:'inlet',path:[[133,221],[150,236],[179,238],[212,240],[239,230],
    [267,237],[307,273],[360,285]]},
  {name:'northern lake to estuary',from:'lake',path:[[57,-119],[0,-111],[-40,-116],[-105,-107],[-155,-112],
    [-190,-110],[-245,-96],[-286,-102],[-330,-108],[-430,-113]]}
]

for(const {name,path,from} of routes)for(const reverse of [false,true]){
  test('coastal passage: '+name+(reverse?' (return)':''),()=>{
    const s=createGame({mode:'br',brMap:'br',teamSize:1,bots:false,difficulty:'normal',seed:42},[])
    const boat=s.cars.find(c=>c.id==='boat8')
    assert.ok(boat,'inland launch must exist')
    const route:Waypoint[]=from==='inlet'?[[boat.x,boat.z],...inlet,...path]:[...path]
    if(reverse)route.reverse()
    // Use the real mooring and heading for departures; reverse legs and
    // the northern river start in open water, facing the first waypoint.
    if(reverse||from==='lake'){
      const [[x,z],[nextX,nextZ]]=route
      Object.assign(boat,{x,z,yaw:Math.atan2(nextX-x,z-nextZ)})
    }
    const input=neutral()
    input.moveZ=.35 // 7 m/s, slow enough to round the narrows
    let ticks=0
    for(const [x,z] of route.slice(1)){
      while(Math.hypot(boat.x-x,boat.z-z)>5){
        const delta=Math.atan2(x-boat.x,boat.z-z)-boat.yaw
        input.moveX=Math.min(1,Math.max(-1,3*Math.atan2(Math.sin(delta),Math.cos(delta))))
        // Use the normal steering limits, turn inertia, nine-point hull
        // depth test and swept collision instead of teleporting between probes.
        advanceBoat(s,boat,input,1/30)
        if(!boat.speed||++ticks>4500)
          assert.fail(`stuck at ${boat.x.toFixed(1)},${boat.z.toFixed(1)} heading to ${x},${z}`)
      }
    }
  })
}
