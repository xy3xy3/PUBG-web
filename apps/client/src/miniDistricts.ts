import type {Point,World} from '@rift/game'
import {t} from './i18n.js'

// The minimap is already transformed into world coordinates. Bisect the
// full map's cells; neither lines nor labels should slide with the player.
export function drawMiniDistricts(ctx:CanvasRenderingContext2D,map:World,center:Point,extent:number,px:number){
  const {radius,places}=map,step=radius/8
  const left=Math.max(-radius,center.x-extent),right=Math.min(radius,center.x+extent)
  const top=Math.max(-radius,center.z-extent),bottom=Math.min(radius,center.z+extent)
  ctx.save()
  ctx.beginPath()
  for(let x=Math.ceil(left/step)*step;x<right;x+=step){
    ctx.moveTo(x,top)
    ctx.lineTo(x,bottom)
  }
  for(let z=Math.ceil(top/step)*step;z<bottom;z+=step){
    ctx.moveTo(left,z)
    ctx.lineTo(right,z)
  }
  ctx.lineWidth=.8*px
  ctx.strokeStyle='#f4fffb38'
  ctx.stroke()

  // One localized label at most. Keep the center arrow and map rim clear,
  // even when the touch layout shrinks to a 72 CSS pixel square.
  const font=Math.min(17*px,Math.max(9*px,extent*.135))
  ctx.font='700 '+font+'px Barlow, sans-serif'
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.lineJoin='round'
  ctx.lineWidth=2*px
  ctx.strokeStyle='#122328bc'
  ctx.fillStyle='#f8fffcd9'
  let label='',x=0,z=0,best=Infinity
  const limit=extent*1.42,offset=32 // meters south of each district center
  for(const place of [...places,...(map.landmarks??[])]){
    const dx=Math.abs(place.x-center.x),dz=Math.abs(place.z+offset-center.z)
    if(dx>=extent||dz+font*.6>=extent)continue
    const distance=dx*dx+(place.z-center.z)**2
    if(distance>=best)continue
    const name=t(place.name),half=Math.min(limit,ctx.measureText(name).width)/2
    if(dx+half+2*px>=extent||(dx<half+8*px&&dz<font*.5+8*px))continue
    label=name
    x=place.x
    z=place.z+offset
    best=distance
  }
  if(label){
    ctx.strokeText(label,x,z,limit)
    ctx.fillText(label,x,z,limit)
  }
  ctx.restore()
}
