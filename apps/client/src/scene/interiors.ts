import * as T from 'three'
import type {Building} from '@rift/game'
import {Batch,painted,quad,random,soft,tube} from './geometry.js'

const charcoal=0x20262a,pewter=0x555d60,paper=0xd0cbb7

export function bulletinMaterial(){
  const map=painted(1536,1024,c=>{
    const rng=random(5291)
    const names=['SKELD / TRANSIT','LIFT 03','POWER   08','LOCAL SUPPLY','NORTH RANGE','DISPATCH']
    for(let j=0;j<names.length;j++){
      const dark=j!==0&&j!==3
      const ink=dark?'#e8e6d9':'#253139'
      c.save()
      c.translate(j%3*512,Math.floor(j/3)*512)
      c.fillStyle=['#e4dccc','#9c472b','#21474c','#dccfb2','#33505b','#333735'][j]
      c.fillRect(0,0,512,512)
      c.beginPath();c.rect(0,0,512,512);c.clip()
      c.fillStyle=ink
      c.font='bold 42px Arial,sans-serif'
      c.fillText(names[j],27,59,440)
      c.fillRect(28,78,452,4)
      if(j%2===0){
        c.lineWidth=2
        c.strokeStyle=ink
        c.globalAlpha=.35
        for(let line=0;line<14;line++){
          const r=36+13*line
          c.beginPath()
          for(let i=0;i<=120;i++){
            const a=i*Math.PI/60
            const f=r*(.82+.13*Math.sin(a*3+.2)+.09*Math.cos(a*5)+.04*Math.sin(a*7+line*.12))
            c.lineTo(240+Math.cos(a)*f*1.2,283+Math.sin(a)*f)
          }
          c.stroke()
        }
        c.globalAlpha=1
        c.strokeStyle=dark?'#fdbc51':'#b3492d'
        c.lineWidth=8
        c.beginPath()
        c.moveTo(40,374);c.lineTo(177,374);c.lineTo(280,272);c.lineTo(280,175);c.lineTo(350,106);c.lineTo(470,106);c.stroke()
        for(const [x,y] of [[62,374],[177,374],[280,272],[280,175],[400,106]]){
          c.beginPath();c.arc(x,y,11,0,Math.PI*2);c.fill()
        }
      }else{
        c.font='bold 112px Arial,sans-serif'
        c.fillText(['03','06','24'][j>>1],24,201)
        for(let row=0;row<6;row++){
          c.fillRect(28,230+38*row,451,3)
          c.fillRect(30,241+38*row,58+rng()*178,13)
          c.fillRect(368,241+38*row,60+rng()*40,13)
        }
      }
      c.font='bold 18px monospace'
      c.fillText('RF    04    /    SECTOR    0'+(j+1),28,486)
      for(let i=0;i<3200;i++){
        c.fillStyle=i%2?'rgba(220,215,198,.23)':'rgba(31,29,28,.21)'
        c.fillRect(512*rng(),512*rng(),1+rng()*8,1+rng())
      }
      c.restore()
    }
  })
  return new T.MeshStandardMaterial({map,vertexColors:true,roughness:.83})
}

function bulletin(labels:Batch,props:Batch,id:number,x:number,y:number,z:number,rotation:number){
  const face=quad.clone(),uv=face.attributes.uv
  for(let i=0;i<uv.count;i++){
    uv.setXY(i,(id%3+.016+uv.getX(i)*.968)/3,(1-Math.floor(id/3)+.016+uv.getY(i)*.968)/2)
  }
  const dx=Math.sin(rotation),dz=Math.cos(rotation)
  props.box(charcoal,x,y,z,1.43,1.28,.052,0,rotation)
  props.box(pewter,x+.03*dx,y,z+.03*dz,1.39,1.24,.026,0,rotation)
  labels.part(face,0xffffff,x+.049*dx,y,z+.049*dz,1.33,1.18,1,0,rotation)
  face.dispose()
}

export function dressRooms(b:Building,props:Batch,labels:Batch,light:Batch){
  const {x,y,z,w,d,h,levels,front,style}=b
  const rand=random(b.seed+18)
  const office=style==='station'||style==='works'
  const id={store:3,barracks:5,lodge:4,station:0,depot:1,works:2}[style]
  for(let l=0;l<levels;l++){
    const base=y+l*h
    const side=l%2?1:-1
    const rear=z-front*(d*.5-.206)
    bulletin(labels,props,(id+l)%6,x+side*(w*.5-1.59),base+1.78,rear,front===1?0:Math.PI)
    if(l===0){
      const u=x+w*.5-.35,v=z-front*(d*.25+.64)
      bulletin(labels,props,(id+1)%6,u,base+1.78,v,-Math.PI/2)
    }
    // Meter cabinet and exposed conduit on a solid rear-wall panel.
    const a=x-side*(w*.5-1.27)
    props.part(soft,pewter,a,base+1.65,rear,.62,.88,.18)
    props.box(0x9a9b90,a,base+1.65,rear+.097*front,.53,.79,.024)
    props.box(charcoal,a,base+1.79,rear+.113*front,.39,.15,.02)
    for(let i=0;i<3;i++){
      const u=a-.126+i*.126
      props.part(tube,pewter,u,base+(2.04+h)/2,rear,.038,h-2.04,.038)
      light.box(i===2?0xff9a43:0x9bc4ae,u,base+1.79,rear+front*.13,.062,.047,.02)
    }
    for(let i=0;i<5;i++)props.box(charcoal,a,base+1.39+i*.037,rear+front*.117,.33,.014,.016)
    for(const sign of [-1,1]){
      const u=x+sign*(w*.5-.34)
      props.box(pewter,u,base+h-.39,z,.058,.073,d-.4)
      for(let i=-d*.5+1;i<d*.5-.5;i+=1.5)props.box(charcoal,u,base+h-.39,z+i,.081,.104,.078)
    }
    for(let q=-1;q<=1;q++){
      if(q<0&&levels>1)continue
      light.box(0xffefc4,x,base+h-.509,z+q*d*.24*front,1.57,.018,.19)
    }
  }
  for(const a of b.parts){
    if(a.kind!=='desk'&&a.kind!=='counter')continue
    const top=a.y+a.h
    const u=a.x-a.w*.29,k=a.z
    if(office||a.kind==='counter'){
      props.part(soft,charcoal,u,top+.026,k,.33,.052,.3)
      props.box(pewter,u,top+.17,k,.09,.28,.07)
      props.part(soft,charcoal,u,top+.32,k,.46,.27,.068)
      light.box(office?0x67aa9e:0xd69448,u,top+.32,k+.038*front,.39,.201,.007)
      for(let i=0;i<5;i++)props.box(charcoal,u-.044+rand()*.044,top+.25+i*.03,k+.045*front,.074+rand()*.22,.014,.005)
    }
    if(a.w>1.25){
      for(let j=0;j<3;j++){
        const thickness=.056+j*.015
        props.box([0x697c79,0x763d31,0x2b4149][j],a.x+.5,top+.124*j+thickness*.5,k,.25,thickness,.31,0,.16*j)
        props.box(paper,a.x+.5,top+.124*j+thickness+.02,k,.235,.048,.296,0,.16*j)
      }
    }
    props.part(tube,0xa58054,u,top+.058,k-.24*front,.09,.116,.09)
    props.part(tube,charcoal,u,top+.117,k-.24*front,.079,.005,.079)
  }
}
