// Input is the existing scatter plot, not a hit map. Repeated simulations
// are stored run-major; a single recorded trace has no repeated first point.
type Point={x:number;y:number}
export const windows=[1,5,20] as const

export function pointSummary(dots:readonly Point[],runs:number){
  const size=dots.length/runs
  return windows.map(count=>{
    if(!Number.isInteger(runs)||runs<1||!Number.isInteger(size)||size<count||runs*count<2)return null
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
    for(let run=0;run<runs;run++)for(let i=0;i<count;i++){
      const p=dots[run*size+i]
      if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return null
      x0=Math.min(x0,p.x)
      x1=Math.max(x1,p.x)
      y0=Math.min(y0,p.y)
      y1=Math.max(y1,p.y)
    }
    return {width:x1-x0,height:y1-y0}
  })
}
