import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,nearby,world} from '../src/index.js'
import {clear} from '../src/collision.js'
import {docksPad,sanhokSites} from '../src/sanhok.js'

test('Monsoon: players can reach each district’s supplies from the street after opening doors',()=>{
  const s=createGame({mode:'br',brMap:'sanhok',bots:false,teamSize:1,difficulty:'normal',seed:71},
    [{id:'pilot',name:'Pilot',team:0}])
  const map=world('sanhok'),p=s.players[0]
  // Elsewhere we test the individual door prompts and opening them. Here
  // catch closed courtyards and passages pinched off by scenery or cars.
  for(const b of map.boxes)if(b.kind==='door')s.doors[b.id]=true
  p.motion='ground'
  for(const {x,z,elevation:y,radius,name} of [...sanhokSites,docksPad]){
    // These pads have a constant grade. Sample every half metre, narrower
    // than the standing player's diameter, with no diagonal corner cuts.
    const r=radius*2,width=2*r+1,mid=r*width+r
    const visit=new Uint8Array(width*width),queue=[mid]
    visit[mid]=2
    for(let i=0;i<queue.length;i++){
      const k=queue[i]
      for(const j of [k-1,k+1,k-width,k+width]){
        if(visit[j])continue
        const u=j%width-r,v=Math.floor(j/width)-r
        if(u*u+v*v>=r*r)continue
        visit[j]=1
        if(clear(s,x+u/2,y,z+v/2,1.82)){visit[j]=2; queue.push(j)}
      }
    }
    p.y=y
    for(const item of s.loot){
      if(Math.hypot(item.x-x,item.z-z)>radius-1)continue
      const anchor=mid+Math.round((item.x-x)*2)+Math.round((item.z-z)*2)*width
      let found=false
      for(let dz=-5;dz<=5&&!found;dz++)for(let dx=-5;dx<=5;dx++){
        const j=anchor+dz*width+dx
        if(visit[j]!==2)continue
        p.x=x+(j%width-r)/2
        p.z=z+(Math.floor(j/width)-r)/2
        if(nearby(s,p,[item]).length){found=true;break}
      }
      assert.ok(found,name+' unreachable '+item.item+' at '+item.x+','+item.z)
    }
  }
})
