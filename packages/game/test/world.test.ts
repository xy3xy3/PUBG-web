import test from 'node:test'
import assert from 'node:assert/strict'
import { architecture, createGame, neutral, predict, world, ground } from '../src/index.js'
import { clear } from '../src/collision.js'

for (const mode of ['br','training','tdm'] as const) {
  test(mode+' has clear spawns, accessible loot, entrances and two-way stairs',()=>{
    const s=createGame({mode,bots:false,seed:1,difficulty:'easy',teamSize:1},[{id:'test',name:'Test',team:0}])
    const p=s.players[0], map=world(mode)
    s.phase='playing'
    for (const {x,z} of [...map.spawns,...map.loot])
      assert.ok(clear(s,x,ground(mode,x,z),z,1.82,.22),'blocked at '+x+','+z)
    for (const b of architecture(mode)) {
      const door=b.parts.find(v=>v.kind==='door')!
      s.doors[door.id]=true
      Object.assign(p,{x:b.x,y:b.y,z:door.z+b.front,vx:0,vy:0,vz:0,motion:'ground'})
      const walk=(yaw:number,meters:number)=>{
        const ticks=Math.ceil(30*meters/3)+6
        for(let k=0;k<ticks;k++) predict(s,p,{...neutral(),yaw,moveZ:1},1/30)
      }
      walk(b.front===1?0:Math.PI,2.1)
      assert.ok((p.z-door.z)*b.front<-1)
      for(let floor=1;floor<b.levels;floor++) {
        const upper=b.y+b.h*floor
        Object.assign(p,{x:b.x-3.9,y:upper-b.h,z:b.z-b.front*(b.d/2-1.3),vx:0,vy:0,vz:0})
        walk(Math.PI/2,7.6)
        assert.ok(p.x>b.x+3.4 && Math.abs(p.y-upper)<.01,'blocked going up at '+b.x+','+b.z)
        walk(-Math.PI/2,8.7)
        assert.ok(p.x<b.x-3.4 && Math.abs(p.y-(upper-b.h))<.01,'blocked going down at '+b.x+','+b.z)
      }
    }
  })
}
