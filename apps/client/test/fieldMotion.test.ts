import test from 'node:test'
import assert from 'node:assert/strict'
import {Mesh,Vector3} from 'three'
import {createGame} from '@rift/game'
import {Pilot,type Models} from '../src/scene/pilot.js'

function rig(slot:number,hz:number){
  const state=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:2},[{id:'a',name:'A',team:0}])
  const p=state.players[0]
  Object.assign(p,{slot,yaw:0,pitch:0,throwable:'smoke'})
  p.helmet.level=p.armor.level=p.pack=0
  const parts:Record<string,Mesh[]>={}
  const lib={get(key:string){
    const m=new Mesh()
    ;(parts[key]??=[]).push(m)
    return m
  },tailor(){},tool(w:string|{id:string}){return this.get(typeof w==='string'?w:w.id)},cell:()=>null}
  const pilot=new Pilot(lib as unknown as Models)
  const tick=(distance=4)=>{
    p.x+=p.vx/hz
    p.z+=p.vz/hz
    pilot.update(p,1/hz,state.time+=1/hz,distance,state)
  }
  return {p,parts,tick}
}

test('free sleeves pivot at the jacket through both banks, including a moving crouch',()=>{
  for(const slot of [0,5])for(const raised of slot?[false,true]:[false]){
    const {p,parts,tick}=rig(slot,60)
    if(raised)p.task={kind:'cook',target:'smoke',time:1,duration:1}
    const last:Vector3[]=[]
    for(let n=0;n<180;n++){
      p.vx=n<60?0:1.6
      p.stance=n>=60&&n<120?'crouch':'stand'
      p.lean=Math.sin(n*Math.PI/30)
      tick(n<90?4:38)
      const chest=parts.jacket[0]
      const local=(key:string,i:number)=>parts[key][i].position.clone().sub(chest.position).applyQuaternion(chest.quaternion.clone().invert())
      for(const i of slot?[0]:[0,1]){
        const shoulder=local('sleeve',i),elbow=local('arm',i),wrist=local('glove',i)
        const side=i?1:-1
        assert.ok(Math.abs(side*shoulder.x-.219)<.002,'shoulder socket migrated')
        assert.ok(side*elbow.x>.18&&side*elbow.x<.35,'elbow left the sleeve lane')
        assert.ok(side*wrist.x>.15&&side*wrist.x<.395,'wrist crossed the belt or flew out')
        assert.ok(Math.abs(shoulder.distanceTo(elbow)-.304)<1e-6)
        assert.ok(Math.abs(elbow.distanceTo(wrist)-.351)<1e-6)
        if(last[i])assert.ok(elbow.distanceTo(last[i])<.055,'bend snapped through neutral')
        last[i]=elbow
      }
    }
  }
})

test('empty hands counter the boots, fold higher at speed and stay near the shoulders',()=>{
  for(const hz of [30,60,90]){
    const lifts=[]
    for(const speed of [1.65,3.5,6.3]){
      const {p,parts,tick}=rig(0,hz)
      p.vz=-speed
      p.sprint=speed>5
      let opposed=0,lift=-Infinity
      for(let n=0;n<hz*2;n++){
        tick()
        if(n<hz)continue
        const [left,right]=parts.glove,[a,b]=parts.boot
        if((left.position.z-right.position.z)*(a.position.z-b.position.z)<0)opposed++
        for(const [i,arm] of parts.arm.entries()){
          const shoulder=parts.sleeve[i].position,wrist=parts.glove[i].position
          assert.ok(Math.abs(arm.position.x-shoulder.x)<.115,'elbow flared out')
          if(wrist.z<shoulder.z)lift=Math.max(lift,wrist.y-shoulder.y)
        }
      }
      assert.ok(opposed/hz>.76,'the wrist should follow the opposite boot')
      lifts.push(lift)
    }
    assert.ok(lifts[0]<lifts[1]&&lifts[1]<lifts[2]&&lifts[2]>-.18)
  }
})

test('both idle banks bring the jacket collar up instead of stretching the neck',()=>{
  for(const slot of [0,1,5])for(const lean of [-1,1]){
    const {p,parts,tick}=rig(slot,60)
    p.lean=lean
    for(let i=0;i<180;i++){
      tick()
      const span=parts.neck[0].scale.y
      assert.ok(span>.135&&span<.175,'idle collar gap '+span)
    }
  }
})
