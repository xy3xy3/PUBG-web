/**
 * North-up exterior review for current and candidate Battle Royale layouts.
 * Measures actual collision terrain (not the bridge deck or the thumbnail).
 * Run from the workspace root: node --import tsx scripts/exterior-audit.ts
 */
import {ground,world,type BrMap} from '../packages/game/src/index.js'
import {exteriorAnchors,exteriorReferenceSize} from '../packages/game/src/exteriorAnchors.js'


function audit(map:BrMap){
  const {grid,nominal}=exteriorReferenceSize[map],{radius,places,landmarks=[]}=world(map)
  const span=radius*2,step=Math.max(1,Math.round(span/900)),size=Math.floor(span/step)+1
  const data=new Uint8Array(size*size)
  const queue=new Uint32Array(data.length)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++)
    data[j*size+i]=Number(ground(map,i*step-radius,j*step-radius)>0)
  const stats: {areaM2:number;westPct:number;eastPct:number;northPct:number;southPct:number}[]=[]
  for(let k=0;k<data.length;k++){
    if(!data[k])continue
    data[k]=0
    let read=0,end=1,minX=size,maxX=0,minZ=size,maxZ=0
    queue[0]=k
    const add=(i:number)=>{if(data[i]){data[i]=0;queue[end++]=i}}
    while(read<end){
      const p=queue[read++],i=p%size,j=Math.floor(p/size)
      minX=Math.min(minX,i);maxX=Math.max(maxX,i);minZ=Math.min(minZ,j);maxZ=Math.max(maxZ,j)
      if(i>0)add(p-1)
      if(i+1<size)add(p+1)
      if(j>0)add(p-size)
      if(j+1<size)add(p+size)
    }
    // Don't count tiny offshore rock caps as main landmasses at any scale.
    if(end*step*step>=span*span*.003){
      const pct=(i:number)=>Math.round(i/(size-1)*1000)/10
      stats.push({areaM2:end*step*step,westPct:pct(minX),eastPct:pct(maxX),northPct:pct(minZ),southPct:pct(maxZ)})
    }
  }
  stats.sort((a,b)=>b.areaM2-a.areaM2)
  const existing=new Map([...places,...landmarks].map(p=>[p.name,p]))
  const anchors=exteriorAnchors(map).map(({name,east,south,role:project})=>{
    const p=project===undefined?undefined:existing.get(project)
    const target={east:east/nominal+.5,south:south/nominal+.5}
    const actual=p?{east:(p.x+radius)/span,south:(p.z+radius)/span}:null
    const errorPct=actual?Math.hypot(actual.east-target.east,actual.south-target.south)*100:null
    return {name,project:project??null,target,actual,errorPct}
  })
  return {map,spanM:span,targetNominalM:nominal,referenceGridM:grid,sampleStepM:step,
    dryLandComponents:stats,targetMainLandComponents:map==='br'?2:3,anchors}
}
const report=(['br','sanhok'] as const).map(audit)
process.stdout.write(JSON.stringify(report,null,2)+'\n')
