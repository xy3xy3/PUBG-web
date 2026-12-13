import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createGame,weapon} from '@rift/game'
import {BodyMotion} from '../src/scene/bodyMotion.js'
import {type Models,ViewModel} from '../src/scene/pilot.js'

function fixture(){
  const p=createGame({mode:'training',teamSize:1,bots:false,difficulty:'normal',seed:8},[{id:'a',name:'Pilot',team:0}]).players[0]
  p.slots[4]=weapon('pan')
  Object.assign(p,{slot:4,yaw:0,vz:-1.65})
  const parts:Record<string,T.Mesh[]>={}
  const prop=new T.Mesh()
  const lib={get(key:string){
    const mesh=new T.Mesh()
    ;(parts[key]??=[]).push(mesh)
    return mesh
  },tailor(){},tool:()=>prop,cell:()=>null} as unknown as Models
  return {p,parts,prop,lib}
}

test('third person: hands counter the boots, pick up speed and keep the prop in the solved palm',()=>{
  for(const hz of [30,60,120]){
    const {p,parts,lib}=fixture()
    const body=new BodyMotion(lib,new T.Group(),'training')
    const chest=new T.Mesh(),head=new T.Mesh(),prop=new T.Group(),aid=new T.Group()
    const ranges=[]
    for(const [stage,speed] of [1.65,6.3,0].entries()){
      p.vz=-speed
      const depths=[]
      let opposed=0
      for(let i=0;i<hz*2;i++){
        p.z+=p.vz/hz
        body.update(p,1/hz,stage*2+i/hz,chest,head,true)
        body.reach(p,chest,prop,aid,true,0)
        const [left,right]=parts.glove,[a,b]=parts.boot
        assert.deepEqual(prop.position,right.position)
        for(const [j,hand] of parts.glove.entries()){
          assert.ok(Math.abs(hand.position.distanceTo(parts.arm[j].position)-.351)<1e-6)
          assert.ok(Math.abs(parts.arm[j].position.distanceTo(parts.sleeve[j].position)-.304)<1e-6)
        }
        if(i<hz)continue
        depths.push(left.position.z-right.position.z)
        if(depths.at(-1)!*(a.position.z-b.position.z)<0)opposed++
      }
      if(speed)assert.ok(opposed/hz>.76,'opposite arm and foot at '+speed+': '+opposed+'/'+hz)
      ranges.push(Math.max(...depths)-Math.min(...depths))
    }
    assert.ok(ranges[0]>.5&&ranges[1]>ranges[0]+.1&&ranges[2]<.005)
  }
})

test('first person: both sleeves swing into view in portrait and landscape, pause and settle',()=>{
  for(const aspect of [320/844,1,16/9]){
    const {p,parts,lib,prop}=fixture()
    const view=new ViewModel(lib),renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
    const frame=(time:number)=>{
      view.render(renderer,p,aspect,0,1/60,time)
      return parts.glove.map(m=>m.position.clone().project(view.camera))
    }
    const heights=[]
    let together=0
    for(let i=0;i<120;i++){
      const [left,right]=frame(i/60)
      assert.deepEqual(frame(i/60),[left,right])
      assert.ok(right.x>0&&right.x<1&&right.y> -1&&right.y<0)
      assert.deepEqual(prop.parent!.position,parts.glove[1].position)
      if(parts.glove[0].visible&&left.x> -1&&left.x<0&&left.y> -1&&left.y<0)together++
      heights.push(right.y)
    }
    assert.ok(together>45&&Math.max(...heights)-Math.min(...heights)>.19)
    p.vz=0
    for(let i=120;i<160;i++)frame(i/60)
    assert.equal(parts.glove[0].visible,false)
    p.wallPose=1
    frame(3)
    assert.equal(prop.parent!.position.z,-.51)
  }
})

test('walking without a prop and carrying a pan keep both wrists in the lower side lanes',()=>{
  for(const slot of [0,4])for(const aspect of [320/844,1,16/9])for(const speed of [1.25,1.6,3.15,6.24]){
    const {p,parts,lib}=fixture()
    p.slot=slot
    p.vz=-speed
    const view=new ViewModel(lib),renderer={clearDepth(){},render(){view.scene.updateMatrixWorld()}}
    const heights:number[][]=[[],[]]
    for(let i=0;i<100;i++){
      view.render(renderer,p,aspect,0,1/60,i/60)
      if(i<12)continue
      for(const [j,hand] of parts.glove.entries()){
        const {x,y}=hand.position.clone().project(view.camera)
        const side=x*(j===0?-1:1)
        assert.ok(hand.visible&&side>.12&&side<1&&y> -1&&y<-.2,
          JSON.stringify({slot,speed,aspect,j,x,y}))
        heights[j].push(y)
      }
    }
    for(const ys of heights)assert.ok(Math.max(...ys)-Math.min(...ys)>.13)
    // Opposite phases, not just a bob of the whole foreground layer.
    const [left,right]=heights
    assert.ok(right[left.indexOf(Math.max(...left))]<right[left.indexOf(Math.min(...left))])
    p.vz=0
    for(let i=100;i<150;i++)view.render(renderer,p,aspect,0,1/60,i/60)
    assert.deepEqual(parts.glove.map(m=>m.visible),[false,slot!==0])
  }
})
