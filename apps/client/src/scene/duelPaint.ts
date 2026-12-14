import * as T from 'three'
import {ground} from '@rift/game'
import {Batch,painted,quad} from './geometry.js'

// One static batch for both entrance signs, the perimeter and the two teams.
// The colour blocks are directional even at sizes where lettering is too small.
export function duelPaint(){
  const batch=new Batch(),tile=quad.clone(),uv=tile.attributes.uv,base=quad.attributes.uv
  const deck=ground('training',166,0)+.022
  const ink='#172d36',paper='#fff5df',a='#63e6e3',b='#ff916e'
  const map=painted(512,256,c=>{
    c.fillStyle=ink;c.fillRect(0,0,512,256)
    c.fillStyle=a;c.fillRect(4,4,20,120)
    c.fillStyle=b;c.fillRect(488,4,20,120)
    c.fillStyle=paper;c.font='900 68px Arial,sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.fillText('1 v 1   /   HALL',256,69,420)
    for(const [i,color] of [a,b].entries()){
      const left=i*128
      c.fillStyle=color;c.fillRect(left+3,131,122,122)
      c.fillStyle=ink;c.font='900 102px Arial,sans-serif'
      c.fillText(i?'B':'A',left+64,198)
    }
    c.fillStyle=paper;c.fillRect(264,136,240,112)
  })
  function section(x:number,y:number,w:number,h:number){
    for(let i=0;i<uv.count;i++)uv.setXY(i,(x+base.getX(i)*w)/512,1-(y+(1-base.getY(i))*h)/256)
    return tile
  }
  for(const side of [-1,1]){
    const color=new T.Color(side<0?a:b)
    const marker=section(side<0?0:128,128,128,128)
    batch.part(marker,0xffffff,166+side*10.64,deck+1.52,0,1.38,1.38,1,0,-side*Math.PI/2)
    batch.part(marker,0xffffff,166+side*13.36,deck+1.52,0,1.38,1.38,1,0,side*Math.PI/2)
    batch.part(section(0,0,512,128),0xffffff,166,deck+4.5,side*20.41,4.4,1.1,1,0,side>0?0:Math.PI)
    const stripe=section(280,150,160,75)
    batch.part(stripe,color,166+side*22.36,deck,0,.16,38.8,1,-Math.PI/2)
    for(const end of [-1,1])batch.part(stripe,color,166+side*11.2,deck,end*19.36,22.3,.16,1,-Math.PI/2)
    for(const z of [-9,0,9]){
      for(const end of [-1,1]){
        batch.part(stripe,color,166+side*18,deck,z+end*1.25,2.5,.12,1,-Math.PI/2)
        batch.part(stripe,color,166+side*18+end*1.25,deck,z,.12,2.38,1,-Math.PI/2)
      }
    }
  }
  tile.dispose()
  const mesh=batch.mesh(new T.MeshBasicMaterial({map,vertexColors:true}))
  mesh.castShadow=mesh.receiveShadow=false
  mesh.name='Duel Hall / gate and team markings'
  return mesh
}
