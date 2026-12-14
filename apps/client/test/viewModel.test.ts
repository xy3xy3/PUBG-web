import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {CROUCH_CARRY_SECONDS,createGame,fits,guns,weapon,type Weapon} from '@rift/game'
import {ViewModel,type Models} from '../src/scene/pilot.js'
import {kitModel} from '../src/scene/kitModels.js'

test('the red dot and holo stay clear of foreground geometry through a burst',()=>{
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:2},[{name:'Pilot',id:'p',team:0}])
  const p=s.players[0]
  p.aim='ads'
  p.zoom=1.6
  const material=new T.MeshBasicMaterial()
  // Exercise real sight geometry and animation without loading canvas textures.
  const view=new ViewModel({
    get:()=>new T.Mesh(),tailor(){},cell:()=>null,
    tool:(w:Weapon)=>kitModel(w.id,w.mods,true).mesh(material)
  } as unknown as Models)
  const renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
  const ray=new T.Raycaster()
  for(const id of Object.keys(guns))for(const optic of ['dot','holo']){
    if(!fits(weapon(id),optic))continue
    p.slots[p.slot]=weapon(id,[optic])
    for(const [chain,recoil,sinceShot] of [[0,0,0],[1,.024,0],[18,.167,.033],[20,.23,.1]]){
      Object.assign(p,{chain,recoil,sinceShot})
      s.time+=1/30
      view.render(renderer,p,1.5,1,1/30,s.time)
      for(const y of [-.015,0,.015]){
        ray.setFromCamera(new T.Vector2(0,y),view.camera)
        assert.equal(ray.intersectObjects(view.scene.children).length,0,`${id} ${optic} chain ${chain} y ${y}`)
      }
    }
  }
})

test('first-person slide dip moves only the low carry, never the sight framing',()=>{
  const s=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:2},
    [{name:'Pilot',id:'p',team:0}])
  const p=s.players[0]
  Object.assign(p,{motion:'ground',stance:'stand',yaw:0,vz:-4.8})
  const fixture=(ads:boolean,slide:boolean)=>{
    const gear=new T.Mesh()
    const view=new ViewModel({get:()=>new T.Mesh(),tailor(){},cell:()=>null,tool:()=>gear} as unknown as Models)
    const renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
    p.aim=ads?'ads':'hip'
    p.crouchCarry=slide?CROUCH_CARRY_SECONDS*.6:undefined
    view.render(renderer,p,1.5,ads?1:0,1/60,1,s)
    return gear.parent!.position.clone()
  }
  const normal=fixture(false,false),low=fixture(false,true)
  assert.ok(low.y<normal.y-.025)
  assert.ok(low.z>normal.z+.015)
  assert.deepEqual(fixture(true,false),fixture(true,true))
})
