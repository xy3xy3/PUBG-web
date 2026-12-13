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
  private intervals=0
  reset(){
    this.start=undefined
    this.intervals=0
  }
  // Use real frame timestamps, including stalls that the simulation clamps.
  sample(now:number){
    if(this.start===undefined){
      this.start=now
      return
    }
    const elapsed=now-this.start
    this.intervals++
    if(elapsed<500)return
    const fps=this.intervals*1000/elapsed
    this.start=now
    this.intervals=0
    return fps
  }
}
