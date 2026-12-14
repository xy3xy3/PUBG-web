import assert from 'node:assert/strict'
import test from 'node:test'
import {architecture,createGame,ground,neutral,predict,world} from '../src/index.js'
import {monsoonMinorSites as sites} from '../src/monsoonMinor.js'

function start(){
  const s=createGame({mode:'br',brMap:'sanhok',seed:29,bots:false,difficulty:'normal',teamSize:1},
    [{id:'p',name:'Visitor',team:0},{id:'q',name:'Other',team:1}])
  s.phase='playing'
  return s
}

test('Minor sites remain separate from district authority and contain dry doors and supplies',()=>{
  const map=world('sanhok')
  for(const p of sites){
    assert.equal(map.places.some(l=>l.name===p.name),false)
    assert.deepEqual(map.landmarks?.find(l=>l.name===p.name),p)
    const near=(l:{x:number;z:number})=>Math.hypot(l.x-p.x,l.z-p.z)<38
    assert.ok(architecture('sanhok').filter(b=>near(b)&&b.y>1).length>=2,p.name)
    assert.ok(map.loot.filter(l=>near(l)&&ground('sanhok',l.x,l.z)>1).length>=4,p.name)
    assert.ok(!world('br').landmarks?.some(l=>l.name===p.name))
  }
})

test('salt piles protrude above the water in both coastal saltworks',()=>{
  const [,lakawi,tambang]=sites
  for(const p of [lakawi,tambang]){
    const caps=world('sanhok').boxes.filter(b=>b.kind==='poi-salt'&&Math.hypot(b.x-p.x,b.z-p.z)<39&&b.y+b.h>=.30)
    assert.ok(caps.length>=8,p.name)
  }
})

function walk(s:ReturnType<typeof start>,x:number,z:number) {
  const p=s.players[0]
  for(let i=0;i<20;i++)predict(s,p,neutral(),1/30)
  const yaw=Math.atan2(x-p.x,p.z-z)
  const distance=()=>Math.hypot(p.x-x,p.z-z)
  for(let i=0,limit=Math.ceil(distance()*14)+20;i<limit&&distance()>.38;i++){
    predict(s,p,{...neutral(),moveZ:1,yaw},1/30)
    assert.ok(p.motion==='ground'&&p.y>0,`not a dry walk at ${p.x},${p.z}`)
  }
  assert.ok(distance()<=.38,`blocked approaching ${x},${z}: ${p.x},${p.z}`)
}

test('Lakawi, Tambang and Ban Tai have dry continuous deck routes',()=>{
  const [,l,t,,b]=sites
  for(const [p,y,route] of [
    [l,2.2,[[-10,-6],[21,-6],[21,8],[-10,8]]],
    [t,2.9,[[-28,3],[-28,17]]],
    [b,4,[[4,-13],[4,21]]]
  ] as const){
    const s=start(),[u,v]=route[0]
    Object.assign(s.players[0],{x:p.x+u,z:p.z+v,y,motion:'ground'})
    for(const [x,z] of [...route.slice(1),...route.slice(0,-1).reverse()])walk(s,p.x+x,p.z+z)
  }
})

test('Lakawi: walk from the bank under the shelter and return by either outer pier',()=>{
  const [,l]=sites
  const roof=world('sanhok').boxes.find(b=>b.kind==='poi-wood'&&b.x===l.x+12.2&&b.z===l.z+1)
  assert.ok(roof&&roof.y>2.2+2.5&&ground('sanhok',roof.x,roof.z)<0)
  for(const v of [-6,8]){
    const s=start(),p=s.players[0]
    Object.assign(p,{x:l.x-10,z:l.z+1,y:2.2,motion:'ground'})
    for(const [u,w] of [[12.2,1],[21,1],[21,v],[4,v],[4,1],[-10,1]]){
      walk(s,l.x+u,l.z+w)
      assert.ok(Math.abs(p.y-2.2)<.01,'fell off the timber deck')
    }
  }
})
