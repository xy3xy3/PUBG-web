import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh} from 'three'
import {createGame,inletBridge,landingHeight,world} from '@rift/game'
import {BodyMotion} from '../src/scene/bodyMotion.js'

const roof=world('br').boxes.find(b=>b.kind==='roof')!

function rig({x,z}:{x:number;z:number}){
  const state=createGame({mode:'br',teamSize:1,seed:31,bots:false,difficulty:'normal'},
    [{id:'a',name:'Pilot',team:0}])
  const floor=landingHeight(state,x,z)
  const p=state.players[0]
  Object.assign(p,{x,z,motion:'chute',deploy:1,vy:-4,wing:{turn:0,bank:0,swing:0,rate:0,trim:-.64}})
  const parts:Record<string,Mesh[]>={}
  const body=new BodyMotion({get(key){
    const mesh=new Mesh()
    ;(parts[key]??=[]).push(mesh)
    return mesh
  }},new Group(),'br')
  const chest=new Mesh(),head=new Mesh()
  function tick(clearance:number,time:number){
    p.y=floor+clearance
    body.update(p,1/60,time,chest,head,false,state)
    return parts.boot.map((boot,i)=>{
      const hip=parts.thigh[i].position,knee=parts.lowerLeg[i].position
      assert.ok(Math.abs(hip.distanceTo(knee)-.437)<1e-6)
      assert.ok(Math.abs(knee.distanceTo(boot.position)-.421)<1e-6)
      assert.ok(knee.x*hip.x>0&&boot.position.x*hip.x>0)
      return {hip:hip.clone(),knee:knee.clone(),heel:boot.position.clone(),pitch:boot.rotation.x}
    })
  }
  return {p,tick,body}
}

test('a remote canopy pilot draws both knees and heels up near the ground, roof or bridge',()=>{
  for(const site of [{x:0,z:0},roof,inletBridge]){
    const {tick}=rig(site)
    // Wide sample gaps mimic pilots entering the visible set mid-flight.
    const high=tick(9,0),mid=tick(3.5,1),low=tick(1,2)
    for(const i of [0,1]){
      assert.ok(low[i].knee.y>high[i].knee.y+.08)
      assert.ok(mid[i].heel.y>high[i].heel.y+.04&&low[i].heel.y>mid[i].heel.y+.04)
      assert.ok(Math.abs(low[i].heel.x)<Math.abs(high[i].heel.x))
    }
  }
})

test('an overhead deck cannot trigger the landing pose; a cut releases it',()=>{
  const {p,tick,body}=rig(inletBridge)
  tick(6-inletBridge.y,0)
  assert.equal(body.approach,0)
  tick(1,1)
  assert.equal(body.approach,1)
  p.motion='air'
  p.chuteReleased=true
  delete p.wing
  delete p.deploy
  tick(.9,1+1/60)
  assert.ok(body.approach>0&&body.approach<1)
  for(let n=2;n<=20;n++)tick(1-n/21,1+n/60)
  assert.ok(body.approach<.01)
})

test('a continuous approach does not snap the boots at touchdown or leave them suspended',()=>{
  const {p,tick}=rig(roof)
  let previous=tick(6,0)
  for(let frame=1;frame<=150;frame++){
    if(frame===90){
      p.motion='ground'
      p.vy=0
      delete p.wing
      delete p.deploy
    }
    const legs=tick(Math.max(0,6-frame/15),frame/60)
    for(const i of [0,1]){
      assert.ok(legs[i].heel.distanceTo(previous[i].heel)<.14)
      if(frame>=75&&frame<90){
        // Through the last quarter-second, let the lower leg hang almost
        // vertically and show a level sole rather than a pointed toe.
        const {hip,knee,heel,pitch}=legs[i]
        const angle=hip.clone().sub(knee).angleTo(heel.clone().sub(knee))*180/Math.PI
        assert.ok(angle>88&&angle<105)
        assert.ok(knee.y-heel.y>.39&&Math.abs(pitch)<.1)
      }
      if(frame===150)assert.ok(legs[i].heel.y<.12)
    }
    previous=legs
  }
})
