type GraphicsInfo={kind:'hardware'|'software'|'unknown'|'unavailable';renderer:string}

// WebGL has no hardware-acceleration flag. A generic renderer name is inconclusive.
export function graphicsInfo(gl:WebGLRenderingContext|WebGL2RenderingContext|null):GraphicsInfo{
  if(!gl||gl.isContextLost())return {kind:'unavailable',renderer:''}
  let renderer=''
  try{
    const debug=gl.getExtension('WEBGL_debug_renderer_info')
    renderer=(debug&&gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))||gl.getParameter(gl.RENDERER)||''
  }catch{return {kind:'unknown',renderer:''}}
  const software=/swiftshader|llvmpipe|softpipe|lavapipe|swrast|software|microsoft basic (render|display)|\bwarp\b|\bcpu\b/i
  const hardware=/nvidia|geforce|radeon|\bamd\b|\bintel\b|apple (gpu|[am]\d+)|adreno|\bmali\b|powervr|xclipse|videocore/i
  const kind=software.test(renderer)?'software':hardware.test(renderer)?'hardware':'unknown'
  return {kind,renderer}
}

export class FrameRate{
  private start?:number
  private previous?:number
  private intervals:number[]=[]
  /** 95th-percentile frame interval. Not a simulation tick or a ping. */
  slowFrameMs?:number
  reset(){
    this.start=undefined
    this.previous=undefined
    this.intervals.length=0
    this.slowFrameMs=undefined
  }
  // Use real frame timestamps, including stalls that the simulation clamps.
  sample(now:number){
    if(this.start===undefined){
      this.start=this.previous=now
      return
    }
    if(now<=this.previous!)return
    this.intervals.push(now-this.previous!)
    this.previous=now
    const elapsed=now-this.start
    if(elapsed<500)return
    const fps=this.intervals.length*1000/elapsed
    this.intervals.sort((a,b)=>a-b)
    this.slowFrameMs=this.intervals[Math.ceil(this.intervals.length*.95)-1]
    this.start=now
    this.intervals.length=0
    return fps
  }
}
