import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {vehicleContact} from '../../../packages/game/src/tires.js'
import {carPoint,createGame,fleet,seatMount,seatPose,vehicleTypes,type VehicleType} from '@rift/game'
import {cabinView,cabin,cabinLook,clipsBuggy} from '../src/scene/rides.js'
import {variantFrame,variantGlass,variantDistant,variantLights} from '../src/scene/vehicleBodies.js'
import {finishVehicle} from '../src/scene/fleet.js'
import {roadWheel} from '../src/scene/roadWheel.js'
import {roverFrame,roverGlass,roverDistant,roverLights} from '../src/scene/utilityBody.js'

const material=new T.MeshBasicMaterial({side:T.DoubleSide})
const frame=(kind:VehicleType)=>(kind==='rover'?roverFrame():variantFrame(kind)).mesh(material)
const distant=(kind:VehicleType)=>(kind==='rover'?roverDistant():variantDistant(kind)).mesh(material)

test('opaque bodies leave the shared seats and default cabin sightlines clear',()=>{
  for(const kind of vehicleTypes){
    const body=frame(kind)
    for(let seat=0;seat<fleet[kind].seats;seat++){
      const {eyeX,eyeY,forward}=seatPose(seat,false,0,kind)
      const eye=new T.Vector3(eyeX,eyeY,-forward)
      const rear=kind==='buggy'&&seat===1
      const ray=new T.Raycaster(cabinView(seat,kind),new T.Vector3(0,seat<2&&!rear?-.11:0,rear?1:-1).normalize(),0,4)
      assert.equal(ray.intersectObject(body).length,0,kind+' seat '+seat)
      ray.set(eye,new T.Vector3(0,1,0))
      ray.far=.115
      assert.equal(ray.intersectObject(body).length,0,kind+' headroom '+seat)
    }
  }
})

test('close and distant silhouettes fit the existing wheelbase, with front and rear lights facing the right way',()=>{
  for(const kind of vehicleTypes){
    const shell=frame(kind),lod=distant(kind)
    assert.ok(lod.geometry.index!.count/3<=480,kind+' distant budget')
    assert.ok(shell.geometry.index!.count/3<10000,kind+' shell budget')
    for(const mesh of [shell,lod]){
      const {min,max}=new T.Box3().setFromObject(mesh)
      assert.ok(min.x>=-1.14&&max.x<=1.14&&max.x-min.x>1.45,kind)
      assert.ok(min.z>=-2.19&&min.z<-1.89&&max.z>1.89&&max.z<=2.19,kind)
      assert.ok(min.y>=-.01&&max.y>=1.64&&max.y<2,kind)
      for(const key of ['position','normal'])assert.ok(mesh.geometry.attributes[key].array.every(Number.isFinite))
    }
    const {position,color}=(kind==='rover'?roverLights():variantLights(kind)).mesh(material).geometry.attributes
    let front=false,rear=false
    for(let i=0;i<position.count;i++){
      if(position.getZ(i)<0){front=true;assert.ok(color.getY(i)>.5)}
      else {rear=true;assert.ok(color.getY(i)<.1)}
    }
    assert.ok(front&&rear)
  }
})

test('open cage keeps the roof and front wheel wells open across the LOD transition',()=>{
  const above=new T.Vector3(0,-1,0)
  for(const mesh of [frame('buggy'),distant('buggy')]){
    for(const side of [-1,1]){
      // In the distant mesh the headrests and wheels are in the same batch.
      // Check the space above them rather than raycasting into the seat.
      for(const [x,z,limit] of [[.44,-.241,1.54],[.85,-1.31,.93]]){
        const ray=new T.Raycaster(new T.Vector3(side*x,2.12,z),above,0,2.12-limit)
        assert.equal(ray.intersectObject(mesh).length,0)
      }
    }
  }
})

test('buggy cabin seats and default view axes point away from one another',()=>{
  const car={id:'b',kind:'buggy' as const,x:0,y:0,z:0,yaw:2.8,hp:270,speed:4}
  const interior=cabin(car.kind).mesh(material)
  const shell=frame(car.kind)
  for(const seat of [0,1]){
    const layout=seatMount(seat,car.kind)
    const origin=cabinView(seat,car.kind)
    assert.equal(origin.x,0)
    assert.ok(seat?origin.z>.6:origin.z<-.3)
    assert.equal(layout.facing,seat*Math.PI)
    const rest=cabinLook(car,seat,car.yaw+layout.facing,0)
    const axis=new T.Vector3(0,0,-1).applyEuler(new T.Euler(rest.pitch,-rest.yaw,0,'YXZ'))
    assert.ok(seat?axis.z>.98:axis.z<-.98)
    const ray=new T.Raycaster(origin,axis,0,4)
    assert.equal(ray.intersectObjects([interior,shell]).length,0)
    // A cushion underneath, a backrest behind, and no second cockpit next to the driver.
    ray.set(origin,new T.Vector3(0,-1,0))
    assert.ok(ray.intersectObject(interior).length>0)
    ray.set(new T.Vector3(0,layout.y+.21,-layout.forward),new T.Vector3(0,0,seat?-1:1))
    ray.far=.3
    assert.ok(ray.intersectObject(interior).length>0)
    for(const side of [-1,1]){
      const yaw=car.yaw+layout.facing+side*.55
      const look=cabinLook(car,seat,yaw-2*Math.PI,0)
      assert.ok(Math.abs(look.yaw-layout.facing-side*.55)<1e-6)
    }
  }
})

