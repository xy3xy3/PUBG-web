import {Group,Mesh,MeshBasicMaterial,RingGeometry} from 'three'
import type {DrillTarget} from '../rangeDrill.js'

// Unit XY disc facing the range station. Reuse the geometry through every
// appearance; MatchScene's normal traversal releases everything on exit.
export class DrillBeacon extends Group {
  private readonly face:MeshBasicMaterial
  constructor(){
    super()
    const ring=(inner:number,outer:number,color:number)=>{
      const material=new MeshBasicMaterial({color,toneMapped:false})
      this.add(new Mesh(new RingGeometry(inner,outer,64),material))
      return material
    }
    ring(.93,1,0x132a38)
    ring(.8,.93,0xe4ffff)
    this.face=ring(.32,.8,0x17c8ba)
    ring(.21,.32,0x132a38)
    ring(0,.21,0xffce56)
  }
  show(target:DrillTarget){
    this.visible=true
    this.position.copy(target)
    this.scale.setScalar(target.radius)
    this.face.color.setHex(target.flash?0xffce56:0x17c8ba)
  }
}
