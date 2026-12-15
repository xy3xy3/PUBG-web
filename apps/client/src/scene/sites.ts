import {movementPaint} from './movementPaint.js'
import {trainingPaint} from './trainingPaint.js'
import * as T from 'three'
import {isBrMap,architecture,world,ground,type MapId,type State,type Vec} from '@rift/game'
import {radial,quad,texture,wear} from './geometry.js'
import {DistrictBatch,signMaterial} from './architecture.js'
import {homePaint,homeDoor} from './homes.js'
import {Foundry} from './foundry.js'
import {InletBridge} from './bridge.js'
import {estuarySpan} from './monsoon.js'
import {monsoonLandmark} from './monsoonLandmarks.js'
import {resortPart} from './resort.js'
import {SiteMaterials} from './surfaces.js'
import {siteBox,shutter,Freight,slideShutter} from './industry.js'
import {Outcrops} from './outcrops.js'
import {arrayWalk} from './arrayWalk.js'
import {bulletinMaterial} from './interiors.js'


export class Sites {
  private doors=new Map<string,T.Mesh>()
  private detail:T.Mesh[]=[]
  private close:T.Mesh[]=[]
  private foundry?:Foundry
  private bridge?:InletBridge
  private rocks:Outcrops
  constructor(scene:T.Scene,mode:MapId) {
    const structure=new T.MeshStandardMaterial({map:texture('concrete_wall_004_diff_1k'),vertexColors:true})
    const metal=new T.MeshStandardMaterial({map:wear(),vertexColors:true,metalness:.13,roughness:.61})
    const shadow=new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:radial(),opacity:.48,color:0x1c1b22})
    const all=world(mode).boxes
    if(mode==='training')scene.add(trainingPaint())
    if(mode==='training')scene.add(movementPaint())
    const freight=new Freight()
    if(mode==='foundry')this.foundry=new Foundry(scene,structure)
    if(mode==='br')this.bridge=new InletBridge(scene,all,structure,metal)
    const patches=new Map<string,DistrictBatch>()
    const patchAt=(x:number,z:number)=>{
      const key=isBrMap(mode)?Math.round(x/116)+','+Math.round(z/116):'arena'
      if (!patches.has(key)) patches.set(key,new DistrictBatch())
      return patches.get(key)!
    }
    const frontDoors=new Map<string,number>()
    const architectureParts=new Set<string>()
    for(const b of architecture(mode)){
      patchAt(b.x,b.z).building(b)
      if(mode==='sanhok')for(const part of b.parts)architectureParts.add(part.id)
      if(b.home&&b.home!=='warehouse'){
        for(const part of b.parts)if(part.kind==='door')frontDoors.set(part.id,homePaint(b).accent)
      }
    }
    const shadows=new T.InstancedMesh(quad,shadow,all.length)
    const obj=new T.Object3D()
    obj.rotation.x=-Math.PI/2
    let n=0
    for (const b of all) {
      if(['crate','cargo','fence','rock','wall','pine','stack','vat','post','stair'].includes(b.kind) && b.y<=ground(mode,b.x,b.z)+.1) {
        const w=b.kind==='pine'?6:1.9
        obj.position.set(b.x,ground(mode,b.x,b.z)+.028,b.z)
        obj.scale.set(b.w*w+1,b.d*w+1,1)
        obj.updateMatrix()
        shadows.setMatrixAt(n++,obj.matrix)
      }
      if (b.kind==='pine'||b.kind==='rock') continue
      if(b.kind==='door'){
        const color=frontDoors.get(b.id)
        const m=color===undefined?shutter(b,metal):homeDoor(b,metal,color)
        this.doors.set(b.id,m)
        scene.add(m)
      } else if(mode==='sanhok'&&['bridge','parapet','pier'].includes(b.kind)){
        estuarySpan(b,patchAt(b.x,b.z))
      } else if(mode==='sanhok'&&b.kind.startsWith('resort')){
        resortPart(b,patchAt(b.x,b.z))
      } else if((isBrMap(mode)&&b.kind.startsWith('poi-')) ||
          (mode==='sanhok'&&!architectureParts.has(b.id)&&['wall','roof','deck','stair','sill'].includes(b.kind))) {
        monsoonLandmark(b,patchAt(b.x,b.z))
      } else if(mode==='br' && ['gantry','rail','post','stair'].includes(b.kind)) {
        arrayWalk(b,patchAt(b.x,b.z))
      } else if (b.kind==='crate' || b.kind==='cargo' || b.kind==='fence') {
        const patch=patchAt(b.x,b.z)
        siteBox(b,patch.walls,patch.trim,freight,patch.fittings)
      }
    }
    shadows.count=n
    freight.mount(scene)
    scene.add(shadows)
    const lettering=signMaterial()
    const posters=bulletinMaterial()
    const lamps=new T.MeshBasicMaterial({vertexColors:true})
    lamps.color.setScalar(1.9)
    const surfaces=new SiteMaterials()
    if(mode==='sanhok')surfaces.get('granite').color.multiply(new T.Color(0xffefbf))
    this.rocks=new Outcrops(scene,all,surfaces)
    const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.17,metalness:.69,envMapIntensity:1.33})
    for(const patch of patches.values()) {
      for(const m of [patch.trim.mesh(metal),patch.walls.mesh(structure),patch.panes.mesh(glass),...patch.surfaces.meshes(surfaces)]) {
        if(!m.geometry.attributes.position.count)continue
        m.geometry.computeBoundingSphere()
        this.detail.push(m)
        scene.add(m)
      }
      for(const m of [patch.fittings.mesh(metal),patch.signs.mesh(lettering),patch.posters.mesh(posters),patch.lamps.mesh(lamps)]){
        if(!m.geometry.attributes.position.count)continue
        m.geometry.computeBoundingSphere()
        m.castShadow=false
        this.close.push(m)
        scene.add(m)
      }
    }
  }
  animate(s:State,eye:T.Vector3,dt:number,distance:number,anchor?:Vec){
    this.foundry?.animate(eye,s.time)
    this.bridge?.update(eye,s.time)
    this.rocks.update(eye,distance,anchor)
    for(const [id,m] of this.doors){
      slideShutter(m,!!s.doors[id],dt,eye,distance)
      if(s.burntDoors?.[id])m.visible=false
    }
    for(const patch of this.detail){
      const bound=patch.geometry.boundingSphere!
      patch.visible=eye.distanceTo(bound.center)-bound.radius<distance
    }
    for(const patch of this.close){
      const bound=patch.geometry.boundingSphere!
      patch.visible=eye.distanceTo(bound.center)-bound.radius<Math.min(distance,110)
    }
  }
}
