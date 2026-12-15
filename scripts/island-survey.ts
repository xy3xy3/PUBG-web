// node --import tsx scripts/island-survey.ts
// A reproducible survey of our own runtime charts, not a terrain asset or a
// navigation test. Bridges are omitted so a road over water does not join
// islands. The two maps can have different radii; resolution stays bounded.
import {ground,world} from '../packages/game/src/index.js'

const round=(v:number)=>Number(v.toFixed(2))
for(const id of ['br','sanhok'] as const){
  const chart=world(id),span=2*chart.radius
  const size=Math.min(900,Math.ceil(span)),step=span/size
  const row=(v:number)=>Math.min(size-1,Math.max(0,Math.floor((v+chart.radius)/step)))
  const center=(index:number)=>(index+.5)*step-chart.radius
  const labels=new Int32Array(size*size)
  const queue=new Int32Array(labels.length)
  for(let z=0;z<size;z++)for(let x=0;x<size;x++)
    if(ground(id,center(x),center(z))>0)labels[z*size+x]=-1
  const land:{cells:number;names:string[]}[]=[]
  for(let i=0;i<labels.length;i++){
    if(labels[i]!==-1)continue
    const group=land.length+1
    let count=1
    queue[0]=i
    labels[i]=group
    const visit=(index:number)=>{
      if(labels[index]!==-1)return
      labels[index]=group
      queue[count++]=index
    }
    for(let head=0;head<count;head++){
      const j=queue[head]
      if(j%size)visit(j-1)
      if(j%size!==size-1)visit(j+1)
      if(j>=size)visit(j-size)
      if(j<labels.length-size)visit(j+size)
    }
    land.push({cells:count,names:[]})
  }
  const markers=[...chart.places,...(chart.landmarks??[])]
  const sites=markers.map(({x,z,name})=>{
    const cluster=land[labels[row(z)*size+row(x)]-1]
    cluster?.names.push(name)
    const nearest=markers.filter(m=>m.name!==name)
      .map(m=>({name:m.name,distanceM:round(Math.hypot(m.x-x,m.z-z))}))
      .sort((a,b)=>a.distanceM-b.distanceM)[0]
    // Relative position: origin in the upper-left; azimuth clockwise
    // from north about the chart centre. The centre has no bearing.
    return {name,eastPct:round(50+100*x/span),southPct:round(50+100*z/span),
      elevationM:round(ground(id,x,z)),distanceM:round(Math.hypot(x,z)),
      bearingDeg:x||z?round((Math.atan2(x,-z)*180/Math.PI+360)%360):null,
      landCell:!!cluster,nearest}
  })
  console.log(JSON.stringify({id,spanM:span,cellM:round(step),sites,
    land:land.filter(g=>g.names.length||g.cells>=10).sort((a,b)=>b.cells-a.cells)
      .map(g=>({areaM2:round(g.cells*step*step),names:g.names}))}))
}
