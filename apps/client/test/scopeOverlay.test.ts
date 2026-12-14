import assert from 'node:assert/strict'
import test from 'node:test'
import {createGame,defaultKit,optics,weapon} from '@rift/game'
import {Controls,parsePrefs,preferences} from '../src/controls.js'
import {scopeMarkup} from '../src/scopeOverlay.js'
import {itemArt} from '../src/itemArt.js'

test('lens presentation follows the installed optic, not the current magnification',()=>{
  const thumbnails=new Set<string>(),frames=new Set<string>()
  for(const [id,range] of Object.entries(optics)){
    const thumb=decodeURIComponent(itemArt(id))
    assert.match(thumb,new RegExp(range.max+'×'))
    thumbnails.add(thumb)
    for(let zoom=range.min;zoom<=range.max;zoom++){
      const frame=scopeMarkup(range,zoom)
      assert.match(frame,new RegExp('>'+zoom+'×</text>'))
      assert.doesNotMatch(frame,/NaN|undefined/)
      frames.add(frame.replace(/<text.*?<\/text>/g,''))
    }
  }
  assert.equal(thumbnails.size,5)
  // Three fixed faces and nine variable positions with distinct dial indicators.
  assert.equal(frames.size,12)
})

test('frame shading leaves the original center clear without filters or repeated decoration',()=>{
  const aperture={2:397,3:384,4:375,6:366,8:357}
  for(const range of Object.values(optics)){
    const svg=scopeMarkup(range,range.max)
    assert.ok(svg.includes('<circle r="'+aperture[range.max]+'" fill="url(#lensTint)"'))
    assert.match(svg,/<radialGradient id="lensTint">\s*<stop offset="\.72" [^>]*stop-opacity="0"/)
    assert.doesNotMatch(svg,/<(?:animate\w*|filter|image|mask)\b/)
    // Budget visible primitives, not definitions or individual gradient stops.
    assert.ok((svg.match(/<(?:path|circle|rect|text)\b/g)??[]).length<=36)
  }
})

test('old preferences are valid and 5x/7x steps use their own lens setting without losing camera input',()=>{
  const legacy={...preferences(),values:{zoom3:5,zoom4:15,zoom5:50,zoom6:85}}
  const c=new Controls(parsePrefs(JSON.stringify(legacy)))
  const p=createGame({mode:'training',seed:42,difficulty:'normal',bots:false,teamSize:1},
    [{id:'p',name:'P',team:0,kit:defaultKit()}]).players[0]
  c.player=()=>p
  assert.equal(c.prefs.values.zoom6,85)
  assert.equal(c.prefs.values.zoom8,60)
  c.route('Mouse2',true,50)
  c.route('Mouse2',false,100)
  for(const [id,range] of Object.entries(optics)){
    p.slots[1]=weapon('prism',[id])
    const sensitivity=c.prefs.values[`zoom${range.max}`]
    for(let zoom=range.min;zoom<=range.max;zoom++){
      c.yaw=c.pitch=0
      c.look(10,10,zoom)
      assert.ok(Number.isFinite(c.yaw)&&Number.isFinite(c.pitch))
      assert.ok(Math.abs(c.yaw*zoom-10*.0023*.6*sensitivity/100)<1e-8,id+' '+zoom)
    }
  }
})
