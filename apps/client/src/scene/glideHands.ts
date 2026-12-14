import {Matrix4,Vector3,type Mesh,type Object3D} from 'three'
import {Batch,padded,suitProfile} from './geometry.js'

// Modelled wrist at the origin, fingertips towards -Z and knuckles towards
// +Y. A single cached mesh avoids animating separate finger nodes per pilot.
export function glideGlove(){
  const cloth=0x414441,trim=0x252927,pad=0x606358
  const b=new Batch()
  const palm=suitProfile([[.052,.067,.052],[.018,.079,.055],[-.016,.092,.045],
    [-.044,.099,.036],[-.058,.089,.027],[-.061,.056,.019]])
  b.part(palm,cloth,0,0,0,1,1,1,Math.PI/2)
    .part(padded,trim,0,0,.023,.088,.059,.032)
    .part(padded,pad,0,.024,-.013,.064,.009,.047)
    .box(0xe06529,.015,.03,.022,.032,.004,.008)
  // Distinct lengths, splay, and a soft curl towards the palm. The thumb
  // starts farther back and opens towards the other hand.
  const digit=suitProfile([[.5,.84,.8],[.34,1,.96],[.08,.94,.92],
    [-.2,.88,.86,.05],[-.43,.76,.74,.24],[-.5,.39,.42,.36]])
  for(const [x,length,width,fan] of [[.034,.084,.022,.14],[.011,.092,.022,.034],
    [-.012,.085,.021,-.073],[-.034,.068,.019,-.21]]){
    b.part(digit,trim,x+.5*length*Math.sin(fan),-.004,-.049-.5*length*Math.cos(fan),
      width,length,width,1.47,-fan)
      .part(padded,pad,x,.015,-.048,width*.87,.009,.022)
  }
  b.part(digit,cloth,.057,-.009,-.029,.028,.081,.026,1.36,-.79)
  return b
}

export class GlideHand {
  private basis=new Matrix4()
  private across=new Vector3()
  private back=new Vector3()
  private axis=new Vector3()
  constructor(readonly mesh:Mesh,private side:number){}
  pose(elbow:Mesh,wrist:Mesh,chest:Object3D,tuck:number,open:number){
    const {axis,back,across,mesh,side}=this
    // Two end points give the forearm direction, not its twist. Use the
    // back of the jacket to orient the palm down in a glide, then roll the
    // thumbs forward and bring the palms alongside the thighs in a dive.
    axis.subVectors(elbow.position,wrist.position).normalize()
    const roll=tuck*tuck
    back.set(side*.94*roll,0,1-.79*roll).applyQuaternion(chest.quaternion)
    across.crossVectors(back,axis)
    if(across.lengthSq()<1e-6)across.set(0,1,0).applyQuaternion(chest.quaternion).cross(axis)
    across.normalize()
    back.crossVectors(axis,across)
    mesh.quaternion.setFromRotationMatrix(this.basis.makeBasis(across,back,axis))
    mesh.rotateX(-.085*(1-tuck))
    mesh.scale.set(-side*(.83+.17*open),1,.57+.43*open)
    mesh.position.copy(wrist.position)
    mesh.visible=true
  }
}
