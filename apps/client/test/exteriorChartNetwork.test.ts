import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorBlueprint,exteriorActiveBridges,exteriorActiveRoads} from '@rift/game'
import {exteriorChartNetwork} from '../src/exteriorChartNetwork.js'

for(const map of ['br','sanhok'] as const){
  test(map+': chart highlights just the metric deck and keeps every dry approach a road',()=>{
    const width=768,metres=exteriorBlueprint[map].extent/width
    const {roads,bridges}=exteriorChartNetwork(map,width)
    const deck=exteriorActiveBridges(map),routes=exteriorActiveRoads(map)
    const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
    assert.equal(roads.length,routes.length)
    assert.equal(bridges.length,deck.length)
    for(const [i,road] of routes.entries()){
      assert.equal(roads[i].length,road.points.length)
      for(const [k,p] of road.points.entries()){
        close((roads[i][k][0]-width/2)*metres,p.x)
        close((roads[i][k][1]-width/2)*metres,p.z)
      }
    }
    for(const [i,b] of deck.entries()){
      const [[u,v],[x,y]]=bridges[i]
      close(Math.hypot(x-u,y-v)*metres,b.length)
      close((x-u)*metres,b.length*b.dx)
      close((y-v)*metres,b.length*b.dz)
      close(((u+x)-width)*metres*.5,b.x)
      close(((v+y)-width)*metres*.5,b.z)
      for(const [end,point] of [[0,[u,v]],[1,[x,y]]] as const){
        const k=routes.findIndex(r=>r.id===b.id+(end?'-out':'-in'))
        if(k<0)continue // A bridge may start exactly at a road junction.
        const joint=roads[k][end?0:roads[k].length-1]
        close(joint[0],point[0]);close(joint[1],point[1])
      }
    }
  })
}
