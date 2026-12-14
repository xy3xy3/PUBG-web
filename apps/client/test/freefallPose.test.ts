import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Group,Vector3} from 'three'
import {createGame,type Player} from '@rift/game'
import {BodyMotion,transformPoint} from '../src/scene/bodyMotion.js'

const initial=createGame({mode:'training',teamSize:1,seed:7,bots:false,difficulty:'normal'},
  [{id:'a',name:'Pilot',team:0}]).players[0]

function rig(pitch:number){
  const p:Player={...initial,motion:'fall',slot:0,pitch,sprint:pitch<-.7,vz:-18,vy:-32}
  const chest=new Mesh(),head=new Mesh(),tool=new Group(),aid=new Group()
  const parts:Record<string,Mesh[]>={}
  const body=new BodyMotion({get(id:string){
    const mesh=new Mesh()
    ;(parts[id]??=[]).push(mesh)
    return mesh
  }},new Group(),'br')
  function tick(frame:number){
    body.update(p,1/60,frame/60,chest,head,false)
    body.reach(p,chest,tool,aid,false,0)
  }
  tick(0)
  return {p,chest,parts,tick}
}

test('freefall spreads both arms and folds both shins, then streams feet together above the head',()=>{
  for(const pitch of [0,-1.5]){
    const {chest,parts,tick}=rig(pitch)
    for(let i=0;i<150;i++){
      tick(i)
      for(const id of ['glove','arm','lowerLeg','boot']){
        const [left,right]=parts[id].map(m=>m.position)
        assert.ok(left.clone().setX(-left.x).distanceTo(right)<1e-6)
      }
      const ankle=parts.boot[1].position
      if(!pitch){
        // The spread now ends at the fingers, not the old closed grip.
        const palm=parts.glideGlove[1]
        const tip=new Vector3(0,0,-.13).applyQuaternion(palm.quaternion).add(palm.position)
        assert.ok(tip.x>.68&&ankle.x>.3)
        assert.ok(ankle.y>parts.lowerLeg[1].position.y+.25)
      }else{
        assert.ok(parts.glove[1].position.x<.4&&ankle.x<.15)
        assert.ok(ankle.y>transformPoint(chest,0,.731,-.034).y+1.4)
      }
    }
  }
})

test('opening from a dive recovers each hand without folding the elbow around the shoulder',()=>{
  for(const pitch of [0,-.7,-1.25,-1.5]){
    const {p,parts,tick}=rig(pitch)
    p.motion='chute'
    for(let i=1;i<=60;i++){
      p.deploy=Math.min(1,i/48)
      const prev=parts.arm[1].position.clone()
      tick(i)
      assert.ok(parts.arm[1].position.distanceTo(prev)<.18)
      assert.ok(parts.glove[1].position.distanceTo(parts.sleeve[1].position)>.43)
    }
  }
})

test('the open palms follow the forearms, facing down in a glide and inwards beside the hips in a dive',()=>{
  const {p,parts,tick}=rig(0)
  for(let frame=0;frame<=100;frame++){
    p.pitch=-1.5*Math.min(1,frame/60)
    tick(frame)
    for(const [i,hand] of parts.glideGlove.entries()){
      const side=i?1:-1
      const forward=new Vector3(0,0,-1).applyQuaternion(hand.quaternion)
      const back=new Vector3(0,1,0).applyQuaternion(hand.quaternion)
      const thumb=new Vector3(hand.scale.x,0,0).applyQuaternion(hand.quaternion)
      const elbow=parts.arm[i].position
      const forearm=hand.position.clone().sub(elbow).normalize()
      assert.ok(hand.visible&&!parts.glove[i].visible)
      assert.deepEqual(hand.position,parts.glove[i].position)
      assert.ok(forward.dot(forearm)>.99)
      if(!frame){
        assert.ok(back.y>.95&&thumb.x*side<-.85)
        assert.ok(-forearm.z>.85&&elbow.x*side>.48)
      }
      if(frame===100)assert.ok(back.x*side>.9&&forearm.y>.9)
    }
  }
})

test('open hands close at the risers, leave ground grips alone and are reused on re-entry',()=>{
  const {p,parts,tick}=rig(-.4)
  const palms=[...parts.glideGlove]
  p.motion='chute'
  for(const [i,u] of [0,.08,.14,.6,1].entries()){
    p.deploy=u
    tick(i+1)
    for(const [j,hand] of palms.entries()){
      assert.equal(hand.visible,u<.14)
      assert.equal(parts.glove[j].visible,u>=.14)
    }
  }
  p.motion='ground'
  tick(6)
  assert.ok(parts.glove.every(m=>m.visible)&&palms.every(m=>!m.visible))
  p.motion='fall'
  tick(7)
  assert.equal(parts.glideGlove.length,2)
  assert.ok(palms.every(m=>m.visible))
})
