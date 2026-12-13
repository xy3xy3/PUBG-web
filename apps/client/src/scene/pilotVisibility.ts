import {Frustum,Group,Matrix4,Sphere,type DirectionalLight,type PerspectiveCamera} from 'three'
import type {Player} from '@rift/game'

// Three culls individual meshes after their matrices and animation have been
// evaluated. A hidden pilot has no visible children; defer that entire walk
// until it is drawn again. Never skip an explicit update on an actual mesh.
export class PilotGroup extends Group {
  override updateMatrixWorld(force?:boolean){
    if(this.visible)super.updateMatrixWorld(force)
  }
}

export class PilotVisibility {
  private clip=new Matrix4()
  private view=new Frustum()
  private body=new Sphere()
  private shadow?:Frustum
  private reflected=false

  begin(camera:PerspectiveCamera,sun:DirectionalLight,reflected:boolean){
    this.reflected=reflected
    if(reflected)return // the water's second camera can see outside our view
    this.view.setFromProjectionMatrix(this.clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    this.shadow=undefined
    if(!sun.castShadow)return
    // The renderer refreshes this only after scene animation. Sample the
    // current, snapped light target now instead of reusing last frame's map.
    sun.updateMatrixWorld()
    sun.target.updateMatrixWorld()
    sun.shadow.updateMatrices(sun)
    this.shadow=sun.shadow.getFrustum()
  }
  needed(p:Pick<Player,'x'|'y'|'z'|'motion'>){
    if(this.reflected||p.motion==='chute')return true
    // Conservative margin for reaching limbs, held props and edge re-entry.
    this.body.center.set(p.x,p.y+.9,p.z)
    this.body.radius=4
    return this.view.intersectsSphere(this.body)||!!this.shadow?.intersectsSphere(this.body)
  }
}
