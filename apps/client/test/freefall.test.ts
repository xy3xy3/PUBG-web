import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Mesh} from 'three'
import {createGame,type Player} from '@rift/game'
import {BodyMotion} from '../src/scene/bodyMotion.js'

function flyer(){
  const p:Player={...createGame({mode:'training',seed:14,bots:false,difficulty:'normal',teamSize:1},
    [{id:'p',name:'Pilot',team:0}]).players[0],motion:'fall',pitch:0,yaw:0,vz:-18,vy:-32,slot:0}
  const root=new Group(), chest=new Mesh(),head=new Mesh(),tool=new Group(),aid=new Group()
  const parts=new Map<string,Mesh[]>()
  const body=new BodyMotion({get(key){
    const mesh=new Mesh()
    if(!parts.has(key))parts.set(key,[])
    parts.get(key)!.push(mesh)
    return mesh
  }},root,'br')
  const tick=(t:number,dt=1/60)=>{
    body.update(p,dt,t,chest,head,false)
    body.reach(p,chest,tool,aid,false,0)
  }
  return {p,chest,parts,tick}
}

test('spread freefall keeps a symmetric silhouette and deep dive tucks both legs and arms',()=>{
  const {p,chest,parts,tick}=flyer()
  tick(0)
  const span=(key:string)=>{
    const [l,r]=parts.get(key)!
    return Math.abs(r.position.x-l.position.x)
  }
  const boots=span('boot'),hands=span('glove')
  assert.ok(boots>.55&&hands>1.25)
  assert.ok(chest.rotation.x< -1.2&&chest.rotation.x> -1.5)
  for(let i=1;i<=24;i++){
    tick(i/60)
    for(const key of ['boot','glove']){
      const [l,r]=parts.get(key)!
      assert.ok(Math.abs(l.position.x+r.position.x)<1e-6)
      assert.ok(Math.abs(l.position.y-r.position.y)<1e-6)
      assert.ok(Math.abs(l.position.z-r.position.z)<1e-6)
    }
  }
  Object.assign(p,{pitch:-1.49,sprint:true,vy:-53})
  for(let i=25;i<=90;i++)tick(i/60)
  assert.ok(chest.rotation.x< -2.65)
  assert.ok(span('boot')<boots*.42&&span('glove')<hands*.6)
  for(let side=0;side<2;side++){
    const at=(key:string)=>parts.get(key)![side].position
    for(const [a,b,length] of [['thigh','lowerLeg',.437],['lowerLeg','boot',.421],['sleeve','arm',.304],['arm','glove',.351]] as const)
      assert.ok(Math.abs(at(a).distanceTo(at(b))-length)<1e-6)
  }
})
