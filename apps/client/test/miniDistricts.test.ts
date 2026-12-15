import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from '@rift/game'
import {setLanguage} from '../src/i18n.js'
import {drawMiniDistricts} from '../src/miniDistricts.js'

function paint(x:number,z:number,width:number,map:'br'|'sanhok'='br'){
  const grid:number[]=[],names:{text:string;x:number;y:number;max:number}[]=[]
  const unit=180/width
  const ctx={
    save(){},restore(){},beginPath(){},stroke(){},lineTo(){},strokeText(){},
    moveTo(a:number,b:number){if(b===z-90)grid.push((a-x)/unit)},
    measureText(name:string){return {width:name.length*6*unit}},
    fillText(text:string,a:number,b:number,max:number){
      names.push({text,x:(a-x)/unit,y:(b-z)/unit,max:max/unit})
    }
  } as unknown as CanvasRenderingContext2D
  drawMiniDistricts(ctx,world(map),{x,z},90,unit)
  return {grid,names}
}
test('island grid and district names move with terrain and scale together on N expansion',()=>{
  const a=paint(0,0,180),b=paint(12,4,180),c=paint(12,4,360)
  assert.equal(a.names[0].text,'Relay City')
  assert.equal(b.names[0].x,a.names[0].x-12)
  assert.equal(b.names[0].y,a.names[0].y-4)
  assert.equal(c.names[0].x,2*b.names[0].x)
  assert.equal(c.names[0].y,2*b.names[0].y)
  assert.deepEqual(b.grid,a.grid.map(v=>v-12))
  assert.deepEqual(c.grid,b.grid.map(v=>v*2))
  assert.ok(a.grid.includes(0)&&a.grid.includes(world('br').radius/8))
})
test('compact minimap limits text to one localized district, away from center and edges',()=>{
  setLanguage('zh-CN')
  try{
    for(const site of world('br').places){
      const labels=paint(site.x,site.z,72).names
      assert.equal(labels.length,1)
      assert.notEqual(labels[0].text,site.name)
      assert.ok(labels[0].max<52)
      assert.ok(labels[0].y>12)
      // The current settlement must not cover the arrow or the rim. A
      // neighboring district may legitimately supply the one visible label.
      for(const nearby of [paint(site.x,site.z+32,72),paint(site.x+88,site.z,72)]){
        assert.ok(nearby.names.length<=1)
        assert.ok(!nearby.names.some(label=>label.text===labels[0].text))
      }
    }
  }finally{setLanguage('en')}
})

test('Monsoon minimap pins each district to its own world, not the Skeld atlas',()=>{
  for(const {x,z,name} of world('sanhok').places){
    const {names}=paint(x,z,180,'sanhok')
    assert.equal(names.length,1)
    assert.equal(names[0].text,name)
    assert.equal(names[0].x,0)
  }
})

test('the first-island minimap can label new districts in Chinese',()=>{
  setLanguage('zh-CN')
  try{
    for(const label of [{name:'Academy',text:'学院'},{name:'Airfield',text:'南岛机场'}]){
      const site=world('br').landmarks!.find(place=>place.name===label.name)!
      assert.deepEqual(paint(site.x,site.z,72).names.map(n=>n.text),[label.text])
    }
  }finally{setLanguage('en')}
})
