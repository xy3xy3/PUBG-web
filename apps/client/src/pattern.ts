import {guns,impulse,recover,response,type Player,type State,type Weapon} from '@rift/game'

export const patternRuns=5
type Dot={x:number;y:number}
export type TestPose=Pick<Player,'aim'|'stance'|'vx'|'vz'|'motion'>

// Each column replays the same five sequences of random offsets.
export function pattern(w:Weapon,pose:TestPose,count:number){
  const dots:Dot[]=[]
  let seed=62429
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  for(let n=0;n<patternRuns;n++){
    const state={recoil:0,drift:0,chain:0,sinceShot:0}
    for(let j=0;j<count;j++){
      const {spread,kick,side}=response(w,{...pose,chain:state.chain})
      const angle=random()*2*Math.PI,r=Math.sqrt(random())*spread
      dots.push({x:state.drift+r*Math.cos(angle),y:state.recoil+r*Math.sin(angle)})
      impulse(state,kick,side)
      let remaining=guns[w.id].interval
      while(remaining>0){
        const dt=Math.min(1/60,remaining)
        recover(state,w,dt)
        remaining-=dt
      }
    }
  }
  return dots
}

export function recorded(s:State,p:Player,id:string){
  const samples:Dot[]=[]
  for(const e of s.events){
    if(e.owner!==p.id)continue
    if(e.kind==='practice')samples.length=0
    if(e.item===id&&e.kind==='shot'&&e.aimX!==undefined&&e.aimY!==undefined)
      samples.push({x:e.aimX,y:e.aimY})
  }
  const last=samples.slice(-30)
  return last.map(d=>{
    const x=d.x-last[0].x
    return {x:Math.atan2(Math.sin(x),Math.cos(x)),y:d.y-last[0].y}
  })
}

export function drawPatterns(canvas:HTMLCanvasElement,columns:Dot[][]){
  const ctx=canvas.getContext('2d')!
  const width=canvas.width/columns.length,h=canvas.height
  ctx.clearRect(0,0,canvas.width,h)
  const all=columns.flat()
  const spread=Math.max(.006,...all.map(d=>Math.abs(d.x)))
  const top=Math.max(.018,...all.map(d=>d.y)),bottom=Math.max(.003,...all.map(d=>-d.y))
  const scale=Math.min(width*.43/spread,h*.89/(top+bottom)),origin=h*.94-bottom*scale
  columns.forEach((dots,i)=>{
    const x=width*(i+.5)
    ctx.fillStyle=i%2?'#ffffff07':'#0002'
    ctx.fillRect(i*width,0,width,h)
    ctx.strokeStyle='#c3daef42'
    ctx.lineWidth=1.5
    ctx.beginPath()
    ctx.moveTo(x,0);ctx.lineTo(x,h)
    ctx.moveTo(i*width,origin);ctx.lineTo((i+1)*width,origin)
    ctx.stroke()
    ctx.fillStyle=i===0?'#c3cbd4a8':i===1?'#ffc24ac9':'#82e0cec2'
    for(const d of dots){
      ctx.beginPath()
      ctx.arc(x+d.x*scale,origin-d.y*scale,3.7,0,2*Math.PI)
      ctx.fill()
    }
  })
}
