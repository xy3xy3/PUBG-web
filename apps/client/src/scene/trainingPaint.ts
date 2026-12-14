import * as T from 'three'
import {ground,trainingRanges,world} from '@rift/game'
import {Batch,painted,quad,Tau} from './geometry.js'

// The station numbers follow the tactical map. Ground decals need no blockers,
// and all markings, including the aerial landing aid, share one static draw.
const cyan='#56ded2',amber='#ffab32',ivory='#fff4ce',ink='#142e39'
const labelOffset:Record<string,number>={'Drop Zone':15,Airstrip:2.5,Garage:-1.55,'Audio House':.4,'Indoor Range':2.5}
const plates=()=>world('training').places.map(({name,x,z},i)=>({
  name,x:name==='Audio House'?-3.5:x,z:z+(labelOffset[name]??-3.6),
  number:String(i+1).padStart(2,'0')
}))
function lanes(){
  return trainingRanges.flatMap(({pad,lanes})=>lanes.map(([x,distance])=>({x,z:pad.z-1.45,distance})))
}
export function mownPracticeAreas(cx:number,cz:number){
  const labels=[...plates(),...lanes()].filter(l=>Math.abs(cx-l.x)<39&&Math.abs(cz-l.z)<39)
  const drop=world('training').places.find(l=>l.name==='Drop Zone')!
  const nearHall=Math.abs(cx-166)<61&&Math.abs(cz)<58
  if(!nearHall&&!labels.length&&Math.hypot(cx-drop.x,cz-drop.z)>52)return null
  return (x:number,z:number)=>
    (nearHall&&Math.abs(x-166)<=25&&Math.abs(z)<=22)||
    (x-drop.x)**2+(z-drop.z)**2<16.5**2||
    labels.some(l=>Math.abs(z-l.z)<1.45&&Math.abs(x-l.x)<3.2)
}

export function trainingPaint(){
  const batch=new Batch(),plate=quad.clone(),uv=plate.attributes.uv
  function stamp(u:number,v:number,w:number,h:number,x:number,z:number,width:number,depth:number){
    const orig=quad.attributes.uv
    for(let j=0;j<uv.count;j++)
      uv.setXY(j,(u+orig.getX(j)*w)/1024,1-(v+(1-orig.getY(j))*h)/512)
    batch.part(plate,0xffffff,x,ground('training',x,z)+.018,z,width,depth,1,-Math.PI/2)
  }
  const map=painted(1024,512,c=>{
    const stations=world('training').places
    const landing=stations.find(s=>s.name==='Drop Zone')!
    c.save()
    c.translate(256,256)
    c.fillStyle=ink
    c.beginPath();c.arc(0,0,238,0,Tau);c.fill()
    for(const [radius,width,color] of [[226,15,ivory],[202,11,amber],[134,8,ivory],[64,20,amber],[23,42,ivory]] as const){
      c.strokeStyle=color
      c.lineWidth=width
      c.beginPath();c.arc(0,0,radius,0,Tau);c.stroke()
    }
    for(let i=0;i<16;i++){
      c.fillStyle=i%4?ivory:amber
      if(i%4)c.fillRect(-3,165,6,21)
      else c.fillRect(-9,101,18,87)
      c.rotate(Tau/16)
    }
    c.restore()
    stamp(0,0,512,512,landing.x,landing.z,28,28)

    const labels=plates()
    function label(index:number,x:number,z:number,title:string,n:string,width:number){
      // 22 slots in the right half, leaving the bottom 64 px for the runway.
      const u=512+index%2*256,v=Math.floor(index/2)*40
      c.fillStyle=ink
      c.fillRect(u+3,v+2,250,36)
      c.fillStyle=n?cyan:amber
      c.fillRect(u+7,v+4,n?53:10,32)
      c.textAlign='center'
      c.textBaseline='middle'
      c.font='900 23px Arial,sans-serif'
      if(n){
        c.fillStyle=ink
        c.fillText(n,u+33,v+20,49)
      }
      c.fillStyle=ivory
      c.fillText(title,n?u+155:u+133,v+20,n?177:218)
      stamp(u+2,v+1,252,38,x,z,width,width*.28)
    }
    labels.forEach(({name,x,z,number},i)=>label(i,x,z,name.toUpperCase(),number,4.6))
    lanes().forEach(({x,z,distance},i)=>label(labels.length+i,x,z,distance+' m','',3.6))
    // Straight threshold ticks connect the far lanes to their numbered pad.
    c.fillStyle=amber
    c.fillRect(516,445,500,7)
    for(const {pad,lanes} of trainingRanges)for(const [x] of lanes)
      stamp(530,446,460,5,x,pad.z,5.2,.14)
    // Checkered timing line and inset runway threshold bands.
    for(let i=0;i<12;i++)for(let j=0;j<2;j++){
      c.fillStyle=(i+j)%2?ivory:ink
      c.fillRect(521+20*i,459+20*j,20,20)
    }
    stamp(521,459,240,40,-96,22,5.2,.92)
    c.fillStyle=ivory
    c.fillRect(781,459,202,40)
    for(const x of [-40,83])for(const sign of [-1,1])for(let i=0;i<3;i++)
      stamp(788,466,188,26,x,31+sign*(.55+i*.68),3.6,.4)
  })
  plate.dispose()
  const mesh=batch.mesh(new T.MeshLambertMaterial({map,alphaTest:.45,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}))
  mesh.castShadow=false
  mesh.name='Training station paint'
  return mesh
}
