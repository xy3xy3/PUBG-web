import * as T from 'three'
import {world,type MapId} from '@rift/game'
import {random} from './geometry.js'

// Match time drives the storm so spectators and reconnecting clients see the same sky.
export function forecast(mode:MapId,seed:number,clock:number){
  const phase=(clock+(seed%23)*.68)%132
  const fade=(t:number)=>T.MathUtils.smoothstep(t,0,1)
  const cloud=fade((phase-26)/23)*fade((114-phase)/24)
  const rain=fade((phase-48)/10)*fade((91-phase)/18)
  return {rain,cloud,wet:rain*.6+cloud*.4}
}

export class Weather {
  time={value:0}
  // Ground stays damp during the overcast tail, but only falling drops
  // disturb puddles. Neither value depends on the viewer being sheltered.
  rainfall={value:0}
  wetness={value:0}
  cloud={value:0}
  private drops:T.LineSegments<T.BufferGeometry,T.LineBasicMaterial>
  readonly roofs
  constructor(scene:T.Scene,private mode:MapId){
    this.roofs=world(mode).boxes.filter(b=>b.kind==='roof'||b.kind==='bridge')
    const rand=random(9402),points=[]
    for(let i=0;i<1800;i++){
      const x=rand(),y=rand(),z=rand()
      points.push(x,y,z,x,y,z)
    }
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    const m=new T.LineBasicMaterial({color:0xbadbea,transparent:true,depthWrite:false})
    m.onBeforeCompile=shader=>{
      shader.uniforms.rainClock=this.time
      shader.vertexShader='uniform float rainClock;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 transformed=fract(position+vec3(.13,-.93,.03)*rainClock)-.5;
        transformed*=vec3(27.,16.,27.);
        transformed+=float(gl_VertexID%2)*vec3(.072,-.33,.021);
      `)
    }
    this.drops=new T.LineSegments(g,m)
    this.drops.frustumCulled=false
    scene.add(this.drops)
  }
  animate(eye:T.Vector3,clock:number,seed:number){
    const storm=forecast(this.mode,seed,clock)
    this.time.value=clock
    this.rainfall.value=storm.rain
    this.wetness.value=storm.wet
    this.cloud.value=storm.cloud
    this.drops.visible=storm.rain>.01&&eye.y>=0&&!this.roofs.some(b=>
      eye.y<b.y+b.h&&Math.abs(eye.x-b.x)<b.w/2&&Math.abs(eye.z-b.z)<b.d/2)
    this.drops.position.copy(eye)
    this.drops.material.opacity=.19*storm.rain
  }
}
