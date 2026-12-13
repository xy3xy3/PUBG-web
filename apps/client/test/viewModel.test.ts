import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,fits,guns,weapon,type Weapon} from '@rift/game'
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