test('a pitched rear frame triggers the cabin fallback before the chase camera clips it',()=>{
  const car={id:'rear',x:-16,z:-124,y:8,kind:'buggy' as const,yaw:Math.PI*1.5,pitch:.14072,roll:-.18812,speed:0,hp:275}
  const world=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).applyEuler(new T.Euler(car.pitch,-car.yaw,car.roll,'YXZ')).add(car)
  const close=world(-.078,.409,1.829)
  assert.ok(clipsBuggy(car,close))
  assert.ok(!clipsBuggy(car,world(0,2.3,4)))
  assert.ok(!clipsBuggy({...car,kind:'coupe'},close))
})

test('cabin contacts agree with rendered glass, opaque posts and rear panels under body rotation',()=>{
  const state=createGame({mode:'training',seed:21,bots:false,difficulty:'normal',teamSize:1},[{id:'p',name:'One',team:0}])
  for(const kind of ['rover','sedan'] as const){
    const shell=frame(kind),glass=(kind==='rover'?roverGlass():variantGlass(kind)).mesh(material)
    const c=state.cars.find(car=>car.kind===kind)!
    Object.assign(c,{yaw:1.1,pitch:.17,roll:-.2})
    for(const side of [-1,1])for(const y of [1.38,1.49,1.57]){
      const rear=1.354+(.865-1.354)*(y-1.067)/(1.698-1.067)
      const pillars=kind==='rover'?[.079,1.058,1.42]:[-.034,.75,rear]
      for(const z of [-.47,.62,...pillars]){
        const view=new T.Raycaster(new T.Vector3(2*side,y,z),new T.Vector3(-side,0,0),0,1.5)
        const surface=view.intersectObject(shell)[0]
        const origin=carPoint(c,2*side,y,-z)
        const ray=new T.Ray(origin,carPoint(c,0,y,-z).sub(origin).normalize())
        const contact=vehicleContact(state,c,ray,1.5)
        const label=[kind,side,y,z].join(' ')
        if(pillars.includes(z)){
          assert.ok(surface&&contact,label)
          assert.ok(Math.abs(contact.distance-surface.distance)<.045,label)
          assert.equal(contact.tire,-1)
        }else{
          assert.ok(!surface&&view.intersectObject(glass).length,label)
          assert.equal(contact,undefined,label)
          // Repair selection retains the original broad hull.
          assert.equal(vehicleContact(state,c,ray,1.5,true)?.tire,-1)
        }
      }
    }
    const at=carPoint(c,0,1.4,.45)
    const through=(x:number,y:number,z:number)=>new T.Ray(at,carPoint(c,x,y,-z).sub(at).normalize())
    assert.equal(vehicleContact(state,c,through(1,1.4,-.45),2),undefined)
    for(const y of [2,0]){
      const contact=vehicleContact(state,c,through(0,y,-.45),2)
      assert.ok(contact&&contact.distance>.2&&contact.distance<.4)
    }
  }
})

test('opaque fleet batches pack finishes without changing model shape or individual wheel draws',()=>{
  for(const kind of vehicleTypes){
    const prepared=(mesh:T.Mesh,key:string)=>{
      const g=mesh.geometry,{position,normal,color}=g.attributes,index=g.index
      finishVehicle(g,key)
      assert.equal(g.index,index)
      assert.equal(g.attributes.position,position)
      assert.equal(g.attributes.normal,normal)
      assert.equal(g.groups.length,0)
      const packed=g.attributes.color
      assert.equal(packed.itemSize,4)
      assert.equal(packed.count,position.count)
      assert.ok(packed.normalized&&packed.array.byteLength<color.array.byteLength)
      return Array.from({length:packed.count},(_,i)=>packed.getW(i))
    }
    for(const [body,key] of [[frame(kind),'frame:'],[distant(kind),'lod:']] as const){
      const mask=prepared(body,key+kind)
      assert.ok(mask.some(a=>a<.2),kind+' matte trim')
      assert.ok(mask.some(a=>a>.32&&a<.6),kind+' painted body')
    }
    for(const coarse of [true,false]){
      const mask=prepared(roadWheel(kind,coarse).mesh(material),(coarse?'rolling:':'tire:')+kind)
      assert.ok(mask.includes(0)&&mask.includes(1),kind+' matte tyre and polished rim')
    }
    const seats=prepared(cabin(kind).mesh(material),'cabin:'+kind)
    assert.ok(seats.every(a=>a===0),kind+' upholstery remains matte')
  }
})
