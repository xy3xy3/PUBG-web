import {painted,random} from './geometry.js'
const {min,max,abs,sin,cos,hypot}=Math
const clamp=(n:number)=>min(1,max(0,n))

// Bake turbulence into the sprite once; animation only transforms instances.
export function plume(fire=false){
  const rand=random(fire?117:105)
  const n=160
  return painted(n,n,c=>{
    const pix=c.createImageData(n,n)
    const noise=new Float32Array(n*n)
    for(let span=42,gain=.64;span>1;span/=2,gain*=.69) {
      const width=Math.ceil(n/span)+2
      const grid=Float32Array.from({length:width*width},()=>rand()-.5)
      const smooth=(t:number)=>t*t*(3-2*t)
      for(let j=0;j<n;j++) for(let i=0;i<n;i++){
        const x=i/span,z=j/span,u=smooth(x%1),v=smooth(z%1)
        const k=Math.floor(z)*width+Math.floor(x)
        const top=grid[k]+(grid[k+1]-grid[k])*u
        const base=grid[k+width]+(grid[k+width+1]-grid[k+width])*u
        noise[j*n+i]+=(top+(base-top)*v)*gain
      }
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=j*n+i,dx=i/n*2-1,dy=j/n*2-1,t=j/n,p=k*4,v=noise[k]
      if(fire){
        const w=dx+.17*sin(13*t)+.081*cos(29*t)+v*.94
        const f=clamp((1-abs(w)/(.039+t*.82))*t*1.15+v*.38)
        pix.data[p]=255
        pix.data[p+1]=clamp(f*1.4)*240
        pix.data[p+2]=clamp(f*2-1)*147
        pix.data[p+3]=clamp(f*5)*clamp(t*4)*clamp((1-t)*8)*clamp((1-abs(dx))*6)*255
      }else{
        const d=hypot(dx,dy)
        const light=clamp(.78-.14*dy+v*.39)
        pix.data[p]=light*251
        pix.data[p+1]=light*253
        pix.data[p+2]=light*255
        pix.data[p+3]=clamp((1-d+v*.45)*2.32)*clamp((1-d)*5)*239
      }
    }
    c.putImageData(pix,0,0)
  })
}

export function flare(){
  return painted(128,128,c=>{
    const r=random(91)
    c.translate(64,64)
    const grad=c.createRadialGradient(0,0,1,0,0,64)
    grad.addColorStop(0,'white')
    grad.addColorStop(.24,'#fff3baca')
    grad.addColorStop(.74,'#fd934634')
    grad.addColorStop(1,'#ff711200')
    c.fillStyle=grad
    c.fillRect(-64,-64,128,128)
    c.globalCompositeOperation='lighter'
    for(let j=0;j<11;j++){
      c.rotate(r()*1.6)
      const width=1+r()*6
      c.beginPath();c.moveTo(-width,0);c.lineTo(0,24+r()*39);c.lineTo(width,0)
      c.closePath();c.fill()
    }
  })
}
