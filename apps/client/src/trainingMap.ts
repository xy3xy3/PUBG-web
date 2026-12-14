import {world,stationId,type Point} from '@rift/game'
import {t} from './i18n.js'
import {esc,icon} from './ui.js'

// The arrival pads face each course from its entrance. Label the courses
// themselves, not those closely spaced pads near the central equipment racks.
const centers:Record<string,Point>={
  Range:{x:0,z:-8},Vaults:{x:23,z:14},Garage:{x:-23,z:2},
  Airstrip:{x:-26,z:31},Circuit:{x:-96,z:32},Parkour:{x:-60,z:-16},
  'Long Range':{x:62,z:-27},Lagoon:{x:0,z:65},'Drop Zone':{x:60,z:65}
}
export function trainingStations(){
  const stations=world('training').places.map(({name},i)=>
    `<button data-do="travel" data-course="station:${esc(stationId(name))}"><b>${i+1}</b>${esc(t(name))}</button>`
  ).join('')
  return `<fieldset id="trainingStations">
    <legend>${t('Fast travel')}</legend>
    <div>${stations}<button data-do="travel" data-course="drop-course">${icon('Plane',16)}${t('Skydive')}</button></div>
    <small>${t('Travel while idle on foot or swimming.')}</small>
  </fieldset>`
}

// Draw in CSS pixels. Reserve the numbered symbols and the player first,
// then place captions only in free space. The list is visible at every zoom.
export function drawTraining(ctx:CanvasRenderingContext2D,center:Point,extent:number,px:number,p:Point){
  const stations=world('training').places.map((place,i)=>{
    const point=centers[place.name]??place
    return {x:(point.x-center.x)/px,y:(point.z-center.z)/px,label:t(place.name),n:i+1}
  })
  const edge=extent/px
  const visible=stations.filter(({x,y})=>Math.max(Math.abs(x),Math.abs(y))<edge-8)
  const occupied=visible.map(({x,y})=>({x,y,w:9,h:9}))
  occupied.push({x:(p.x-center.x)/px,y:(p.z-center.z)/px,w:10,h:11})
  ctx.save()
  ctx.translate(center.x,center.z)
  ctx.scale(px,px)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.lineJoin='round'
  for(const {x,y,label,n} of visible){
    ctx.beginPath()
    ctx.arc(x,y,8,0,2*Math.PI)
    ctx.fillStyle='#102932'
    ctx.fill()
    ctx.strokeStyle='#86ebd9'
    ctx.lineWidth=1.5
    ctx.stroke()
    ctx.font='bold 11px sans-serif'
    ctx.fillStyle='#b6fff3'
    ctx.fillText(String(n),x,y+.5)
    ctx.font='600 12px Barlow, sans-serif'
    const w=ctx.measureText(label).width/2+3,h=8
    for(const [cx,cy] of [[x,y+18],[x,y-18],[x+w+11,y],[x-w-11,y]]){
      if(Math.abs(cx)+w>edge||Math.abs(cy)+h>edge)continue
      if(occupied.some(b=>Math.abs(cx-b.x)<w+b.w&&Math.abs(cy-b.y)<h+b.h))continue
      occupied.push({x:cx,y:cy,w,h})
      ctx.lineWidth=3
      ctx.strokeStyle='#10222c'
      ctx.strokeText(label,cx,cy)
      ctx.fillStyle='#fff'
      ctx.fillText(label,cx,cy)
      break
    }
  }
  ctx.restore()
}
