import test from 'node:test'
import assert from 'node:assert/strict'
import {exteriorAnchors,exteriorBlueprint,exteriorActiveBridges,exteriorActiveRoads,exteriorRoads} from '@rift/game'
import {exteriorChartNetwork} from '../src/exteriorChartNetwork.js'
import {landCover} from '../src/exteriorSkin.js'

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

test('Paradise: the north chart road and 3D road atlas agree, with no paint at the retired fork',()=>{
  const map='sanhok',c=exteriorAnchors(map).find(p=>p.name==='Paradise Resort')!
  const roads=exteriorActiveRoads(map),i=roads.findIndex(r=>r.id==='sanhok-route-4')
  const old=exteriorRoads(map).find(r=>r.id==='sanhok-route-4')!.points[1]
  const near=roads[i].points.find(p=>Math.hypot(p.x-c.east-15,p.z-c.south+136)<7)!
  assert.ok(near)
  const width=768,scale=width/exteriorBlueprint[map].extent
  const project=(p:typeof old)=>[width*.5+p.x*scale,width*.5+p.z*scale]
  const chart=exteriorChartNetwork(map,width).roads[i]
  assert.ok(chart.some(q=>q.every((value,index)=>Math.abs(value-project(near)[index])<1e-8)))
  assert.ok(chart.every(q=>q.some((value,index)=>Math.abs(value-project(old)[index])>1)))
  const {mask}=landCover(map)
  try{
    const {data,width:n}=mask.image as {data:Uint8Array;width:number},k=n/exteriorBlueprint[map].extent
    const red=(p:typeof old)=>data[2*(Math.floor(p.z*k+n/2)*n+Math.floor(p.x*k+n/2))]
    assert.ok(red(near)>100,'new active chart road is missing from the 3D atlas')
    assert.equal(red(old),0,'retired road is still painted through the courtyard')
  }finally{mask.dispose()}
})
