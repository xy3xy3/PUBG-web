import * as T from 'three'
import {ground} from '@rift/game'
import {gates,listeningPads,trail} from '../movementCourse.js'
import {Batch,painted,quad,Tau} from './geometry.js'

// One atlas and a single draw call. No extra world objects or blockers.
export function movementPaint(){
  const ink='#0c2533',cyan='#5de8fb',cream='#fff4ce',gold='#ffc452'
  const batch=new Batch(),plate=quad.clone(),uv=plate.attributes.uv
  const map=painted(1024,512,c=>{
    c.textAlign='center'
    c.textBaseline='middle'
    for(const [i,title] of ['WALL','UP','DOWN','STAIRS'].entries()){
      c.save()
      c.translate(128+256*i,128)
      c.beginPath();c.arc(0,0,119,0,Tau);c.fillStyle=ink;c.fill()
      c.lineWidth=9;c.strokeStyle=gold;c.stroke()
      c.fillStyle=cream;c.font='900 37px Arial,sans-serif'
      c.fillText(title,0,41)
      for(let j=-3;j<=3;j++){
        const h=[48,72,32,59][Math.abs(j)]
        c.fillStyle=gold
        c.fillRect(j*20-5,-28-h/2,10,h)
      }
      c.restore()
    }
    c.save()
    c.translate(128,384)
    c.beginPath()
    c.moveTo(-98,70);c.lineTo(0,-55);c.lineTo(98,70)
    c.lineJoin='round';c.strokeStyle=ink;c.lineWidth=57;c.stroke()
    c.strokeStyle=cyan;c.lineWidth=32;c.stroke()
    c.restore()
    for(const [i,title] of ['START','FINISH'].entries()){
      const x=384+256*i
      c.fillStyle=ink;c.fillRect(x-124,332,248,104)
      c.fillStyle=cyan;c.fillRect(x-124,332,248,10)
      c.fillStyle=cream;c.font='900 48px Arial,sans-serif'
      c.fillText(title,x,389)
    }
    c.fillStyle=cyan;c.fillRect(774,264,240,240)
  })
  function stamp(n:number,x:number,y:number,z:number,w:number,d:number,angle=0){
    const original=quad.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,(n%4+original.getX(i))/4,1-(Math.floor(n/4)+1-original.getY(i))/2)
    batch.part(plate,0xffffff,x,y+.027,z,w,d,1,-Math.PI/2,angle)
  }
  const mark=(n:number,x:number,z:number,w:number,d:number,angle=0)=>stamp(n,x,ground('training',x,z),z,w,d,angle)
  for(let k=1;k<trail.length;k++){
    const a=trail[k-1],b=trail[k],dx=b.x-a.x,dz=b.z-a.z
    const count=Math.ceil(Math.hypot(dx,dz)/4)
    for(let j=0;j<count;j++){
      const f=(j+.5)/count,x=a.x+f*dx,z=a.z+f*dz
      if(k===1||x===-60&&z>11||gates.some(g=>Math.hypot(g.x-x,g.z-z)<1.25))continue
      mark(4,x,z,1.15,1.15,Math.atan2(-dx,-dz))
    }
  }
  mark(4,23,18,1.2,1.2,Math.PI/2)
  mark(5,23,21.9,2.75,2.75)
  mark(6,-60,-12,3,3)
  for(const g of gates.slice(0,-1)){
    const offset=g.axis==='x'?1:-1
    const x=g.x+(offset>0?1:0),z=g.z+(offset<0?1:0)
    mark(7,x,z,2*g.width,.12,offset>0?Math.PI/2:0)
  }
  for(const p of listeningPads())stamp({wall:0,above:1,below:2,stairs:3}[p.kind],p.x,p.y,p.z,2,2)
  plate.dispose()
  const mesh=batch.mesh(new T.MeshLambertMaterial({map,alphaTest:.5,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  mesh.castShadow=false
  mesh.name='Movement course and listening pads'
  return mesh
}
// Cut the narrow training trail through procedural grass only, not the
// surrounding field. All trail segments except one are axis-aligned.
export function onMovementTrail(x:number,z:number){
  if(Math.abs(x-1.5)<1.35&&Math.abs(z+31)<1.25)return true
  if(x< -63.2||x>25||z< -14||z>25.2)return false
  return (x>9&&z>16.8&&z<22.8)||
    (x>=-44&&x<=11&&Math.abs(z-24)<1.05)||
    (x>=-60&&x< -44&&Math.abs(z-16-(x+60)*.5)<1.22)||
    (Math.abs(x+60)<2.6&&z<=16.5)
}
