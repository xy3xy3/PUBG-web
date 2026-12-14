import * as T from 'three'
import type {Box,Vec} from '@rift/game'
import {random} from './geometry.js'
import type {SiteMaterials} from './surfaces.js'

// Project a subdivided sphere onto a weathered block. Repeated vertices use
// the same displacement at both detail levels, including along the UV wrap.
function outcrop(variant:number,detail:number){
  const g=new T.IcosahedronGeometry(1,detail)
  const {position:p,uv}=g.attributes
  const colors=new T.BufferAttribute(new Float32Array(p.count*3),3)
  const phase=variant*1.755
  const v=new T.Vector3()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    const {x,y,z}=v
    const shape=Math.pow(x**6+y**6+z**6,-1/6)
    const crack=Math.pow(1-Math.abs(Math.sin(8*y+1.8*x-1.1*z+phase)),4)
    const noise=.048*Math.sin(5*x-3*y+6*z+phase)+.035*Math.sin(11*y+x*8+phase)
    v.multiplyScalar(shape*(.934+noise-.069*crack))
    const bevel=Math.min(v.y,.92-.25*v.x+.19*v.z,.99+.32*v.x-.08*v.z)
    const depth=T.MathUtils.clamp(bevel*.51+.5,0,1)
    p.setXYZ(i,v.x*.5,depth,v.z*.5)
    const occlusion=.44+.73*depth-.25*crack
    colors.setXYZ(i,.95*occlusion,occlusion,occlusion*(.88+.26*depth))
    uv.setXY(i,uv.getX(i)*10.8,uv.getY(i)*4.8)
  }
  g.setAttribute('color',colors)
  g.computeVertexNormals()
  g.computeBoundingBox()
  const size=g.boundingBox!.getSize(v)
  g.translate(-g.boundingBox!.min.x,-g.boundingBox!.min.y,-g.boundingBox!.min.z)
  g.scale(1/size.x,1/size.y,1/size.z)
  g.translate(-.5,0,-.5)
  return g
}

export class Outcrops {
  private groups:{close:T.InstancedMesh;far:T.InstancedMesh}[]=[]
  private stones:{matrix:T.Matrix4;tint:T.Color;box:Box;variant:number}[]=[]
  private last=''
  constructor(scene:T.Scene,boxes:Box[],materials:SiteMaterials){
    const rng=random(7128)
    const rocks=boxes.filter(b=>b.kind==='rock')
    if(!rocks.length)return
    for(let variant=0;variant<3;variant++){
      const create=(level:number)=>{
        const mesh=new T.InstancedMesh(outcrop(variant,level),materials.get('granite'),Math.ceil(rocks.length/3))
        mesh.castShadow=level>1
        mesh.receiveShadow=true
        mesh.frustumCulled=false
        mesh.count=0
        scene.add(mesh)
        return mesh
      }
      this.groups.push({close:create(5),far:create(1)})
    }
    this.stones=rocks.map((box,i)=>{
      const angle=Math.floor(rng()*4)*Math.PI*.5
      const rotated=Math.abs(Math.sin(angle))>.5
      const matrix=new T.Matrix4().makeRotationY(angle)
      matrix.scale(new T.Vector3(rotated?box.d:box.w,box.h,rotated?box.w:box.d))
      matrix.setPosition(box.x,box.y,box.z)
      const tint=new T.Color().setRGB(.57+rng()*.24,.73+rng()*.19,.82+rng()*.33)
      return {matrix,tint,box,variant:i%3}
    })
  }
  update(eye:T.Vector3,distance:number,anchor?:Vec){
    if(!this.stones.length)return
    // The chase camera moves when it turns. Keep the rock batches stable
    // around the actor, then use the actual eye when assigning detail.
    const p=anchor??eye
    const key=[Math.floor(p.x/8),Math.floor(p.y/8),Math.floor(p.z/8),distance,!!anchor].join(':')
    if(key===this.last)return
    this.last=key
    for(const g of this.groups)g.far.count=g.close.count=0
    const maxRange=(distance+20)**2
    for(const {box,matrix,tint,variant} of this.stones){
      const range=eye.distanceToSquared(box)
      if(range>maxRange)continue
      const mesh=range<65**2?this.groups[variant].close:this.groups[variant].far
      mesh.setColorAt(mesh.count,tint)
      mesh.setMatrixAt(mesh.count++,matrix)
    }
    for(const g of this.groups)for(const mesh of [g.close,g.far]){
      mesh.visible=!!mesh.count
      if(!mesh.visible)continue
      const matrix=mesh.instanceMatrix,color=mesh.instanceColor!
      matrix.clearUpdateRanges()
      matrix.addUpdateRange(0,mesh.count*matrix.itemSize)
      matrix.needsUpdate=true
      color.clearUpdateRanges()
      color.addUpdateRange(0,mesh.count*color.itemSize)
      color.needsUpdate=true
    }
  }
}
