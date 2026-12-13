import {items,type Player,type Point,type State} from '@rift/game'
import {t} from './i18n.js'

// An enemy callout is a snapshot, never a live connection to another player.
// Use the same team filter and simulation clock on the map and in the world.
export type Signal={
  owner:Player; kind:'marker'|'location'|'loot'|'enemy'; point:Point & {y?:number}
  label:string; color:string; seconds?:number
}
export const allyColors=['#67edff','#c1a6ff','#e0ed89','#ffaff5']
export function teamColor(s:State,p:Player,owner:Player){
  if(owner.id===p.id)return '#ffd047'
  let i=0
  for(const a of s.players){
    if(a.id===owner.id)break
    if(a.team===p.team&&a.id!==p.id)i++
  }
  return allyColors[i%allyColors.length]
}
export function teamSignals(s:State,p:Player){
  const result:Signal[]=[]
  for(const owner of s.players){
    if(owner.team!==p.team)continue
    const marker=s.markers[owner.id],tactics=s.tactics?.[owner.id]
    const color=teamColor(s,p,owner)
    if(marker)result.push({owner,point:marker,kind:'marker',label:t('Map pin'),color})
    if(!tactics)continue
    for(const signal of [tactics.ping,tactics.loot]){
      if(!signal||signal.expiresAt<=s.time)continue
      const {kind,item}=signal
      const label=kind==='enemy'?t('Enemy spotted'):kind==='loot'?
        t(item&&Object.hasOwn(items,item)?items[item].name:'Supplies'):t('Location')
      result.push({owner,kind,point:signal,label,seconds:Math.ceil(signal.expiresAt-s.time),
        color:kind==='enemy'?'#ff816d':kind==='loot'?'#8dfabb':color})
    }
  }
  return result
}

export function routeLength(points:Point[]){
  let d=0
  for(let i=1;i<points.length;i++)d+=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z)
  return Math.round(d)
}

// Scale marker art in CSS pixels, independently of the map's pan and zoom.
export function drawSignals(ctx:CanvasRenderingContext2D,s:State,p:Player,unit:number,full:boolean,signals:Signal[]){
  const scale=full?1:.62
  for(const owner of s.players){
    const path=s.tactics?.[owner.id]?.path
    if(owner.team!==p.team||!path?.length)continue
    const color=teamColor(s,p,owner)
    ctx.save()
    ctx.beginPath()
    for(const node of path)ctx.lineTo(node.x,node.z)
    ctx.lineWidth=4*unit*scale
    ctx.strokeStyle='#08181cba'
    ctx.stroke()
    ctx.strokeStyle=color
    ctx.lineWidth=2*unit*scale
    ctx.setLineDash([7*unit*scale,3*unit*scale])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.lineWidth=1.8*unit*scale
    ctx.font='bold '+(11*unit*scale)+'px sans-serif'
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    path.forEach((node,i)=>{
      ctx.beginPath()
      ctx.arc(node.x,node.z,8*unit*scale,0,Math.PI*2)
      ctx.fillStyle='#111c24'
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle=color
      ctx.fillText(String(i+1),node.x,node.z)
    })
    ctx.restore()
  }
  for(const {point,kind,color} of signals){
    ctx.save()
    ctx.translate(point.x,point.z)
    ctx.scale(unit*scale,unit*scale)
    ctx.lineJoin='round'
    ctx.lineWidth=2
    ctx.strokeStyle='#0a1119'
    ctx.fillStyle=color
    ctx.beginPath()
    if(kind==='enemy'){
      ctx.moveTo(0,0);ctx.lineTo(-10,-12);ctx.lineTo(0,-24);ctx.lineTo(10,-12)
    }else if(kind==='loot'){
      ctx.moveTo(0,0);ctx.lineTo(-10,-6);ctx.lineTo(-10,-18)
      ctx.lineTo(0,-23);ctx.lineTo(10,-18);ctx.lineTo(10,-6)
    }else{
      ctx.moveTo(0,0)
      ctx.arc(0,-14,9,Math.PI*.8,Math.PI*2.2)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle='#0a1119'
    if(kind==='enemy'){
      ctx.fillRect(-1.5,-19,3,9)
      ctx.fillRect(-1.5,-8,3,3)
    }else if(kind==='loot'){
      ctx.beginPath()
      ctx.moveTo(-9,-17);ctx.lineTo(0,-12);ctx.lineTo(9,-17)
      ctx.moveTo(0,-12);ctx.lineTo(0,-2)
      ctx.stroke()
    }else{
      ctx.beginPath()
      ctx.arc(0,-14,kind==='marker'?3.5:6,0,Math.PI*2)
      ctx.fill()
      if(kind==='location'){
        ctx.fillStyle=color
        ctx.fillRect(-2,-16,4,4)
      }
    }
    ctx.restore()
  }
}
