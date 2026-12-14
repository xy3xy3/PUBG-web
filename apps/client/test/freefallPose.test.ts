import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Group} from 'three'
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
        assert.ok(parts.glove[1].position.x>.68&&ankle.x>.3)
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
