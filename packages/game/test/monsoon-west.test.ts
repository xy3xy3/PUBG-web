import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,ground,neutral,predict} from '../src/index.js'

// Walk continuously, without jumps or teleports between waypoints. Both
// a blocked upper flight and a cosmetic (non-solid) roof must fail this.
function walk(x:number,z:number,start:[number,number],path:[number,number,number][]){
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,seed:1,teamSize:1,difficulty:'normal'},
    [{id:'guest',name:'Guest',team:0}])
  const p=s.players[0],y=ground('sanhok',x,z)
  s.phase='playing'
  Object.assign(p,{x:x+start[0],y,z:z+start[1],vx:0,vy:0,vz:0,motion:'ground'})
  for(const [dx,dz,height] of path){
    const u=x+dx,v=z+dz,distance=()=>Math.hypot(u-p.x,v-p.z)
    const ticks=40+Math.ceil(25*distance())
    for(let n=0;n<ticks&&distance()>.12;n++)
      predict(s,p,{...neutral(),walk:true,moveZ:1,yaw:Math.atan2(u-p.x,p.z-v)},1/30)
    assert.ok(distance()<.15&&Math.abs(p.y-y-height)<.01&&p.motion==='ground',
      'blocked en route to '+[u,v,y+height]+' at '+[p.x,p.z,p.y])
  }
}

test('Ruins: ascend either stair, cross the upper terrace and return by the opposite stair',()=>{
  for(const sign of [-1,1])walk(-201,90,[29*sign,-20],[
    [17*sign,-20,4],[0,-20,7],[-17*sign,-20,4],[-29*sign,-20,0]
  ])
})

test('Ruins: the chambers beneath the terrace connect to the street and garden',()=>{
  walk(-201,90,[0,-35],[[0,35,0],[0,-20,0],[16,-20,0],[-16,-20,0]])
})

test('Camp Alpha: the watch deck is accessible on foot from the yard',()=>{
  walk(-302,-111,[-13,-4],[[-13,-15,3],[-13,-4,0]])
})

test('Camp Alpha: walk out the east gate, over both slopes and back to the yard',()=>{
  walk(-302,-111,[0,0],[
    [34.5,0,0],[34.5,-7.5,2.5],[34.5,-15,0],
    [34.5,-7.5,2.5],[34.5,0,0],[0,0,0]
  ])
})

test('Ha Tinh: the covered market aisle is open end to end',()=>{
  walk(-195,-179,[5,-10],[[34,-10,0],[5,-10,0]])
})
