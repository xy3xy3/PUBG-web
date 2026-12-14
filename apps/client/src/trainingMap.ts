import {world,stationId,trainingRanges,type Point} from '@rift/game'
import {t} from './i18n.js'
import {esc,icon} from './ui.js'

// Group by what to practise, not by spawn index. The numbers on the floor,
// the button and the chart must stay identical, including after adding pads.
const courses=[
  {title:'Supply hub',color:'#89e4c3',names:['Range']},
  {title:'Practice lanes',color:'#f9c475',names:['Long Range','Coastal Range','Indoor Range']},
  {title:'Buildings & parkour',color:'#9bcaff',names:['Vaults','Parkour','Audio House']},
  {title:'Vehicles & water',color:'#66dee7',names:['Garage','Circuit','Lagoon']},
  {title:'Flight school',color:'#e3afff',names:['Airstrip','Drop Zone']},
  {title:'1v1 arena',color:'#ff9a8a',names:['Duel Hall']}
]
const centers:Record<string,Point>={
  Range:{x:0,z:-8},Vaults:{x:23,z:14},Garage:{x:-23,z:2},
  Airstrip:{x:-26,z:31},Circuit:{x:-96,z:32},Parkour:{x:-60,z:-16},
  'Long Range':{x:62,z:-27},Lagoon:{x:0,z:65},'Drop Zone':{x:60,z:65},
  'Audio House':{x:0,z:-36},'Duel Hall':{x:166,z:0},'Indoor Range':{x:145,z:-110}
}
const collectPads=()=>world('training').places.map((place,i)=>{
  const group=courses.find(c=>c.names.includes(place.name))??courses[0]
  return {point:centers[place.name]??place,name:place.name,n:i+1,group}
})
let cachedPads:ReturnType<typeof collectPads>
const trainingPads=()=>cachedPads??=collectPads()
export function trainingDirectory(){
  const pads=trainingPads()
  return courses.map(group=>({
    ...group,entries:pads.filter(p=>p.group===group).map(({name,n})=>{
      const lanes=trainingRanges.find(r=>r.pad.name===name)?.lanes
      return {id:'station:'+stationId(name),n,name:t(name),distance:lanes?lanes[0][1]+'–'+lanes[lanes.length-1][1]+' m':''}
    })
  })).filter(g=>g.entries.length>0)
}
export function trainingStations(){
  const directory=trainingDirectory().map(({title,color,entries})=>{
    const buttons=entries.map(({id,n,name,distance})=>
      `<button data-do="travel" data-course="${esc(id)}"><b>${n}</b><span>${esc(name)}${distance?`<em>${distance}</em>`:''}</span></button>`
    ).join('')
    const sky=entries.some(e=>e.id==='station:drop-zone')
    return `<section style="--station-color:${color}" aria-label="${esc(t(title))}">
      <h3>${esc(t(title))}</h3><div>${buttons}${sky?`<button data-do="travel" data-course="drop-course">${icon('Plane',16)}${t('Skydive')}</button>`:''}</div>
    </section>`
  }).join('')
  return `<fieldset id="trainingStations">
    <legend>${t('Fast travel')}</legend>
    <div>${directory}</div>
    <small>${t('Travel while idle on foot or swimming.')}</small>
  </fieldset>`
}

// In a phone-sized viewport several central icons would otherwise stack.
// Move just the colliding marker, using a short line back to its position.
export function trainingMarkers(center:Point,extent:number,px:number,p:Point){
  const edge=extent/px
  const occupied=[{x:(p.x-center.x)/px,y:(p.z-center.z)/px}]
  const markers=[]
  for(const {point,name,n,group} of trainingPads()){
    const homeX=(point.x-center.x)/px,homeY=(point.z-center.z)/px
    if(Math.max(Math.abs(homeX),Math.abs(homeY))>=edge-8)continue
    for(let k=0;k<=24;k++){
      const r=Math.ceil(k/8)*12,angle=k*Math.PI/4
      const x=homeX+r*Math.cos(angle),y=homeY+r*Math.sin(angle)
      if(Math.max(Math.abs(x),Math.abs(y))>=edge-8)continue
      if(occupied.some(a=>(a.x-x)**2+(a.y-y)**2<19**2))continue
      occupied.push({x,y})
      markers.push({x,y,homeX,homeY,label:t(name),n,color:group.color})
      break
    }
  }
  return markers
}

// Draw in CSS pixels. Reserve the numbered symbols and the player first,
// then place captions only in free space. The list is visible at every zoom.
export function drawTraining(ctx:CanvasRenderingContext2D,center:Point,extent:number,px:number,p:Point){
  const visible=trainingMarkers(center,extent,px,p)
  const edge=extent/px
  const occupied=visible.map(({x,y})=>({x,y,w:9,h:9}))
  occupied.push({x:(p.x-center.x)/px,y:(p.z-center.z)/px,w:10,h:11})
  ctx.save()
  ctx.translate(center.x,center.z)
  ctx.scale(px,px)
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.lineJoin='round'
  // Show the signed extent of each course without filling in the terrain.
  for(const {pad,lanes} of trainingRanges){
    const x=(pad.x-center.x)/px,y=(pad.z-center.z)/px
    const span=lanes[lanes.length-1][1]/px
    ctx.fillStyle='#ffcd7214'
    ctx.fillRect(x-20/px,y-span,40/px,span)
    ctx.strokeStyle='#ffcd7288'
    ctx.lineWidth=1
    ctx.beginPath()
    for(const [lane,d] of lanes){
      const lx=(lane-center.x)/px
      ctx.moveTo(lx,y)
      ctx.lineTo(lx,y-d/px)
      ctx.rect(lx-1.5,y-d/px-1.5,3,3)
    }
    ctx.stroke()
  }
  for(const {x,y,homeX,homeY,color} of visible){
    if(x===homeX&&y===homeY)continue
    ctx.beginPath()
    ctx.moveTo(homeX,homeY)
    ctx.lineTo(x,y)
    ctx.strokeStyle=color
    ctx.lineWidth=1
    ctx.stroke()
  }
  for(const {x,y,label,n,color} of visible){
    ctx.beginPath()
    ctx.arc(x,y,8,0,2*Math.PI)
    ctx.fillStyle='#102932'
    ctx.fill()
    ctx.strokeStyle=color
    ctx.lineWidth=1.5
    ctx.stroke()
    ctx.font='bold 11px sans-serif'
    ctx.fillStyle=color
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
