import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,MELEE_IDS,weapon,type Player} from '@rift/game'
import {BodyMotion} from '../src/scene/bodyMotion.js'
import {meleePose} from '../src/scene/meleePose.js'
import {type Models,ViewModel} from '../src/scene/pilot.js'

const clips=['punch','kick',...MELEE_IDS] as const
function fixture(id:typeof clips[number]){
  const p=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:2},[{id:'a',name:'A',team:0}]).players[0]
  p.slot=id==='kick'||id==='punch'?0:4
  if(p.slot)p.slots[4]=weapon(id)
  const parts:Record<string,T.Mesh[]>={}
  const prop=new T.Mesh()
  const lib={get(key:string){
    const mesh=new T.Mesh()
    ;(parts[key]??=[]).push(mesh)
    return mesh
  },tailor(){},tool:()=>prop,cell:()=>null} as unknown as Models
  const pose=(t:number)=>{p.melee={id,time:1-t,duration:1}}
  return {p,parts,lib,prop,pose}
}

test('six unique visual arcs use only the replicated clock and release on cancellation',()=>{
  const signatures=new Set<string>()
  for(const id of clips){
    const {p,pose}=fixture(id)
    for(const t of [0,1,-1,2]){
      pose(t)
      assert.equal(meleePose(p),undefined)
    }
    pose(.38)
    const {x,y,z,tilt,roll}=meleePose(p)!
    signatures.add([x,y,z,tilt,roll].join(','))
    assert.deepEqual(meleePose(structuredClone(p)),meleePose(p))
    for(const change of [{motion:'air'},{down:true},{car:'car'},{slot:1},{task:{kind:'switch',time:.1,duration:.3}}] as Partial<Player>[]){
      assert.equal(meleePose({...p,...change}),undefined)
    }
  }
  assert.equal(signatures.size,6)
})

test('world gestures use the solved palm, keep the planted foot, and end at the original pose',()=>{
  for(const id of clips){
    const {p,parts,lib,pose}=fixture(id)
    const body=new BodyMotion(lib,new T.Group(),'training')
    const chest=new T.Mesh(),head=new T.Mesh(),prop=new T.Group(),aid=new T.Group()
    function frame(t:number){
      pose(t)
      body.update(p,1/60,8,chest,head,!!p.slot)
      body.reach(p,chest,prop,aid,!!p.slot,0)
      const [left,right]=parts.boot,hand=parts.glove[1]
      if(p.slot){
        assert.deepEqual(prop.position,hand.position)
        assert.ok(prop.quaternion.equals(hand.quaternion))
      }
      assert.ok(Math.abs(parts.lowerLeg[1].position.distanceTo(right.position)-.421)<1e-6)
      return [left.position.clone(),right.position.clone(),hand.position.clone()]
    }
    const start=frame(0),peak=frame(.39)
    assert.deepEqual(frame(.39),peak)
    assert.deepEqual(start[0],peak[0])
    assert.ok(peak[2].distanceTo(start[2])>.24,id)
    if(id==='kick')assert.ok(peak[1].y>start[1].y+.51)
    else assert.deepEqual(start[1],peak[1])
    assert.deepEqual(frame(1),start)
  }
})

test('first person keeps the glove attached and the kick visible across portrait and landscape',()=>{
  for(const id of clips)for(const aspect of [320/844,16/9]){
    const {p,parts,lib,prop,pose}=fixture(id)
    const view=new ViewModel(lib)
    const renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
    const frame=(t:number)=>{
      pose(t)
      view.render(renderer,p,aspect,0,1/60,3)
      const hand=parts.glove[1]
      if(p.slot)assert.deepEqual(prop.parent!.position,hand.position)
      return hand.position.clone().project(view.camera)
    }
    const start=frame(0),peak=frame(.39)
    assert.deepEqual(peak,frame(.39))
    assert.ok(parts.glove[1].visible)
    const seen=id==='kick'?parts.boot[0].position.clone().project(view.camera):peak
    assert.ok(Math.abs(seen.x)<1&&Math.abs(seen.y)<1,id+' '+aspect)
    assert.equal(parts.boot[0].visible,id==='kick')
    const end=frame(1)
    assert.equal(parts.boot[0].visible,false)
    if(p.slot)assert.deepEqual(end,start)
    else assert.equal(parts.glove[1].visible,false)
  }
})
