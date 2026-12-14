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

test('unique visual arcs use only the replicated clock and release on cancellation',()=>{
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
  assert.equal(signatures.size,clips.length)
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

test('both perspectives mirror the lead and guard and keep each thumb curled inward',()=>{
  // Centres of the two thumb pads in expedition.glove and flightSuit.glove.
  const thumbs=[
    [new T.Vector3(.036,.031,.011),new T.Vector3(.04,.054,-.019)],
    [new T.Vector3(.034,.032,.013),new T.Vector3(.043,.052,-.017)],
  ]
  for(const first of [false,true]){
    const {p,parts,lib,pose}=fixture('punch')
    const chest=new T.Mesh(),head=new T.Mesh(),tool=new T.Group(),aid=new T.Group()
    const body=first?undefined:new BodyMotion(lib,new T.Group(),'training')
    const view=first?new ViewModel(lib):undefined
    const frame=(t:number,side?:'left'|'right')=>{
      pose(t)
      if(side)p.melee!.side=side
      body?.update(p,1/60,3,chest,head,false)
      body?.reach(p,chest,tool,aid,false,0)
      view?.render({clearDepth(){},render(){}},p,16/9,0,1/60,3)
      return parts.glove.map((hand,i)=>{
        assert.ok(hand.visible)
        const s=i===0?-1:1
        for(const [base,tip] of thumbs){
          const point=(v:T.Vector3)=>v.clone().multiply(hand.scale).applyQuaternion(hand.quaternion).x*s
          assert.ok(point(tip)<point(base)&&point(base)<0,`outward thumb: ${first}, ${t}, ${side}, ${s}`)
        }
        return hand.position.clone()
      })
    }
    assert.deepEqual(frame(.39),frame(.39,'right'))
    for(const t of [.03,.15,.25,.39,.58,.73,.89,.98]){
      const right=frame(t,'right'),left=frame(t,'left')
      for(let i=0;i<2;i++){
        const mirror=left[1-i].clone()
        mirror.x*=-1
        assert.ok(mirror.distanceTo(right[i])<.0001)
      }
      if(t===.39){
        assert.ok(right[1].z<right[0].z-.25)
        assert.ok(left[0].z<left[1].z-.25)
      }
    }
  }
})

test('jump punches alternate raised and extended gloves in both views, including touchdown',()=>{
  for(const first of [false,true])for(const side of ['left','right'] as const){
    const {p,parts,lib,pose}=fixture('punch')
    const view=first?new ViewModel(lib):undefined
    const body=first?undefined:new BodyMotion(lib,new T.Group(),'training')
    const chest=new T.Mesh(),lead=side==='left'?0:1
    const frame=(t:number)=>{
      pose(t)
      Object.assign(p.melee!,{airborne:true,side})
      body?.update(p,1/60,3,chest,new T.Mesh(),false)
      body?.reach(p,chest,new T.Group(),new T.Group(),false,0)
      view?.render({clearDepth(){},render(){}},p,16/9,0,1/60,3)
      assert.ok(parts.glove.every(h=>h.visible))
      return parts.glove[lead].position.clone()
    }
    p.motion='air'
    p.jumping=true
    const raised=frame(.16),extended=frame(.39)
    assert.ok(raised.y>extended.y+.06)
    assert.ok(extended.z<parts.glove[1-lead].position.z-.21)
    if(view){
      for(const point of [raised,extended]){
        const projected=point.clone().project(view.camera)
        assert.ok(Math.abs(projected.x)<1&&Math.abs(projected.y)<1)
      }
      assert.equal(parts.boot[0].visible,false)
    }else assert.ok(chest.rotation.y*(lead?1:-1)>.22)
    for(const change of [{jumping:undefined},{chuteReleased:true},{launched:.2},{motion:'fall'}] as Partial<Player>[]){
      assert.equal(meleePose({...p,...change}),undefined)
    }
    p.motion='ground'
    delete p.jumping
    assert.ok(meleePose(p)?.jumpPunch)
    p.melee!.time=0
    assert.equal(meleePose(p),undefined)
  }
})

test('the airborne kick survives touchdown, not a fall, launch, or expired snapshot',()=>{
  const {p,parts,lib,pose}=fixture('kick')
  const view=new ViewModel(lib)
  const body=new BodyMotion(lib,new T.Group(),'training')
  const chest=new T.Mesh(),head=new T.Mesh()
  const render=()=>{
    body.update(p,1/60,3,chest,head,false)
    view.render({clearDepth(){},render(){}},p,16/9,0,1/60,3)
    return parts.boot[0].position.clone().project(view.camera)
  }
  pose(.39)
  const ground=render()
  p.motion='air'
  p.jumping=true
  render()
  assert.equal(parts.boot[0].visible,false)
  p.melee!.airborne=true
  const air=render()
  assert.ok(parts.boot[0].visible&&air.y>ground.y&&air.y<0)
  assert.ok(parts.boot[2].position.z<parts.boot[1].position.z-.52)
  for(const change of [{jumping:undefined},{chuteReleased:true},{launched:true},{motion:'fall'}] as Partial<Player>[]){
    assert.equal(meleePose({...p,...change}),undefined)
  }
  p.motion='ground'
  delete p.jumping
  assert.deepEqual(render(),air)
  p.melee!.time=0
  render()
  assert.equal(parts.boot[0].visible,false)
})
