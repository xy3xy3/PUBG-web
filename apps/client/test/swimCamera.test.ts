import test from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera} from 'three'
import {createGame,eye,type Player,type State} from '@rift/game'
import {Renderer,type View} from '../src/render.js'
import {AerialCamera} from '../src/aerialCamera.js'

function swimCamera(aspect:number,fpp=false){
  const s=createGame({mode:'br',brMap:'sanhok',seed:7,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'P',team:0}])
  const p=Object.assign(s.players[0],{motion:'swim' as const,x:30,z:390,y:-1.22,vz:-3.5,slot:0,yaw:0,pitch:0})
  const camera=new PerspectiveCamera(65,aspect,.043,2800)
  const renderer=Object.assign(Object.create(Renderer.prototype),{camera,stride:0,angle:0,aerialCamera:new AerialCamera()}) as {
    frame(s:State,p:Player,v:View,dt:number):{first:boolean}
  }
  const view:View={fov:69,fpp,pitch:0,yaw:0,zoom:1,quality:'high',shadows:false,distance:200,scale:1,aa:false,post:false}
  return {p,camera,sample(pitch:number){
    p.pitch=view.pitch=pitch
    view.yaw=p.yaw
    return renderer.frame(s,p,view,1/60)
  }}
}

test('switching strokes and looking up cannot dunk the chase camera or flicker the reflection',()=>{
  for(const aspect of [16/9,390/844]){
    const {p,camera,sample}=swimCamera(aspect)
    for(const pitch of [0,.329,.341,.375,.3786,.9,1.49]){
      for(let i=0;i<90;i++){
        p.sprint=i>=30&&i<60
        p.vz=p.sprint?-4.375:-3.5
        assert.equal(sample(pitch+(i%2?.001:-.001)).first,false)
        assert.ok(camera.position.y>.1)
      }
    }
  }
})

test('only diving and surfacing cross the waterline, without moving the first-person eye',()=>{
  for(const fpp of [false,true])for(const pitch of [-1.49,-.9,0,.9,1.49]){
    const {p,camera,sample}=swimCamera(16/9,fpp)
    let crossings=0,under=false
    for(let i=0;i<=120;i++){
      p.y=-1.22-(60-Math.abs(60-i))*2.2/60
      p.yaw=i/20
      assert.equal(sample(pitch).first,fpp)
      if(!fpp){
        const rear=(camera.position.z-p.z)*Math.cos(p.yaw)-(camera.position.x-p.x)*Math.sin(p.yaw)
        assert.ok(rear>.5,'camera swung ahead of the swimmer or collapsed')
      }
      const wet=camera.position.y<0
      if(Math.abs(eye(p).y)>1e-6)assert.equal(wet,eye(p).y<0)
      else assert.ok(Math.abs(camera.position.y)<1e-6)
      if(fpp)assert.ok(camera.position.distanceTo(eye(p))<1e-6)
      if(under!==wet)crossings++
      under=wet
    }
    assert.equal(crossings,2)
  }
})
